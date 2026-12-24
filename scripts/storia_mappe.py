"""Confini di dipartimenti e comuni gia' proiettati, per la pagina risultati.html.

Fonte: Etalab, "Contours administratifs" 2026 (IGN Admin Express e OpenStreetMap, ODbL), semplificati a 1000 m.
Proiezione equirettangolare con il parallelo standard a 46,5° N; l'oltremare in riquadri sotto la Francia
metropolitana, ognuno con la sua scala (le dimensioni non sono confrontabili), come nelle mappe elettorali francesi.

Scrive dati/risultati/mappa-dip.json (percorsi SVG) e dati/risultati/mappa-comuni.json (anelli in coordinate
intere, a differenze, per il canvas), poi dati/risultati/mappa-regioni.json (contorni delle regioni, ricavati dai comuni).
Uso: python -I scripts/storia_mappe.py [--regioni: solo l'ultimo file, dai comuni gia' scritti]
"""
import json
import math
import pathlib
import sys
import urllib.request

RADICE = pathlib.Path(__file__).resolve().parent.parent
CACHE = RADICE / 'cache' / 'storia'
USCITA = RADICE / 'dati' / 'risultati'
URL = 'https://contours-administratifs.s3.rbx.io.cloud.ovh.net/2026/geojson/{n}-1000m.geojson'

LAT0, LON0 = 46.5, -5.3
K = 62.0                      # unita' per grado di latitudine
COS = math.cos(math.radians(LAT0))
NORD = 51.15
RIQ = 74                      # lato dei riquadri dell'oltremare
GAP = 8
OLTRE = [('971', 'Guadalupa'), ('972', 'Martinica'), ('973', 'Guyana'), ('974', 'Riunione'), ('976', 'Mayotte'),
         ('975', 'Saint-Pierre e Miquelon'), ('977', 'Saint-Barthélemy'), ('978', 'Saint-Martin'),
         ('988', 'Nuova Caledonia'), ('987', 'Polinesia francese'), ('986', 'Wallis e Futuna')]
PER_RIGA = 6   # la settima casella della seconda riga resta alla pagina, per il voto all'estero


def carica(n):
    p = CACHE / f'{n}1000.geojson'
    if not p.exists():
        with urllib.request.urlopen(URL.format(n={'dep': 'departements', 'com': 'communes'}[n]), timeout=300) as r:
            p.write_bytes(r.read())
    return json.loads(p.read_text(encoding='utf-8'))


def poligoni(geom):
    return geom['coordinates'] if geom['type'] == 'MultiPolygon' else [geom['coordinates']]


def metro(lon, lat):
    return ((lon - LON0) * COS * K, (NORD - lat) * K)


def bbox(polys):
    xs = [p[0] for poly in polys for ring in poly for p in ring]
    ys = [p[1] for poly in polys for ring in poly for p in ring]
    return min(xs), min(ys), max(xs), max(ys)


