#!/usr/bin/env python3
"""Esame del primo turno su tre elezioni che il modello non ha mai visto: 1981, 1988 e 1995.

La taratura resta quella del 2002-2022 (dati/taratura.json): qui non si stima nulla, si guarda solo se regge altrove.
I sondaggi (dati/storico_vecchie.csv, da Wikipedia in francese, CC BY-SA 4.0) sono pochi e quasi tutti Sofres: non sono verificati e
non entrano nella taratura. Provato il 17 dicembre 2026: ritarare su otto elezioni non migliora le cinque recenti (coppia -1,18 in tutti e due i casi).
uso: python scripts/prova_lunga.py"""
import datetime as dt,json
import numpy as np,simula as S
VECCHIE={1981:dt.date(1981,4,26),1988:dt.date(1988,4,24),1995:dt.date(1995,4,23)}
DAL={1995:75}                                                                   # nel 1995 Jospin non era ancora candidato

def main():
    S.VOTO.update(VECCHIE);t=json.loads((S.D/'taratura.json').read_text(encoding='utf-8'));zero={k:[0.]*len(S.GIORNI) for k in t['sinistra']}
    for nome,sp in(('con la correzione sulla sinistra',t['sinistra']),('senza correzione',zero)):
        print(nome);tutte=[]
        for a in VECCHIE:
            riga=[];dentro=[];giusti=0;err=[]
            for h in S.GIORNI:
                if h>DAL.get(a,999):continue
                v=[(c,float(m or 0),float(r)) for *_,c,m,r in S.errore((a,h))];g=[x for x in v if x[1]>=S.SOGLIA]
                m=np.array([x[1] for x in g]+[max(.5,100-sum(x[1] for x in g))]);r=np.array([x[2] for x in g]);mc=S.correggi(m,[x[0] for x in g],h,sp)
                X=S.simula(mc,h,(t['a'],t['b']))[:,:-1];vera=sorted(np.argsort(-r)[:2]);riga.append(float((S.primi_due(X)==vera).all(1).mean()))
                lo,hi=np.percentile(X,[5,95],axis=0);dentro+=list((r>=lo)&(r<=hi));giusti+=sorted(np.argsort(-mc[:-1])[:2])==vera;err.append(np.mean((mc[:-1]-r)**2))
            tutte+=dentro
            print(f"  {a}: coppia vera {' '.join(f'{100*x:.0f}' for x in riga)} (a {S.GIORNI[0]}-{S.GIORNI[len(riga)-1]} giorni) | punteggio {np.mean([S.logp(x) for x in riga]):.2f} | primi due giusti {giusti} su {len(riga)} | errore {np.mean(err)**.5:.1f} | forchette al 90%: {100*np.mean(dentro):.0f}%")
        print(f"  forchette al 90% in tutto: {100*np.mean(tutte):.0f}% ({len(tutte)} casi)")
if __name__=='__main__':main()
