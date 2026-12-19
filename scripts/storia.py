"""Risultati delle presidenziali 1965-2022, per la pagina risultati.html.

Fonti (scaricate in cache/storia/ da `python scripts/storia.py --scarica`, fuori da git):
- 1965-1988, per comune: J. Cage' e T. Piketty (2023), Une histoire du conflit politique,
  dai verbali delle Archives nationales (uso libero citando la fonte). Solo Francia metropolitana;
  alcuni comuni mancano a un turno: la copertura si confronta con i dipartimenti.
- 1965-1988, per dipartimento: CDSP Sciences Po, somma delle circoscrizioni (ODbL), controllata al primo turno con
  le percentuali di Laurent de Boissieu (france-politique.fr, CC BY). Le tre fonti a volte non coincidono: per ogni
  dipartimento e turno si tiene quella confermata da un'altra; i comuni si mostrano solo dove Cage'-Piketty torna
  con il dipartimento (stesse percentuali entro pochi decimi, elettori entro il 3%).
- 1995, per comune: Ministero dell'Interno (Licence Ouverte), file Excel convertito in testo
  con Excel (`--excel`, solo su Windows); 2002-2022, per seggio elettorale: Ministero dell'Interno.
- Totali nazionali ufficiali (con oltremare ed estero): dichiarazioni e proclamazioni del Consiglio
  costituzionale, in dati/risultati/consiglio.json (scritto a mano, ogni numero con il suo link).
- Comuni ricondotti ai confini del 2026 con la tabella INSEE dei cambiamenti dal 1943.

Scrive dati/risultati/storia.json (elezioni, candidati, totali, dipartimenti), dati/risultati/comuni/AAAA.json
e, dal 2002, dati/risultati/seggi/AAAA/DIP.json. Righe numeriche: [iscritti, votanti, bianche, nulle,
espressi, voti dei candidati...]; bianche e' null quando la fonte le somma alle nulle (prima del 2017).
"""
import bisect
import collections
import csv
import io
import json
import pathlib
import re
import sys
import unicodedata
import urllib.request
import zipfile

RADICE = pathlib.Path(__file__).resolve().parent.parent
CACHE = RADICE / 'cache' / 'storia'
USCITA = RADICE / 'dati' / 'risultati'

CP = 'https://conflit-politique-data.ams3.cdn.digitaloceanspaces.com/zip/pres{a}_csv.zip'
SCARICA = {
    **{f'pres{a}.zip': CP.format(a=a) for a in (1965, 1969, 1974, 1981, 1988, 1995)},
    'min1995.xls': 'https://static.data.gouv.fr/resources/election-presidentielle-1995-resultats-572085/e44ed516-cd60-4c42-bb18-5a791c7431ec/20140507-035922/8d1811581d90f141775293ee9d1576be0b0994f359fdeeaed9f1803433a4e1.xls',
    'bv2002.txt': 'https://static.data.gouv.fr/resources/election-presidentielle-2002-resultats-par-bureaux-de-vote/20150925-110503/PR02_BVot_T1T2.txt',
    'bv2007.txt': 'https://static.data.gouv.fr/resources/election-presidentielle-2007-resultats-par-bureaux-de-vote/20151001-154056/PR07_Bvot_T1T2.txt',
    'bv2012.txt': 'https://static.data.gouv.fr/resources/election-presidentielle-2012-resultats-par-bureaux-de-vote-1/20150925-102751/PR12_Bvot_T1T2.txt',
    'bv2017t1.txt': 'https://static.data.gouv.fr/resources/election-presidentielle-des-23-avril-et-7-mai-2017-resultats-definitifs-du-1er-tour-par-bureaux-de-vote/20170427-100955/PR17_BVot_T1_FE.txt',
    'bv2017t2.txt': 'https://static.data.gouv.fr/resources/election-presidentielle-des-23-avril-et-7-mai-2017-resultats-definitifs-du-2nd-tour-par-bureaux-de-vote/20170511-093541/PR17_BVot_T2_FE.txt',
    'bv2022t1.txt': 'https://static.data.gouv.fr/resources/election-presidentielle-des-10-et-24-avril-2022-resultats-definitifs-du-1er-tour/20220414-152542/resultats-par-niveau-burvot-t1-france-entiere.txt',
    'bv2022t2.txt': 'https://static.data.gouv.fr/resources/election-presidentielle-des-10-et-24-avril-2022-resultats-definitifs-du-2nd-tour/20220428-142237/resultats-par-niveau-burvot-t2-france-entiere.txt',
    **{f'b{a}.csv': f'https://static.data.gouv.fr/resources/election-presidentielle-{a}-resultats-par-departement/{p}/France-politique.fr_Presidentielle_{a}.csv'
       for a, p in ((1965, '20160821-230149'), (1969, '20160821-230214'), (1974, '20160821-230252'), (1981, '20160821-230326'), (1988, '20160821-230349'))},
    'cdsp.zip': 'https://static.data.gouv.fr/resources/elections-presidentielles-1965-2012-1/community/20150209-113725/PRESIDENTIELLES_1965-2012-csv.zip',
    'cog_mvt.csv': 'https://www.insee.fr/fr/statistiques/fichier/8740222/v_mvt_commune_2026.csv',
    'cog2026.csv': 'https://www.insee.fr/fr/statistiques/fichier/8740222/v_commune_2026.csv',
}

