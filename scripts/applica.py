#!/usr/bin/env python3
"""Legge un commento (variabile COMMENTO) e registra le correzioni valide in dati/correzioni.csv."""
import csv,datetime as dt,json,os,re,sys
from pathlib import Path
Q=Path(__file__).resolve().parent.parent;F=Q/'dati/correzioni.csv'
for x in(sys.stdout,sys.stderr):x.reconfigure(encoding='utf-8')
COL=['sondage_id','tour','configuration','azione','candidato','valore','nota','data']
def leggi(t,casi):
    ok,no=[],[];V={(c['id'],c['ipotesi']):c for c in casi}
    for riga in t.splitlines():
        riga=riga.strip().strip('`')
        m=re.match(r'^([a-z0-9-]+-\d{4}-\d{2}-\d{2}) \| ([12])\|(\d+) \| ([^|]+?) \| (.+)$',riga)
        if not m:
            if re.match(r'^[a-z0-9-]+-\d{4}-\d{2}-\d{2}\b',riga):no.append((riga,'formato non riconosciuto'))
            continue
        s,tu,co,az,nota=m.groups();c=V.get((s,f'{tu}|{co}'))
        if az=='dubbio':continue
        if not c:no.append((riga,'caso non aperto'));continue
        r=dict(sondage_id=s,tour=tu,configuration=co,azione='',candidato='',valore='',nota=nota[:200],data=dt.date.today().isoformat())
        v=re.fullmatch(r'valore ([a-z-]+) ?= ?(\d{1,2}(?:[.,]\d)?)',az);n=re.fullmatch(r'nome ([a-z-]+) ?> ?([a-z-]+)',az)
        if az in('ok','escludi'):r['azione']=az
        elif v and v[1] in c['punteggi']:r.update(azione='valore',candidato=v[1],valore=v[2].replace(',','.'))
        elif n and n[1] in c['punteggi']:r.update(azione='nome',candidato=n[1],valore=n[2])
        else:no.append((riga,'azione o candidato non validi'));continue
        ok.append(r)
    return ok,no
if __name__=='__main__':
    ok,no=leggi(os.environ.get('COMMENTO',''),json.loads((Q/'dati/casi.json').read_text(encoding='utf-8')))
    nuovo=not F.exists()
    if ok:
        with F.open('a',newline='',encoding='utf-8') as f:
            w=csv.DictWriter(f,COL)
            if nuovo:w.writeheader()
            w.writerows(ok)
    print(f'Correzioni registrate: {len(ok)}.')
    for r,p in no:print(f'- Riga ignorata ({p}): `{r[:120]}`')