def main():
    dep = carica('dep')
    # dimensioni della Francia metropolitana
    tutte = [metro(*p) for f in dep['features'] if f['properties']['code'][:2] not in ('97', '98')
             for poly in poligoni(f['geometry']) for ring in poly for p in ring]
    W = math.ceil(max(x for x, _ in tutte)) + 4
    H0 = math.ceil(max(y for _, y in tutte)) + 4
    # riquadri: una riga sotto la metropoli, centrata
    riga_w = PER_RIGA * RIQ + (PER_RIGA - 1) * GAP
    x0 = max(0, (W - riga_w) / 2)
    ytop = H0 + 14
    H = ytop + 2 * (RIQ + 20)
    W = max(W, riga_w)
    riq = {}
    for i, (cod, nome) in enumerate(OLTRE):
        polys = [poly for f in dep['features'] if f['properties']['code'] == cod for poly in poligoni(f['geometry'])]
        # coordinate locali: equirettangolare alla latitudine del territorio
        if cod == '987':   # la Polinesia occupa un'area enorme: solo le isole del Vento e Sottovento (Tahiti)
            polys = [poly for poly in polys if -18.2 < poly[0][0][1] < -15.5 and -152.5 < poly[0][0][0] < -148.5]
        lat_c = sum(p[1] for poly in polys for p in poly[0]) / sum(len(poly[0]) for poly in polys)
        c = math.cos(math.radians(lat_c))
        loc = [[[(lon * c, -lat) for lon, lat in ring] for ring in poly] for poly in polys]
        a, b, cc, d = bbox(loc)
        s = (RIQ - 10) / max(cc - a, d - b)
        bx = x0 + (i % PER_RIGA) * (RIQ + GAP)
        y0 = ytop + (i // PER_RIGA) * (RIQ + 20)
        ox = bx + (RIQ - (cc - a) * s) / 2
        oy = y0 + (RIQ - (d - b) * s) / 2
        riq[cod] = dict(nome=nome, x=round(bx, 1), y=round(y0, 1), w=RIQ, h=RIQ, c=c, a=a, b=b, s=s, ox=ox, oy=oy)

    def proietta(cod_dep, lon, lat):
        r = riq.get(cod_dep)
        if not r:
            return metro(lon, lat)
        return (r['ox'] + (lon * r['c'] - r['a']) * r['s'], r['oy'] + (-lat - r['b']) * r['s'])

    def percorso(cod_dep, geom):
        out = []
        for poly in poligoni(geom):
            for ring in poly:
                pts = []
                for lon, lat in ring:
                    x, y = proietta(cod_dep, lon, lat)
                    q = (round(x, 1), round(y, 1))
                    if not pts or q != pts[-1]:
                        pts.append(q)
                if len(pts) >= 3:
                    out.append('M' + 'L'.join(f'{x:g},{y:g}' for x, y in pts) + 'Z')
        return ''.join(out)

    dip = {}
    for f in dep['features']:
        p = f['properties']
        if p['code'][:2] == '98' and p['code'] not in riq:
            continue
        dip[p['code']] = {'n': p['nom'], 'd': percorso(p['code'], f['geometry'])}
    scatole = [{'c': c, 'n': r['nome'], 'x': r['x'], 'y': r['y'], 'w': r['w'], 'h': r['h']} for c, r in riq.items()]
    USCITA.mkdir(parents=True, exist_ok=True)
    (USCITA / 'mappa-dip.json').write_text(json.dumps({'w': W, 'h': round(H), 'p': dip, 'riq': scatole},
                                                      ensure_ascii=False, separators=(',', ':')), encoding='utf-8', newline='\n')

    # comuni: coordinate intere a 1/5 di unita', a differenze; [codice, nome, [anelli]]
    com = carica('com')
    Q = 5
    out = []
    for f in com['features']:
        p = f['properties']
        cd = p['code'][:3] if p['code'][:2] in ('97', '98') else p['departement']
        if cd[:2] == '98' and cd not in riq:
            continue
        anelli = []
        polys = poligoni(f['geometry'])
        if cd == '987':
            polys = [poly for poly in polys if -18.2 < poly[0][0][1] < -15.5 and -152.5 < poly[0][0][0] < -148.5]
        for poly in polys:
            for ring in poly:
                pts = []
                for lon, lat in ring:
                    x, y = proietta(cd, lon, lat)
                    q = (round(x * Q), round(y * Q))
                    if not pts or q != pts[-1]:
                        pts.append(q)
                if len(pts) >= 3:
                    flat = [pts[0][0], pts[0][1]]
                    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
                        flat += [bx - ax, by - ay]
                    anelli.append(flat)
        if anelli:
            out.append([p['code'], p['nom'], anelli])
    (USCITA / 'mappa-comuni.json').write_text(json.dumps({'w': W, 'h': round(H), 'q': Q, 'c': out},
                                                         ensure_ascii=False, separators=(',', ':')), encoding='utf-8', newline='\n')
    print('dipartimenti', len(dip), 'comuni', len(out), 'dimensioni', W, round(H))


# le regioni di oggi (dal 2016); l'oltremare non serve: ogni riquadro e' gia' una regione o un territorio
REGIONI = {
    '84': ('Alvernia-Rodano-Alpi', '01 03 07 15 26 38 42 43 63 69 73 74'),
    '27': ('Borgogna-Franca Contea', '21 25 39 58 70 71 89 90'),
    '53': ('Bretagna', '22 29 35 56'),
    '24': ('Centro-Valle della Loira', '18 28 36 37 41 45'),
    '94': ('Corsica', '2A 2B'),
    '44': ('Grand Est', '08 10 51 52 54 55 57 67 68 88'),
    '32': ('Hauts-de-France', '02 59 60 62 80'),
    '11': ('Île-de-France', '75 77 78 91 92 93 94 95'),
    '28': ('Normandia', '14 27 50 61 76'),
    '75': ('Nuova Aquitania', '16 17 19 23 24 33 40 47 64 79 86 87'),
    '76': ('Occitania', '09 11 12 30 31 32 34 46 48 65 66 81 82'),
    '52': ('Paesi della Loira', '44 49 53 72 85'),
    '93': ('Provenza-Alpi-Costa Azzurra', '04 05 06 13 83 84'),
}


def cuci(lati):
    """Unisce i lati (coppie di punti) in linee, chiuse quando si puo'."""
    vicini = {}
    for a, b in lati:
        vicini.setdefault(a, set()).add(b)
        vicini.setdefault(b, set()).add(a)
    linee = []
    # prima dai capi e dagli incroci (numero dispari di lati), poi i cerchi rimasti
    for inizio in sorted(vicini, key=lambda p: (len(vicini[p]) % 2 == 0, p)):
        while vicini[inizio]:
            linea = [inizio]
            while vicini[linea[-1]]:
                a = linea[-1]
                b = min(vicini[a])
                vicini[a].discard(b)
                vicini[b].discard(a)
                linea.append(b)
                if b == inizio:
                    break
            linee.append(linea)
    return linee


def differenze(linea):
    out = [*linea[0]]
    for (ax, ay), (bx, by) in zip(linea, linea[1:]):
        out += [bx - ax, by - ay]
    return out


def regioni():
    """Il contorno di ogni regione ('a', con la costa) e i confini tra regioni ('l'), sui lati dei comuni:
    i comuni vicini hanno gli stessi punti, quindi un lato di confine e' quello che ha regioni diverse ai due lati."""
    g = json.loads((USCITA / 'mappa-comuni.json').read_text(encoding='utf-8'))
    di = {d: r for r, (_, dd) in REGIONI.items() for d in dd.split()}
    lati = {}
    trovati = set()
    for cod, _, anelli in g['c']:
        if cod[:2] in ('97', '98') or cod[:3] in ('751', '132') or cod[:4] == '6938':   # gli arrondissement ripetono le citta'
            continue
        r = di[cod[:2]]
        trovati.add(cod[:2])
        for a in anelli:
            x, y = a[0], a[1]
            pts = [(x, y)]
            for i in range(2, len(a), 2):
                x += a[i]
                y += a[i + 1]
                pts.append((x, y))
            if pts[0] != pts[-1]:
                pts.append(pts[0])
            for p, q in zip(pts, pts[1:]):
                if p != q:
                    k = (min(p, q), max(p, q))
                    c = lati.setdefault(k, {})
                    c[r] = c.get(r, 0) + 1
    assert trovati == set(di), set(di) ^ trovati
    out = {}
    for r, (nome, dd) in REGIONI.items():
        # dentro la regione un lato e' percorso due volte; sul contorno una sola
        out[r] = {'n': nome, 'd': dd.split(), 'a': [differenze(x) for x in cuci(k for k, c in lati.items() if c.get(r, 0) % 2)]}
        aperte = [x for x in out[r]['a'] if sum(x[2::2]) or sum(x[3::2])]
        assert not aperte, (nome, len(aperte))
    linee = [differenze(x) for x in cuci(k for k, c in lati.items() if len(c) > 1)]
    f = USCITA / 'mappa-regioni.json'
    f.write_text(json.dumps({'q': g['q'], 'r': out, 'l': linee}, ensure_ascii=False, separators=(',', ':')),
                 encoding='utf-8', newline='\n')
    print(f.name, f.stat().st_size, {v['n']: len(v['a']) for v in out.values()}, len(linee))


if __name__ == '__main__':
    if '--regioni' not in sys.argv:
        main()
    regioni()