# famiglie politiche: solo per i colori e i raggruppamenti della pagina; il partito di ogni candidato e' scritto accanto
FAMIGLIE = {
    'esd': 'Estrema sinistra', 'sin': 'Sinistra radicale e comunisti', 'soc': 'Socialisti e sinistra moderata',
    'eco': 'Ecologisti', 'cen': 'Centro', 'des': 'Destra repubblicana', 'sov': 'Destra sovranista',
    'exd': 'Estrema destra', 'alt': 'Altri',
}

# candidati: (chiave nelle fonti, nome per esteso, partito, famiglia). La chiave e' il cognome come lo scrivono le fonti, senza accenti.
ELEZIONI = {
    1965: dict(date=['1965-12-05', '1965-12-19'], cand=[
        ('DEGAULLE', 'Charles de Gaulle', 'UNR', 'des'), ('MITTERRAND', 'François Mitterrand', 'CIR', 'soc'),
        ('LECANUET', 'Jean Lecanuet', 'MRP', 'cen'), ('TIXIERVIGNANCOUR', 'Jean-Louis Tixier-Vignancour', 'Estrema destra', 'exd'),
        ('MARCILHACY', 'Pierre Marcilhacy', 'Destra liberale', 'alt'), ('BARBU', 'Marcel Barbu', 'Indipendente', 'alt')]),
    1969: dict(date=['1969-06-01', '1969-06-15'], cand=[
        ('POMPIDOU', 'Georges Pompidou', 'UDR', 'des'), ('POHER', 'Alain Poher', 'Centre démocrate', 'cen'),
        ('DUCLOS', 'Jacques Duclos', 'PCF', 'sin'), ('DEFFERRE', 'Gaston Defferre', 'SFIO', 'soc'),
        ('ROCARD', 'Michel Rocard', 'PSU', 'sin'), ('DUCATEL', 'Louis Ducatel', 'Indipendente', 'alt'),
        ('KRIVINE', 'Alain Krivine', 'Ligue communiste', 'esd')]),
    1974: dict(date=['1974-05-05', '1974-05-19'], cand=[
        ('MITTERRAND', 'François Mitterrand', 'PS', 'soc'), ('GISCARDDESTAING', "Valéry Giscard d'Estaing", 'Républicains indépendants', 'des'),
        ('CHABANDELMAS', 'Jacques Chaban-Delmas', 'UDR', 'des'), ('ROYER', 'Jean Royer', 'Destra', 'alt'),
        ('LAGUILLER', 'Arlette Laguiller', 'LO', 'esd'), ('DUMONT', 'René Dumont', 'Ecologisti', 'eco'),
        ('LEPEN', 'Jean-Marie Le Pen', 'FN', 'exd'), ('MULLER', 'Émile Muller', 'MDSF', 'soc'),
        ('KRIVINE', 'Alain Krivine', 'Front communiste révolutionnaire', 'esd'), ('RENOUVIN', 'Bertrand Renouvin', 'Nouvelle Action française', 'alt'),
        ('SEBAG', 'Jean-Claude Sebag', 'Indipendente', 'alt'), ('HERAUD', 'Guy Héraud', 'Federalisti europei', 'alt')]),
    1981: dict(date=['1981-04-26', '1981-05-10'], cand=[
        ('GISCARDDESTAING', "Valéry Giscard d'Estaing", 'UDF', 'des'), ('MITTERRAND', 'François Mitterrand', 'PS', 'soc'),
        ('CHIRAC', 'Jacques Chirac', 'RPR', 'des'), ('MARCHAIS', 'Georges Marchais', 'PCF', 'sin'),
        ('LALONDE', 'Brice Lalonde', 'Ecologisti', 'eco'), ('LAGUILLER', 'Arlette Laguiller', 'LO', 'esd'),
        ('CREPEAU', 'Michel Crépeau', 'MRG', 'soc'), ('DEBRE', 'Michel Debré', 'Gollista indipendente', 'sov'),
        ('GARAUD', 'Marie-France Garaud', 'Gollista indipendente', 'sov'), ('BOUCHARDEAU', 'Huguette Bouchardeau', 'PSU', 'sin')]),
    1988: dict(date=['1988-04-24', '1988-05-08'], cand=[
        ('MITTERRAND', 'François Mitterrand', 'PS', 'soc'), ('CHIRAC', 'Jacques Chirac', 'RPR', 'des'),
        ('BARRE', 'Raymond Barre', 'UDF', 'cen'), ('LEPEN', 'Jean-Marie Le Pen', 'FN', 'exd'),
        ('LAJOINIE', 'André Lajoinie', 'PCF', 'sin'), ('WAECHTER', 'Antoine Waechter', 'Verdi', 'eco'),
        ('JUQUIN', 'Pierre Juquin', 'Comunisti rinnovatori', 'sin'), ('LAGUILLER', 'Arlette Laguiller', 'LO', 'esd'),
        ('BOUSSEL', 'Pierre Boussel', 'MPPT', 'esd')]),
    1995: dict(date=['1995-04-23', '1995-05-07'], cand=[
        ('JOSPIN', 'Lionel Jospin', 'PS', 'soc'), ('CHIRAC', 'Jacques Chirac', 'RPR', 'des'),
        ('BALLADUR', 'Édouard Balladur', 'RPR', 'des'), ('LEPEN', 'Jean-Marie Le Pen', 'FN', 'exd'),
        ('HUE', 'Robert Hue', 'PCF', 'sin'), ('LAGUILLER', 'Arlette Laguiller', 'LO', 'esd'),
        ('VILLIERS', 'Philippe de Villiers', 'MPF', 'sov'), ('VOYNET', 'Dominique Voynet', 'Verdi', 'eco'),
        ('CHEMINADE', 'Jacques Cheminade', 'Solidarité et progrès', 'alt')]),
    2002: dict(date=['2002-04-21', '2002-05-05'], cand=[
        ('CHIRAC', 'Jacques Chirac', 'RPR', 'des'), ('LE PEN', 'Jean-Marie Le Pen', 'FN', 'exd'),
        ('JOSPIN', 'Lionel Jospin', 'PS', 'soc'), ('BAYROU', 'François Bayrou', 'UDF', 'cen'),
        ('LAGUILLER', 'Arlette Laguiller', 'LO', 'esd'), ('CHEVENEMENT', 'Jean-Pierre Chevènement', 'Pôle républicain', 'sov'),
        ('MAMERE', 'Noël Mamère', 'Verdi', 'eco'), ('BESANCENOT', 'Olivier Besancenot', 'LCR', 'esd'),
        ('SAINT-JOSSE', 'Jean Saint-Josse', 'CPNT', 'alt'), ('MADELIN', 'Alain Madelin', 'Démocratie libérale', 'des'),
        ('HUE', 'Robert Hue', 'PCF', 'sin'), ('MEGRET', 'Bruno Mégret', 'MNR', 'exd'),
        ('TAUBIRA', 'Christiane Taubira', 'PRG', 'soc'), ('LEPAGE', 'Corinne Lepage', 'Cap 21', 'eco'),
        ('BOUTIN', 'Christine Boutin', 'Forum des républicains sociaux', 'des'), ('GLUCKSTEIN', 'Daniel Gluckstein', 'Parti des travailleurs', 'esd')]),
    2007: dict(date=['2007-04-22', '2007-05-06'], cand=[
        ('SARKOZY', 'Nicolas Sarkozy', 'UMP', 'des'), ('ROYAL', 'Ségolène Royal', 'PS', 'soc'),
        ('BAYROU', 'François Bayrou', 'UDF', 'cen'), ('LE PEN', 'Jean-Marie Le Pen', 'FN', 'exd'),
        ('BESANCENOT', 'Olivier Besancenot', 'LCR', 'esd'), ('DE VILLIERS', 'Philippe de Villiers', 'MPF', 'sov'),
        ('BUFFET', 'Marie-George Buffet', 'PCF', 'sin'), ('VOYNET', 'Dominique Voynet', 'Verdi', 'eco'),
        ('LAGUILLER', 'Arlette Laguiller', 'LO', 'esd'), ('BOVE', 'José Bové', 'Altermondialista', 'sin'),
        ('NIHOUS', 'Frédéric Nihous', 'CPNT', 'alt'), ('SCHIVARDI', 'Gérard Schivardi', 'Parti des travailleurs', 'esd')]),
    2012: dict(date=['2012-04-22', '2012-05-06'], cand=[
        ('HOLLANDE', 'François Hollande', 'PS', 'soc'), ('SARKOZY', 'Nicolas Sarkozy', 'UMP', 'des'),
        ('LE PEN', 'Marine Le Pen', 'FN', 'exd'), ('MELENCHON', 'Jean-Luc Mélenchon', 'Front de gauche', 'sin'),
        ('BAYROU', 'François Bayrou', 'MoDem', 'cen'), ('JOLY', 'Eva Joly', 'EELV', 'eco'),
        ('DUPONT-AIGNAN', 'Nicolas Dupont-Aignan', 'Debout la République', 'sov'), ('POUTOU', 'Philippe Poutou', 'NPA', 'esd'),
        ('ARTHAUD', 'Nathalie Arthaud', 'LO', 'esd'), ('CHEMINADE', 'Jacques Cheminade', 'Solidarité et progrès', 'alt')]),
    2017: dict(date=['2017-04-23', '2017-05-07'], cand=[
        ('MACRON', 'Emmanuel Macron', 'En marche!', 'cen'), ('LE PEN', 'Marine Le Pen', 'FN', 'exd'),
        ('FILLON', 'François Fillon', 'LR', 'des'), ('MELENCHON', 'Jean-Luc Mélenchon', 'La France insoumise', 'sin'),
        ('HAMON', 'Benoît Hamon', 'PS', 'soc'), ('DUPONT-AIGNAN', 'Nicolas Dupont-Aignan', 'Debout la France', 'sov'),
        ('LASSALLE', 'Jean Lassalle', 'Résistons!', 'alt'), ('POUTOU', 'Philippe Poutou', 'NPA', 'esd'),
        ('ASSELINEAU', 'François Asselineau', 'UPR', 'sov'), ('ARTHAUD', 'Nathalie Arthaud', 'LO', 'esd'),
        ('CHEMINADE', 'Jacques Cheminade', 'Solidarité et progrès', 'alt')]),
    2022: dict(date=['2022-04-10', '2022-04-24'], cand=[
        ('MACRON', 'Emmanuel Macron', 'La République en marche', 'cen'), ('LE PEN', 'Marine Le Pen', 'RN', 'exd'),
        ('MELENCHON', 'Jean-Luc Mélenchon', 'La France insoumise', 'sin'), ('ZEMMOUR', 'Éric Zemmour', 'Reconquête', 'exd'),
        ('PECRESSE', 'Valérie Pécresse', 'LR', 'des'), ('JADOT', 'Yannick Jadot', 'EELV', 'eco'),
        ('LASSALLE', 'Jean Lassalle', 'Résistons!', 'alt'), ('ROUSSEL', 'Fabien Roussel', 'PCF', 'sin'),
        ('DUPONT-AIGNAN', 'Nicolas Dupont-Aignan', 'Debout la France', 'sov'), ('HIDALGO', 'Anne Hidalgo', 'PS', 'soc'),
        ('POUTOU', 'Philippe Poutou', 'NPA', 'esd'), ('ARTHAUD', 'Nathalie Arthaud', 'LO', 'esd')]),
}

