"""Come sta andando il modello: ogni sondaggio nuovo si confronta con cio' che il modello si aspettava PRIMA di vederlo. Lo usa pubblica.py.

Primo turno: scenario di riferimento. Secondo turno: ogni coppia con almeno tre sondaggi precedenti.
L'attesa tiene conto dell'istituto; i margini comprendono campione e arrotondamento. Verifica la media dei sondaggi, non il voto."""
import datetime as dt,json
from processi import processi
import numpy as np,media as M,secondo as Z
CAMPI='sondaggio istituto data turno chi osservato atteso min90 max90 media5 ultimo reattivo'.split()   # reattivo: una variante della media che cambia piu' in fretta
RIF=json.loads((M.D/'fase.json').read_text(encoding='utf-8')).get('riferimento') if (M.D/'fase.json').exists() else None;SCEN=M.SCENARI.get(RIF) or next(iter(M.SCENARI.values()))   # lo scenario di riferimento
NORMALE=M.Curva.TIPICI;REATTIVA=(.25,.25,.15)
def attesa(k,t,ist,base,fatt,passo,extra=0.):
    m,e=k.media(t,ist);m=float(m[0]);v=(10*M.scala(max(m,.5)))**2/base*fatt+passo**2/12+extra**2+(k.par[2]*k.k)**2;s=1.645*(float(e[0])**2+v)**.5;return m,max(0.,m-s),m+s
def primo(a):
    """le righe del modello, con in fondo l'attesa della variante reattiva"""
    M.Curva.TIPICI=NORMALE;x=righe_primo(a);M.Curva.TIPICI=REATTIVA
    try:y={r[4]:r[6] for r in righe_primo(a)}
    finally:M.Curva.TIPICI=NORMALE
    return [r+[y.get(r[4],r[6])] for r in x]
def righe_primo(a):
    """righe di un sondaggio di primo turno, dai soli sondaggi finiti prima che cominciasse"""
    P,sid=a;p=next(p for p in P if p['id']==sid);prima=[q for q in P if q['al']<p['dal']];da=M.comparsa(prima);scen,fu=M.misurabile(SCEN,M.rn_misurato(prima,p['dal']));scen=[c for c in scen if da.get(c,1e9)<p['dal'].toordinal()]
    tr=M.Trasferimenti(prima);vivi=M.comparsa([q for q in prima if (p['dal']-q['al']).days<60]);scen=[c for c in scen if c in vivi]
    try:O,cur=M.modello(prima,scen,tr,fu)
    except SystemExit:return []
    o=M.osservazioni([p],scen,tr,{c:(lambda t,k=k:max(0.,float(k.media(t)[0][0]))) for c,k in cur.items()},{c:0 for c in scen},fu)
    if not o or len(O)<8:return []
    o=o[0];out=[]
    for c in scen:
        if c not in o['visti'] or c not in cur:continue
        m,lo,hi=attesa(cur[c],o['t'],p['ist'],o['base'],o['fatt'],o['passo'],tr.sig*o['spostati']);u=[q['y'][c] for q in O[-5:]]
        out.append([sid,p['ist'],str(p['al']),1,c,*(round(float(x),2) for x in(o['y'][c],m,lo,hi,np.mean(u),u[-1]))])
    return out
def secondi(PB,gia,da):
    out=[]
    for k,v in PB.items():
        for h in v:
            if h['al']<da or (h['sid'],'-'.join(k)) in gia:continue
            prima=[q for q in v if q['al']<h['dal']]
            if len(prima)<3:continue
            rn=next((c for c in k if c in Z.RN),k[0]);c=Z.curva(prima,rn);m,lo,hi=attesa(c,h['t'],h['ist'],h['base'],h['fatt'],.5 if h['y'][rn]%1 else 1.);u=[q['y'][rn] for q in prima[-5:]]
            out.append([h['sid'],h['ist'],str(h['al']),2,rn+'/'+next(x for x in k if x!=rn),*(round(float(x),2) for x in(h['y'][rn],m,lo,hi,np.mean(u),u[-1])),None])
    return out
def aggiorna(righe,oggi,da=dt.date(2026,10,1)):
    """righe gia' in archivio + quelle dei sondaggi nuovi; cio' che e' gia' scritto non si ricalcola: e' la previsione di allora"""
    P=[p for p in M.carica(M.D/'sondaggi.csv') if p['al']<=oggi];gia={r[0] for r in righe if r[3]==1};nuovi=[p['id'] for p in P if p['al']>=da and p['id'] not in gia]
    if nuovi:
        with processi() as ex:righe=righe+[r for x in ex.map(primo,[(P,s) for s in nuovi]) for r in x]
    PB,_=Z.attuali(oggi);righe=righe+secondi(PB,{(r[0],'-'.join(sorted(r[4].split('/')))) for r in righe if r[3]==2},da)
    return sorted(righe,key=lambda r:(r[2],r[0],r[3]))
def sintesi(righe,turno,minimo=5.):
    """copertura al 90% ed errore tipico, sui candidati che contano"""
    z=[r for r in righe if r[3]==turno and r[6]>=minimo]
    if not z:return None
    e=lambda i:round(float(np.mean([(r[5]-r[i])**2 for r in z]))**.5,2);return dict(valori=len(z),sondaggi=len({r[0] for r in z}),copertura=round(100*float(np.mean([r[7]<=r[5]<=r[8] for r in z]))),errore=e(6),errore_media5=e(9),errore_ultimo=e(10),errore_reattivo=e(11) if turno==1 else None)
