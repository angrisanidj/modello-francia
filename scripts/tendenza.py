#!/usr/bin/env python3
"""Terzo modello ombra (21 dicembre 2026, scelta di Daniele): chi si e' mosso nell'ultimo mese continua un po' nella stessa direzione.
Solo per il pannello riservato: non cambia nessun numero pubblicato e non entra nella previsione.

QUOTA del movimento degli ultimi 30 giorni (in radici) si aggiunge alla media: vale tutta fino a 30 giorni dal voto, poi cala fino a zero a 60 giorni.
QUOTA viene SOLO da 43 elezioni straniere a doppio turno (meglio in 33). In Francia migliora le percentuali di tutti i candidati (densita' +0,17 sulle cinque
elezioni, +0,10 su otto) ma peggiora la coppia del 2017 (-1,13 -> -1,28) e in media il vincitore: per questo non e' il modello ufficiale.
a, b e la correzione sulla sinistra sono ristimati per questa versione e stanno in dati/tendenza.json (rifarli con --storia se cambia lo storico o media.py).
uso: python scripts/tendenza.py [--oggi AAAA-MM-GG] | --storia   (senza --storia mostra anche come sarebbe se fosse gia' attiva)"""
import processi                                                                  # prima di numpy
import argparse,datetime as dt,json
import numpy as np,media as M,simula as S,veloci as V
FILE=M.D/'tendenza.json';QUOTA=.5;PIENA=30;INIZIO=60

def attiva(giorni):return float(np.interp(giorni,(PIENA,INIZIO),(1,0)))
def sposta(m,prima,quanto):
    """m: medie (in fondo puo' esserci il gruppo dei piccoli); prima: valori di 30 giorni fa, None per chi non si sposta"""
    r=lambda x:(max(.3,x)/100)**.5;u=np.sqrt(np.asarray(m,float)/100)
    for i,p in enumerate(prima):
        if p is not None:u[i]=max(.05,u[i]+QUOTA*quanto*(r(m[i])-r(p)))
    u=u*u;return u/u.sum()*100
def storia():
    with processi.processi() as ex:casi=list(ex.map(V.caso,[(a,h) for a in S.VOTO for h in S.GIORNI]))
    a,b,sp=S.taratura([dict(c,m=sposta(c['m'],c['prima'],attiva(c['h']))) for c in casi]);FILE.write_text(json.dumps(dict(a=round(a,2),b=round(b,2),sinistra=sp,elezioni=list(S.VOTO)))+'\n',encoding='utf-8',newline='\n');print(f'a {a:.2f}, b {b:.2f}')
def calcola(oggi,rif,n=S.N,forza=False):
    """dict per il pannello, o None se lo scenario di riferimento non si puo' calcolare; prima di INIZIO nessuna probabilita'"""
    x=V.medie(oggi,rif)
    if not x:return None
    m,e,cur=x;giorni=(S.VOTO27-oggi).days;q=1. if forza else attiva(giorni);nomi=sorted(m,key=lambda c:-m[c]);v=[m[c] for c in nomi];g=oggi.toordinal();grandi=[c for c in nomi if m[c]>=S.SOGLIA]
    mov={}
    for c in grandi:x=V.curva_di(cur,c).media([g,g-30])[0];mov[c]=float(x[0]-x[1])
    out=dict(giorni=giorni,attiva=round(q,2),dal=str(S.VOTO27-dt.timedelta(INIZIO-1)),movimento={c:round(x,1) for c,x in mov.items()},passa=None)
    if q<=0:return out
    j=json.loads(FILE.read_text(encoding='utf-8'));prima=[max(.0,m[c]-mov[c]) if c in mov else None for c in nomi];mc=S.correggi(sposta(v,prima,q),nomi,giorni,j['sinistra']);o=np.argsort(-mc,kind='stable');nomi=[nomi[i] for i in o];mc=mc[o]
    if (mc>=S.SOGLIA).sum()>len(nomi)-2:return out
    extra=np.array([max(0,e[c]**2-.8**2)**.5 if c=='bardella' else 0. for c in nomi]);T=S.primi_due(V.simula(mc,None,giorni,(j['a'],j['b']),n,extra))
    out['passa']={c:round(100*float((T==i).any(1).mean()),1) for i,c in enumerate(nomi)};return out

if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('--oggi');a.add_argument('--storia',action='store_true');a=a.parse_args()
    if a.storia:storia()
    else:
        f=json.loads((M.D/'fase.json').read_text(encoding='utf-8')) if (M.D/'fase.json').exists() else {};rif=f.get('riferimento') if f.get('riferimento') in M.SCENARI else next(iter(M.SCENARI));g=dt.date.fromisoformat(a.oggi) if a.oggi else dt.date.today()
        for k in(False,True):print('se fosse gia\' attiva:' if k else 'oggi:',json.dumps(calcola(g,rif,forza=k),ensure_ascii=False))