# dipartimenti del 1965 che oggi non esistono: si disegnano unendo quelli di oggi (confini approssimati, la pagina lo dice)
UNITA_1965 = {'75': ['75', '92', '93', '94'], '78': ['78', '91', '95'], '20': ['2A', '2B']}
# codici del Ministero per l'oltremare -> codice INSEE del dipartimento o della collettivita'
OLTREMARE = {'ZA': '971', 'ZB': '972', 'ZC': '973', 'ZD': '974', 'ZM': '976', 'ZS': '975', 'ZX': '977',
             'ZN': '988', 'ZP': '987', 'ZW': '986', 'ZZ': 'ZZ'}


# Saint-Barthelemy e Saint-Martin erano comuni della Guadalupa fino al 2007
ALIAS = {'97123': '97701', '97127': '97801'}


def chiave(s):
    """Cognome senza accenti, spazi ne' trattini: confronta le grafie delle fonti."""
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().upper()
    return re.sub(r'[^A-Z]', '', s)


def scarica():
    CACHE.mkdir(parents=True, exist_ok=True)
    for nome, url in SCARICA.items():
        p = CACHE / nome
        if p.exists() and p.stat().st_size:
            continue
        print('scarico', nome)
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=300) as r:
            p.write_bytes(r.read())


def excel():
    """Il file del 1995 e' un vecchio .xls: lo converte Excel (Windows), un foglio per turno, in testo UTF-16."""
    import subprocess
    ps = (f"$x=New-Object -ComObject Excel.Application;$x.DisplayAlerts=$false;try{{$wb=$x.Workbooks.Open('{CACHE / 'min1995.xls'}',0,$true);"
          f"foreach($i in 1,2){{$ws=$wb.Worksheets.Item($i);$ws.Copy();$nb=$x.ActiveWorkbook;$nb.SaveAs('{CACHE}\\min1995_Tour'+$i+'.txt',42);$nb.Close($false)}};$wb.Close($false)}}finally{{$x.Quit()}}")
    subprocess.run(['powershell', '-NoProfile', '-Command', ps], check=True)


