#!/usr/bin/env python3
"""Le campagne passate alla stessa distanza dal voto: la media dei sondaggi com'era, giorno per giorno, e il risultato.

Stessa media del modello (media.py, attraverso simula.errore), sui sondaggi gia' usciti a quella data. Nessuna previsione e nessuna correzione.
2002-2022 da dati/storico.csv, 1981-1995 da dati/storico_vecchie.csv: vengono da Wikipedia e non sono verificati sulle schede.
Scrive dati/campagne.json: per ogni elezione e distanza (da 1 a 120 giorni) i primi quattro della media, piu' i due finalisti se erano
piu' indietro: [candidato, media, posto]; e il risultato dei primi quattro. Si rifa' solo se
cambiano lo storico o media.py; la pagina sceglie da sola la distanza di oggi.
uso: python scripts/campagne.py"""
import json
import simula as S
from processi import processi
from prova_lunga import DAL,VECCHIE
PRIMO=120;S.VOTO.update(VECCHIE)

def una(a):
    v=[(c,float(m or 0),float(r)) for *_,c,m,r in S.errore(a)];fin={c for c,*_ in v[:2]}   # v e' in ordine di risultato
    g=sorted(((c,m) for c,m,_ in v if m>0),key=lambda x:-x[1])
    return a,[(c,round(m,1),i) for i,(c,m) in enumerate(g,1) if i<=4 or c in fin],[(c,r) for c,_,r in v[:4]]
def main():
    casi=[(a,h) for a in S.VOTO for h in range(1,PRIMO+1) if h<=DAL.get(a,999)];out={}
    with processi() as p:
        for (a,h),m,r in p.map(una,casi,chunksize=4):
            o=out.setdefault(str(a),dict(voto=str(S.VOTO[a]),risultato=r,media={}))
            if len(m)>=3:o['media'][h]=m
    (S.D/'campagne.json').write_text(json.dumps(dict(sorted(out.items())),ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8',newline='\n')
    for a,o in sorted(out.items()):
        v={c for c,_ in o['risultato'][:2]};print(a,'risultato',o['risultato'],'| distanze',min(o['media']),'-',max(o['media']))
        for h in(1,2,7,8,15,30,45,60,75,90,105,119,120,135,150):
            m=o['media'].get(h);print('  ',h,m,{c for c,*_ in m[:2]}==v if m else '')
if __name__=='__main__':main()
