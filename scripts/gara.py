#!/usr/bin/env python3
"""Che tipo di gara e' (24 dicembre 2026, idea di Daniele): quanti voti hanno insieme i primi due candidati nella media dei sondaggi.
Solo un indicatore per il pannello riservato: non cambia nessun numero e non entra nella previsione.

Perche': nel 2007 e nel 2012, le elezioni in cui i sondaggi hanno sbagliato meno, i primi due erano piu' forti che nel 2002, 2017 e 2022 a tutte le distanze
da 2 a 120 giorni. Con cinque elezioni un segnale a caso ci riesce una volta su cinque; su 43 elezioni straniere il verso e' lo stesso ma il guadagno e' incerto.
Usarlo per allargare o stringere le forchette migliora la coppia nel complesso (-1,206 -> -1,175) ma peggiora il 2022: non ha superato la prova.
Il confine e' a meta' tra il piu' basso di 2007 e 2012 e il piu' alto delle altre tre, alla stessa distanza dal voto.
uso: python scripts/gara.py [giorni al voto]"""
import processi                                                                  # prima di numpy
import datetime as dt,sys
import numpy as np,media as M,simula as S
CONCENTRATE=(2007,2012);DIVISE=(2002,2017,2022)

def primi(v):return sorted(v,key=lambda c:-v[c])[:2]
def storiche(giorni):
    """{anno: somma dei primi due}, interpolata tra le distanze di errori_storici.csv"""
    x={}
    for c in S.storia():x.setdefault(c['anno'],{})[c['h']]=float(sum(sorted(c['m'][:-1])[-2:]))
    return {a:float(np.interp(giorni,sorted(v),[v[h] for h in sorted(v)])) for a,v in x.items()}
def confine(q):return (min(q[a] for a in CONCENTRATE)+max(q[a] for a in DIVISE))/2
def calcola(oggi,righe,rif):
    """righe: come archivio['evoluzione'] (scenario, candidato RN, data, giorni, candidato, media...), con la stessa offerta di oggi; None se oggi manca"""
    G={}
    for r in righe:
        if (r[0],r[1])==(rif,M.CANDIDATO_RN):G.setdefault(r[2],{})[r[4]]=float(r[5])
    v=G.get(str(oggi))
    if not v or len(v)<3:return None
    giorni=(S.VOTO27-oggi).days;q=storiche(giorni);lim=confine(q);due=sum(v[c] for c in primi(v));vecchie=[d for d in G if d<=str(oggi-dt.timedelta(30))];p=G[max(vecchie)] if vecchie else None
    return dict(giorni=giorni,due=round(due,1),primi=primi(v),confine=round(lim,1),concentrata=due>=lim,storiche={str(a):round(x,1) for a,x in sorted(q.items())},simili=[str(a) for a in (CONCENTRATE if due>=lim else DIVISE)],
                mese=round(sum(p[c] for c in primi(p)),1) if p else None)
def avviso(o,nome,it):
    """il segnale per la lista dei segnali di svolta, solo se la gara ha superato il confine; altrimenti None"""
    if not o or not o['concentrata']:return None
    return dict(tipo='gara',chi=o['primi'][0],titolo='La gara si concentra su due nomi',testo=f"{nome(o['primi'][0])} e {nome(o['primi'][1])} hanno insieme il {it(o['due'])}% nella media dei sondaggi, sopra il confine di {it(o['confine'])}. A questa distanza dal voto lo superavano il 2007 e il 2012, le due elezioni in cui i sondaggi sbagliarono meno. È un indizio: non cambia la previsione.")

if __name__=='__main__':
    g=int(sys.argv[1]) if len(sys.argv)>1 else (S.VOTO27-dt.date.today()).days;q=storiche(g);print(g,'giorni:',{a:round(x,1) for a,x in sorted(q.items())},'confine',round(confine(q),1))