# ---------- comuni: dai codici dell'epoca a quelli del 2026 ----------
class Comuni:
    def __init__(self):
        self.oggi = {}
        for r in csv.DictReader(open(CACHE / 'cog2026.csv', encoding='utf-8')):
            if r['TYPECOM'] in ('COM', 'ARM'):
                self.oggi[r['COM']] = r['LIBELLE']
        # collettivita' d'oltremare: non sono nel codice geografico dei comuni, ma hanno i confini
        g = json.loads((CACHE / 'com1000.geojson').read_text(encoding='utf-8'))
        for x in g['features']:
            c = x['properties']['code']
            if c[:3] in ('975', '977', '978', '986', '987', '988'):
                self.oggi[c] = x['properties']['nom']
        self.dopo = collections.defaultdict(list)   # codice -> [(data, codice nuovo)]
        for r in csv.DictReader(open(CACHE / 'cog_mvt.csv', encoding='utf-8')):
            if r['MOD'] in ('20', '21') or not r['COM_AV'] or not r['COM_AP'] or r['COM_AV'] == r['COM_AP']:
                continue   # creazioni e ripristini: il comune di partenza resta
            if r['TYPECOM_AP'] != 'COM' or r['TYPECOM_AV'] != 'COM':
                continue
            self.dopo[r['COM_AV']].append((r['DATE_EFF'], r['COM_AP']))
        for v in self.dopo.values():
            v.sort()
        self.mancanti = collections.Counter()

    def oggi_di(self, codice, data):
        c, d = ALIAS.get(codice, codice), data
        for n in range(20):
            ev = self.dopo.get(c)
            if not ev:
                break
            # dopo il primo passaggio valgono anche i cambiamenti dello stesso giorno (fusioni a catena del 1° gennaio)
            i = bisect.bisect_right(ev, (d, 'z')) if n == 0 else bisect.bisect_left(ev, (d, ''))
            if i >= len(ev):
                break
            d, c = ev[i]
        if c in self.oggi:
            return c
        if data > '1943':
            # la fonte usa ancora un codice gia' cambiato: si seguono tutti i cambiamenti
            r = self.oggi_di(codice, '1943')
            if r:
                return r
            self.mancanti[codice] -= 1
        self.mancanti[codice] += 1
        return None


def somma(a, b):
    """Somma due righe [iscritti, votanti, bianche, nulle, espressi, voti...]; None resta None."""
    if a is None:
        return list(b)
    return [None if x is None or y is None else x + y for x, y in zip(a, b)]


def numero(s):
    s = (s or '').strip().replace('\xa0', '').replace(' ', '')
    if not s:
        return 0
    return int(float(s.replace(',', '.')))


# ---------- 1965-1988 ----------
def cdsp_comuni(anno):
    """Comuni sopra i 9.000 abitanti dal CDSP (dati del Ministero dell'Interno), con il codice del tempo:
    esistono solo per il primo turno del 1981 e per i due turni del 1988. Parigi resta fuori (in Cage'-Piketty e' per arrondissement)."""
    out = [{}, {}]
    with zipfile.ZipFile(CACHE / 'cdsp.zip') as z:
        for t in (1, 2):
            nome = f'PRESIDENTIELLES_1965-2012-csv/cdsp_presi{anno}t{t}_commp9000.csv'
            if nome not in z.namelist():
                continue
            r = list(csv.reader(io.StringIO(z.read(nome).decode('latin-1'))))
            idx = {chiave(n.split('(')[0]): i for i, n in enumerate(r[0][7:], 7)}
            for x in r[1:]:
                if not x[0].strip() or x[0].strip().zfill(2) == '75':
                    continue
                ins, vot, esp = numero(x[4]), numero(x[5]), numero(x[6])
                out[t - 1][x[0].strip().zfill(2) + x[2].strip().zfill(3)] = ([ins, vot, None, vot - esp, esp], {k: numero(x[i]) for k, i in idx.items()})
    return out


