"""Confini di dipartimenti e comuni gia' proiettati, per la pagina risultati.html.

Fonte: Etalab, "Contours administratifs" 2026 (IGN Admin Express e OpenStreetMap, ODbL), semplificati a 1000 m.
Proiezione equirettangolare con il parallelo standard a 46,5° N; l'oltremare in riquadri sotto la Francia
metropolitana, ognuno con la sua scala (le dimensioni non sono confrontabili), come nelle mappe elettorali francesi.

Scrive dati/risultati/mappa-dip.json (percorsi SVG) e dati/risultati/mappa-comuni.json (anelli in coordinate
intere, a differenze, per il canvas). Uso: python -I scripts/storia_mappe.py
"""
import json
import math
import pathlib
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


if __name__ == '__main__':
    main()
