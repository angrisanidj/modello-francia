#!/usr/bin/env python3
"""Legge un commento (variabile COMMENTO) e registra le correzioni valide in dati/correzioni.csv.
Un commento che dice solo "ok" approva le proposte di Claude dell'avviso (file nella variabile PROPOSTE:
i commenti del bot, in JSON): per ogni caso aperto vale l'ultima proposta fatta sugli stessi punteggi."""
import csv,datetime as dt,hashlib,json,os,re,sys
from pathlib import Path
Q=Path(__file__).resolve().parent.parent;F=Q/'dati/correzioni.csv'
for x in(sys.stdout,sys.stderr):x.reconfigure(encoding='utf-8')
COL=['sondage_id','tour','configuration','azione','candidato','valore','nota','data']
SEGNO=re.compile(r'<!-- controllo: (.*?) -->')   # in testa ai commenti di controllo.py: i casi controllati, con i loro punteggi
RIGA=re.compile(r'^([a-z0-9-]+-\d{4}-\d{2}-\d{2}) \| ([12]\|\d+) \|')
def chiave(c):return f"{c['id']}/{c['ipotesi']}/"+hashlib.sha1(json.dumps(c['punteggi'],sort_keys=True).encode()).hexdigest()[:8]
def approva(t):return re.fullmatch(r'\s*ok[\s.!]*',t,re.I) is not None
def proposte(commenti,casi):
    """le righe delle proposte di Claude ancora valide, dalla piu' recente: un caso riaperto con punteggi nuovi non prende la proposta vecchia"""
    ora={chiave(c):(c['id'],c['ipotesi']) for c in casi};scelte={}
    for b in reversed(commenti):
        m=SEGNO.search(b);blocco=re.search(r'```text\n(.*?)```',b,re.S)
        if not(m and blocco):continue
        for k in m[1].split():
            if k in ora and ora[k] not in scelte:scelte[ora[k]]=[r.strip() for r in blocco[1].splitlines() if(x:=RIGA.match(r.strip())) and (x[1],x[2])==ora[k]]
    return [r for v in scelte.values() for r in v]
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
    casi=json.loads((Q/'dati/casi.json').read_text(encoding='utf-8'));t=os.environ.get('COMMENTO','');claude=approva(t)
    if claude:
        f=os.environ.get('PROPOSTE','');righe=proposte(json.loads(Path(f).read_text(encoding='utf-8')) if f and Path(f).exists() else [],casi)
        if not righe:print('Nessuna proposta di Claude da approvare per i casi aperti.');sys.exit()
        t='\n'.join(righe)
    ok,no=leggi(t,casi)
    if claude:
        # un'ipotesi con un dubbio o una riga sbagliata resta tutta a Daniele: una correzione a meta' la renderebbe "verificata"
        sosp={(m[1],m[2]) for r in righe if(m:=RIGA.match(r)) and r.split(' | ')[2:3]==['dubbio']}|{(m[1],m[2]) for r,_ in no if(m:=RIGA.match(r.strip('`').strip()))}
        ok=[r for r in ok if(r['sondage_id'],f"{r['tour']}|{r['configuration']}") not in sosp]
        for r in ok:r['nota']=('proposta di Claude approvata: '+r['nota'])[:200]
        print('Approvata la proposta di Claude.'+(f" Restano da decidere a mano {len(sosp)} ipotesi: "+', '.join(f'{s} {i}' for s,i in sorted(sosp))+'.' if sosp else ''))
    nuovo=not F.exists()
    if ok:
        with F.open('a',newline='',encoding='utf-8') as f:
            w=csv.DictWriter(f,COL)
            if nuovo:w.writeheader()
            w.writerows(ok)
    print(f'Correzioni registrate: {len(ok)}.')
    if not ok and not no and not claude and re.match(r'\s*ok\b',t,re.I):print('Per approvare la proposta di Claude il commento deve dire solo «ok». Per approvarne una parte, copia le righe giuste.')
    for r,p in no:print(f'- Riga ignorata ({p}): `{r[:120]}`')