def cage_piketty(anno, cand, com, uff=None, cambi=None, dip=None):
    """Comuni da Cage'-Piketty: righe per turno, con il codice di oggi. Parigi resta per arrondissement.
    uff: comuni ufficiali del CDSP (cdsp_comuni), che prendono il posto di quelli di Cage'-Piketty o li aggiungono;
    in cambi finiscono i comuni che non coincidevano (percentuali oltre 0,3 punti o iscritti oltre l'1%). Anche il CDSP
    ha errori (per esempio candidati scambiati di colonna): quando le due fonti non coincidono vale il CDSP, salvo che abbia
    piu' del 15% di schede non valide o si allontani dalle percentuali del dipartimento (dip, dal CDSP) di oltre 20 punti
    in piu' di Cage'-Piketty (somma degli scarti dei candidati)."""
    uff = uff or [{}, {}]
    visti = [set(), set()]
    righe = [{}, {}]
    chiavi = [c[0] for c in cand]
    with zipfile.ZipFile(CACHE / f'pres{anno}.zip') as z:
        testo = z.read(f'pres{anno}_csv/pres{anno}comm.csv').decode('latin-1')
    rd = csv.DictReader(io.StringIO(testo))
    col2 = {chiave(k[6:]): k for k in rd.fieldnames if k.startswith('voixT2')}
    col1 = {chiave(k[4:]): k for k in rd.fieldnames if k.startswith('voix') and not k.startswith('voixT2')}
    assert set(col1) == set(chiavi), (anno, set(col1) ^ set(chiavi))
    data = ELEZIONI[anno]['date'][0]
    for r in rd:
        cod = r['codecommune'].zfill(5)
        oggi = cod if cod.startswith('751') else com.oggi_di(cod, data)
        if not oggi:
            continue
        if r['inscrits']:
            bn = numero(r['votants']) - numero(r['exprimes'])
            riga = [numero(r['inscrits']), numero(r['votants']), None, bn, numero(r['exprimes'])] + [numero(r[col1[k]]) for k in chiavi]
            riga = ufficiale(0, cod, riga, chiavi, uff, visti, cambi, dip)
            righe[0][oggi] = somma(righe[0].get(oggi), riga)
        if r['inscritsT2']:
            fin = [k for k in chiavi if k in col2]
            bn = numero(r['votantsT2']) - numero(r['exprimesT2'])
            riga = [numero(r['inscritsT2']), numero(r['votantsT2']), None, bn, numero(r['exprimesT2'])] + [numero(r[col2[k]]) for k in fin]
            riga = ufficiale(1, cod, riga, fin, uff, visti, cambi, dip)
            righe[1][oggi] = somma(righe[1].get(oggi), riga)
    # i comuni ufficiali che mancano in Cage'-Piketty
    for t in (0, 1):
        for cod, (base, voti) in uff[t].items():
            oggi = com.oggi_di(cod, ELEZIONI[anno]['date'][0])
            if cod in visti[t] or not oggi:
                continue
            ks = [k for k in chiavi if k in voti]
            righe[t][oggi] = somma(righe[t].get(oggi), base + [voti[k] for k in ks])
            if cambi is not None:
                cambi.append((t + 1, cod, 'aggiunto'))
    return righe


def ufficiale(t, cod, riga, ks, uff, visti, cambi, dip):
    if cod not in uff[t]:
        return riga
    base, voti = uff[t][cod]
    visti[t].add(cod)
    nuova = base + [voti[k] for k in ks]
    if not riga[4]:
        return nuova
    s = max(abs(100 * a / riga[4] - 100 * b / nuova[4]) for a, b in zip(riga[5:], nuova[5:])) if nuova[4] else 99
    if s <= 0.3 and abs(riga[0] / nuova[0] - 1) <= 0.01:
        return nuova
    rif = (dip or [{}, {}])[t].get(cod[:2])

    def lontano(x):   # distanza dalle percentuali del dipartimento; fuori gioco con troppe schede non valide
        if not x[4] or not x[1] or (x[1] - x[4]) / x[1] > 0.15:
            return 1e9
        return sum(abs(100 * a / x[4] - 100 * b / rif[4]) for a, b in zip(x[5:], rif[5:])) if rif and rif[4] else 0
    scelta = nuova if lontano(nuova) <= lontano(riga) + 20 else riga
    if cambi is not None:
        cambi.append((t + 1, cod, round(s, 1), 'cdsp' if scelta is nuova else 'cp'))
    return scelta


DIP_NOMI = {'SEINE': '75', 'SEINEETOISE': '78', 'CORSE': '20', 'CORSESUD': '2A', 'HAUTECORSE': '2B', 'PARIS': '75', 'COTESDARMOR': '22'}


def boissieu(anno):
    """Percentuali del primo turno per dipartimento (metropoli): {codice: {cognome: %}}."""
    g = json.load(open(CACHE / 'dep1000.geojson', encoding='utf-8'))
    per_nome = {chiave(x['properties']['nom']): x['properties']['code'] for x in g['features']}
    per_nome.update(DIP_NOMI)
    out = {}
    rd = csv.reader(open(CACHE / f'b{anno}.csv', encoding='latin-1'), delimiter=';')
    h = next(rd)
    ks = [chiave(x) for x in h[2:] if x.strip()]
    for x in rd:
        if not x or not x[0].strip():
            continue
        c = per_nome.get(chiave(x[0]))
        if not c or c.startswith('97'):
            continue
        out[c] = {k: float(v.replace(',', '.')) for k, v in zip(ks, x[2:]) if v.strip()}
        out[c]['_p'] = float(x[1].replace(',', '.'))
    return out


def quote(riga, chiavi_turno):
    return {k: 100 * riga[5 + i] / riga[4] for i, k in enumerate(chiavi_turno)} if riga and riga[4] else {}


def scarto(a, b):
    return max((abs(a[k] - b[k]) for k in b if k in a and k != '_p'), default=99)


def confronta(anno, chiavi, ordini, dip, comuni, unita):
    """Sceglie per ogni dipartimento la fonte confermata e tiene i comuni solo dove tornano."""
    inv = {x: k for k, v in unita.items() for x in v}
    B = boissieu(anno)
    esito = []
    for t in (0, 1):
        kt = [chiavi[i] for i in ordini[t]]
        cpd = {}
        for k, r in comuni[t].items():
            d = inv.get(k[:2], k[:2])
            cpd[d] = somma(cpd.get(d), r)
        # comuni_ok: dipartimenti dove le percentuali di Cage'-Piketty tornano; in quelli incompleti mancano dei comuni
        # (meno del 97% degli elettori), che restano grigi: dove i comuni grandi si possono confrontare con il Ministero,
        # quelli presenti coincidono quasi sempre (controllo del 19 dicembre 2026)
        ok, dubbi, fonte, incompleti = [], [], {}, []
        for d, r in list(dip[t].items()):
            c = cpd.get(d)
            cop = c[0] / r[0] if c and r[0] else 0
            qr, qc = quote(r, kt), quote(c, kt)
            if t == 0 and d in B:
                b = B[d]
                s_cd, s_cp = scarto(qr, b), scarto(qc, b) if c else 99
                if s_cd <= 0.2:
                    fonte[d] = 'cdsp'
                elif s_cp <= 0.2 and 0.97 <= cop <= 1.03:
                    dip[t][d] = c
                    fonte[d] = 'cp'
                else:
                    # nessuna delle due torna: restano le sole percentuali di Boissieu (niente voti)
                    dip[t][d] = {'p': b['_p'], 'q': [b.get(k, 0) for k in kt]}
                    fonte[d] = 'boissieu'
                if c and s_cp <= 0.3 and cop <= 1.03:
                    ok.append(d)
                    if cop < 0.97:
                        incompleti.append(d)
            else:
                fonte[d] = 'cdsp'
                s = scarto(qc, qr) if c else 99
                if c and s <= 0.5 and cop <= 1.03:
                    ok.append(d)
                    if cop < 0.97:
                        incompleti.append(d)
                elif c and 0.97 <= cop <= 1.03 and s > 1:
                    dubbi.append(d)
        # i comuni dei dipartimenti che non tornano non si pubblicano
        comuni[t] = {k: v for k, v in comuni[t].items() if inv.get(k[:2], k[:2]) in ok}
        esito.append({'comuni_ok': sorted(ok), 'incompleti': sorted(incompleti), 'dubbi': sorted(dubbi), 'fonte_dip': fonte})
    return esito


def cdsp(anno, cand):
    """Dipartimenti dal CDSP, sommando le circoscrizioni (Francia metropolitana)."""
    out = []
    with zipfile.ZipFile(CACHE / 'cdsp.zip') as z:
        for t in (1, 2):
            testo = z.read(f'PRESIDENTIELLES_1965-2012-csv/cdsp_presi{anno}t{t}_circ.csv').decode('latin-1')
            r = list(csv.reader(io.StringIO(testo)))
            h = r[0]
            idx = {}
            for i, n in enumerate(h[7:], 7):
                k = chiave(n.split('(')[0])
                k = {'DEVILLIERS': 'VILLIERS'}.get(k, k)
                idx[k] = i
            ordine = [c[0] for c in cand if c[0] in idx]
            dip = {}
            for x in r[1:]:
                if not x[0].strip():
                    continue
                d = x[0].strip().zfill(2)
                if d.isdigit() and int(d) > 95:
                    continue
                riga = [numero(x[3]), numero(x[4]), None, numero(x[6]), numero(x[5])] + [numero(x[idx[k]]) for k in ordine]
                dip[d] = somma(dip.get(d), riga)
            out.append((ordine, dip))
    return out


# ---------- 1995 ----------
def ministero1995(com):
    righe = [{}, {}]
    ordini = []
    for t in (1, 2):
        testo = (CACHE / f'min1995_Tour{t}.txt').read_text(encoding='utf-16')
        rd = csv.reader(io.StringIO(testo), delimiter='\t')
        next(rd)
        ordine = None
        for x in rd:
            if len(x) < 15 or not x[0]:
                continue
            dep = x[0].strip()
            if dep in OLTREMARE:
                cod = '97' + x[2].strip().zfill(3) if dep != 'ZM' else '976' + x[2].strip().zfill(3)[-2:]
            else:
                cod = dep.zfill(2) + x[2].strip().zfill(3)
            nomi = [{'VILLIERSDE': 'VILLIERS'}.get(chiave(x[i]), chiave(x[i])) for i in range(16, len(x), 6)]
            voti = {n: numero(x[i + 2]) for n, i in zip(nomi, range(16, len(x), 6)) if n}
            if ordine is None:
                ordine = [c[0] for c in ELEZIONI[1995]['cand'] if c[0] in voti]
            oggi = com.oggi_di(cod, ELEZIONI[1995]['date'][0])
            if not oggi:
                continue
            riga = [numero(x[4]), numero(x[7]), None, numero(x[9]), numero(x[12])] + [voti[k] for k in ordine]
            righe[t - 1][oggi] = somma(righe[t - 1].get(oggi), riga)
        ordini.append(ordine)
    return ordini, righe


# ---------- 2002-2022, seggi elettorali ----------
def codice_comune(dep, c3):
    if dep in ('ZN', 'ZP', 'ZW'):
        return OLTREMARE[dep] + c3[-2:]
    if dep == 'ZM':
        return '976' + c3[-2:]
    if dep in OLTREMARE and dep != 'ZZ':
        return '97' + c3
    return dep + c3


def seggi(anno):
    """Restituisce per turno: {(dep, comune, nome, seggio): (riga senza voti, {cognome: voti})}."""
    cand = {chiave(c[0]) for c in ELEZIONI[anno]['cand']}
    turni = [{}, {}]
    if anno in (2002, 2007, 2012):
        f = CACHE / f'bv{anno}.txt'
        for l in open(f, encoding='latin-1'):
            if l.startswith('--') or not l.strip():
                continue
            x = l.rstrip('\n').split(';')
            if anno == 2012:
                t, dep, c3, nome, bv, ins, vot, exp, cog, voti = x[0], x[1], x[2], x[3], x[6], x[7], x[8], x[9], x[11], x[14]
            else:
                t, dep, c3, nome, bv, ins, vot, exp, cog, voti = x[0], x[1], x[2], x[3], x[4], x[5], x[6], x[7], x[9], x[12]
            k = (dep, c3, nome, bv)
            d = turni[int(t) - 1].setdefault(k, [[int(ins), int(vot), None, int(vot) - int(exp), int(exp)], {}])
            ck = chiave(cog)
            assert ck in cand, (anno, cog)
            d[1][ck] = d[1].get(ck, 0) + int(voti)
    else:
        for t in (1, 2):
            f = CACHE / f'bv{anno}t{t}.txt'
            rd = csv.reader(open(f, encoding='latin-1'), delimiter=';')
            next(rd)
            for x in rd:
                if not x or not x[0]:
                    continue
                k = (x[0], x[4], x[5], x[6])
                riga = [numero(x[7]), numero(x[10]), numero(x[12]), numero(x[15]), numero(x[18])]
                voti = {}
                for i in range(21, len(x) - 4, 7):
                    if x[i + 2]:
                        ck = chiave(x[i + 2])
                        assert ck in cand, (anno, x[i + 2])
                        voti[ck] = numero(x[i + 4])
                turni[t - 1][k] = [riga, voti]
    return turni


# ---------- scrittura ----------
def scrivi(p, dati):
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(dati, ensure_ascii=False, separators=(',', ':')), encoding='utf-8', newline='\n')


def totale(righe):
    t = None
    for r in righe:
        t = somma(t, r)
    return t


def main():
    if '--scarica' in sys.argv:
        scarica()
        return
    if '--excel' in sys.argv:
        excel()
        return
    com = Comuni()
    cons = json.loads((USCITA / 'consiglio.json').read_text(encoding='utf-8')) if (USCITA / 'consiglio.json').exists() else {}
    elezioni = []
    controlli = []
    for anno, e in ELEZIONI.items():
        cand = e['cand']
        chiavi = [chiave(c[0]) for c in cand]
        el = {'anno': anno, 'date': e['date'],
              'candidati': [{'id': chiave(c[0]).lower(), 'nome': c[1], 'partito': c[2], 'famiglia': c[3]} for c in cand],
              'turni': []}
        comuni = [{}, {}]
        arr = [{}, {}]
        dip = [{}, {}]
        fuori = [{}, {}]
        ordini = [list(range(len(cand))), None]
        seggi_dip = collections.defaultdict(lambda: collections.defaultdict(dict))
        if anno <= 1988:
            cambi = []
            cd = cdsp(anno, cand)
            cp = cage_piketty(anno, cand, com, cdsp_comuni(anno), cambi, [cd[0][1], cd[1][1]])
            if cambi:
                print(anno, 'comuni sopra 9.000 abitanti dal CDSP:', sum(c[2] == 'aggiunto' for c in cambi), 'aggiunti;',
                      'diversi da Cage-Piketty:', sum(c[-1] == 'cdsp' for c in cambi), 'presi dal CDSP,', sum(c[-1] == 'cp' for c in cambi), 'lasciati')
            for t in (0, 1):
                ordine, dd = cd[t]
                pos = [chiavi.index(chiave(k)) for k in ordine]
                if t == 0:
                    assert pos == list(range(len(cand))), (anno, ordine)
                ordini[t] = pos
                dip[t] = dd
                comuni[t] = cp[t]
            el['fonte'] = 'cp'
            unita = UNITA_1965 if anno == 1965 else ({'20': ['2A', '2B']} if anno in (1969, 1974) else {})
            # Parigi: in Cage'-Piketty per arrondissement; la citta' intera serve al confronto
            for t in (0, 1):
                for k in list(comuni[t]):
                    if k.startswith('751'):
                        arr[t][k] = comuni[t].pop(k)
                        comuni[t]['75056'] = somma(comuni[t].get('75056'), arr[t][k])
            verifica = confronta(anno, chiavi, ordini, dip, comuni, unita)
            for t in (0, 1):
                if '75' not in verifica[t]['comuni_ok']:
                    arr[t] = {}
        elif anno == 1995:
            ordine, righe = ministero1995(com)
            ordini = [[chiavi.index(chiave(k)) for k in o] for o in ordine]
            assert ordini[0] == list(range(len(cand)))
            comuni = righe
            el['fonte'] = 'min'
            # il Ministero da' Parigi intera: gli arrondissement vengono da Cage'-Piketty, che nel 1995 coincide
            # con il Ministero in tutti i comuni (controllo del 19 dicembre 2026); si tengono solo se i voti sommano a quelli della citta'
            # (gli iscritti degli arrondissement sono 8 in meno della citta' in tutti e due i turni)
            cp = cage_piketty(anno, cand, com)
            for t in (0, 1):
                a = {k: v for k, v in cp[t].items() if k.startswith('751')}
                if a and totale(a.values())[1:] == comuni[t].get('75056', [None])[1:]:
                    arr[t] = a
        else:
            tt = seggi(anno)
            for t in (0, 1):
                presenti = set()
                for v in tt[t].values():
                    presenti |= set(v[1])
                ordini[t] = [i for i, k in enumerate(chiavi) if k in presenti]
                if t == 0:
                    assert ordini[0] == list(range(len(cand))), (anno, presenti ^ set(chiavi))
                ks = [chiavi[i] for i in ordini[t]]
                for (dep, c3, nome, bv), (base, voti) in tt[t].items():
                    riga = base + [voti.get(k, 0) for k in ks]
                    if dep in ('ZZ', 'ZW'):   # estero e Wallis e Futuna (un solo risultato per tutto il territorio)
                        fuori[t][dep] = somma(fuori[t].get(dep), riga)
                        seggi_dip[dep][c3 + ' ' + nome][bv] = seggi_dip[dep][c3 + ' ' + nome].get(bv, [None, None])
                        seggi_dip[dep][c3 + ' ' + nome][bv][t] = riga
                        continue
                    cod = codice_comune(dep, c3)
                    oggi = com.oggi_di(cod, e['date'][0])
                    if not oggi:
                        continue
                    # Parigi, Lione e Marsiglia: l'arrondissement e' nelle prime due cifre del seggio
                    # (nel 2022 a Parigi c'e' anche JUS1, il voto per corrispondenza dei detenuti: resta solo nel totale della citta')
                    if oggi in ('75056', '69123', '13055') and bv[:2].isdigit():
                        a = {'75056': 75100, '69123': 69380, '13055': 13200}[oggi] + int(bv[:2])
                        arr[t][str(a)] = somma(arr[t].get(str(a)), riga)
                    comuni[t][oggi] = somma(comuni[t].get(oggi), riga)
                    dd = oggi[:3] if oggi[:2] in ('97', '98') else oggi[:2]
                    voce = seggi_dip[dd][oggi].setdefault((cod, nome, bv), [None, None])
                    voce[t] = riga
            el['fonte'] = 'bv'
        # dipartimenti dai comuni quando la fonte e' ufficiale
        if anno >= 1995:
            for t in (0, 1):
                for k, r in comuni[t].items():
                    d = k[:3] if k[:2] in ('97', '98') else k[:2]
                    dip[t][d] = somma(dip[t].get(d), r)
                if 'ZW' in fuori[t]:
                    dip[t]['986'] = fuori[t].pop('ZW')
        for t in (0, 1):
            tur = {'cand': ordini[t], 'dip': dip[t]}
            if anno <= 1988:
                tur.update(verifica[t])
            if fuori[t]:
                tur['fuori'] = fuori[t]
            cc = cons.get(f'{anno}-{t + 1}')
            if cc:
                tur['ufficiale'] = cc
            tot_dip = totale(v for v in dip[t].values() if isinstance(v, list))
            tot_com = totale(comuni[t].values())
            tur["metropoli_dip"] = totale(v for k, v in dip[t].items() if isinstance(v, list) and not k.startswith("97"))
            tur['copertura'] = round(tot_com[0] / tot_dip[0], 4) if tot_dip and tot_com else None
            controlli.append((anno, t + 1, tot_dip[0], tot_com[0] if tot_com else 0, tur['copertura']))
            el['turni'].append(tur)
        if anno == 1965:
            el['unita'] = UNITA_1965
        elif anno in (1969, 1974):
            el['unita'] = {'20': ['2A', '2B']}
        # comuni
        scrivi(USCITA / 'comuni' / f'{anno}.json', {'t1': comuni[0], 't2': comuni[1], 'arr1': arr[0], 'arr2': arr[1]})
        if el['fonte'] == 'bv':
            for d, cc in seggi_dip.items():
                out = {}
                for c, bvs in cc.items():
                    if isinstance(next(iter(bvs)), tuple):
                        out[c] = sorted(([b[2] if b[0] == c else com.oggi.get(b[0], b[1]) + ' · ' + b[2]] + v for b, v in bvs.items()), key=lambda r: r[0])
                    else:
                        out[c] = sorted(([b] + v for b, v in bvs.items()), key=lambda r: r[0])
                scrivi(USCITA / 'seggi' / str(anno) / f'{d}.json', out)
        elezioni.append(el)
    scrivi(USCITA / 'storia.json', {'famiglie': FAMIGLIE, 'elezioni': elezioni})
    print('anno turno iscritti_dip iscritti_comuni copertura')
    for c in controlli:
        print(*c)
    print('codici non ricondotti al 2026:', len(com.mancanti), com.mancanti.most_common(8))


if __name__ == '__main__':
    main()
