#!/usr/bin/env python3
"""Modello ombra (18 dicembre 2026): la media piu' reattiva negli anni agitati, calcolata ogni giorno accanto a quella ufficiale.
Solo per il pannello riservato: non cambia nessun numero pubblicato e non entra nella previsione.

Perche' non e' il modello ufficiale: sul passato (storico corretto) migliora la coppia (-1,206 -> -1,192), il vincitore (-0,503 -> -0,488)
e l'errore (4,17 -> 4,13), ma peggiora la coppia del 2012 e del 2017, il vincitore del 2002 e le forchette di tre elezioni.
Serve come avviso: se le due medie si allontanano, la campagna si muove piu' in fretta di quanto la media ufficiale segua.

Come funziona:
- vol30 = indice di Pedersen (meta' della somma degli scarti, in punti) tra la media di oggi e quella di 30 giorni fa, dalle stesse curve;
- eccesso = vol30 meno la mediana delle otto elezioni 1981-2022 alla stessa distanza dal voto (dati/ombra.json, con --storia), mai sotto zero;
- nelle curve della media (media.Curva) la variabilita' nel tempo stimata si moltiplica per 1 + K*eccesso, K come nella prova.
Avviso se tra i primi cinque della media ufficiale le due medie differiscono di almeno SOGLIA punti, oppure se cambiano i primi due.
SOGLIA fissata il 18 dicembre 2026 prima di calcolare il 2027: sul passato, 77 casi, una sola volta oltre 1,5 punti (Bayrou 2012 a 120 giorni).
uso: python scripts/ombra.py [--oggi AAAA-MM-GG] | --storia"""
import processi                                                                  # prima di numpy
import argparse,collections as C,datetime as dt,json,statistics
import numpy as np,media as M,simula as S
K=1.6;SOGLIA=1.5;PRIMI=5;FILE=M.D/'ombra.json'
VECCHIE={1981:dt.date(1981,4,26),1988:dt.date(1988,4,24),1995:dt.date(1995,4,23)};DAL={1995:75}   # come prova_lunga.py

def pedersen(a,b):return .5*sum(abs(a.get(c,0)-b.get(c,0)) for c in set(a)|set(b))
def con_fattore(F):
    """media.Curva con la variabilita' nel tempo moltiplicata per F (in questo processo); F=1 rimette quella di sempre"""
    M.Curva.stima=ORIGINALE if F==1 else (lambda s:(lambda rw,ist,ext:(rw*F,ist,ext))(*ORIGINALE(s)))
ORIGINALE=M.Curva.stima

# ---------- passato ----------
def vol30_storico(x):
    anno,h=x;S.VOTO.update(VECCHIE);fine=S.VOTO[anno]-dt.timedelta(h);g=fine.toordinal();P,R=S.carica(anno,fine)
    visti=C.Counter(c for p in P for c in {c for q in p['ip'] for c in q['y']});scen=[c for c in R if visti[c]>=2]
    _,cur=M.modello(P,scen,M.Trasferimenti(P),set())
    med=lambda t:M.a_cento({c:max(0.,float(k.media(t)[0][0])) for c,k in cur.items()})
    return [anno,h,round(pedersen(med(g),med(g-30)),3)]
def storia():
    anni=list(S.VOTO)+list(VECCHIE);casi=[(a,h) for a in anni for h in S.GIORNI if h<=DAL.get(a,999)]
    with processi.processi() as ex:V={(a,h):v for a,h,v in ex.map(vol30_storico,casi)}
    out=dict(giorni=list(S.GIORNI),mediana=[round(statistics.median(v for (a,g),v in V.items() if g==h),3) for h in S.GIORNI],vol30={str(a):[V.get((a,h)) for h in S.GIORNI] for a in anni})
    FILE.write_text(json.dumps(out,ensure_ascii=False)+'\n',encoding='utf-8',newline='\n')
    for h,m in zip(out['giorni'],out['mediana']):print(f'{h:>4} giorni: mediana {m:.2f} |',' '.join(f"{a} {v[out['giorni'].index(h)]}" for a,v in out['vol30'].items()))

# ---------- oggi ----------
def mediana(giorni):
    """mediana storica di vol30 alla distanza dal voto, interpolata tra quelle calcolate (fuori dalla griglia: la piu' vicina)"""
    j=json.loads(FILE.read_text(encoding='utf-8'));return float(np.interp(giorni,j['giorni'],j['mediana']))
def calcola(oggi,rif):
    """dict per il pannello, o None se lo scenario di riferimento non si puo' calcolare"""
    P=[p for p in M.carica(M.D/'sondaggi.csv') if p['al']<=oggi];tr=M.Trasferimenti(P);ef=M.effetto_bardella(P);da=M.comparsa(P);mis=M.rn_misurato(P,oggi);g=oggi.toordinal()
    scen,fu=M.misurabile(M.SCENARI[rif],mis);scen=[c for c in scen if da.get(c,1e9)<=g]
    def medie(F):
        con_fattore(F)
        try:_,cur=M.modello(P,scen,tr,fu)
        finally:con_fattore(1)
        v={c:k.media([g,g-30]) for c,k in cur.items()};m=M.a_cento({c:float(x[0][0]) for c,x in v.items()});e={c:float(x[1][0]) for c,x in v.items()}
        prima=M.a_cento({c:max(0.,float(x[0][1])) for c,x in v.items()})
        return dict(M.versioni(m,e,ef,mis))[M.CANDIDATO_RN][0],m,prima
    try:uff,grezza,prima=medie(1)
    except SystemExit:return None
    giorni=(S.VOTO27-oggi).days;vol=pedersen(grezza,prima);med=mediana(giorni);ecc=max(0.,vol-med);F=1+K*ecc;omb=medie(F)[0]
    top=sorted(uff,key=lambda c:-uff[c])[:PRIMI];d={c:omb[c]-uff[c] for c in top};chi=max(top,key=lambda c:abs(d[c]))
    due=lambda m:sorted(sorted(m,key=lambda c:-m[c])[:2])
    return dict(giorni=giorni,vol30=round(vol,2),mediana=round(med,2),eccesso=round(ecc,2),fattore=round(F,2),soglia=SOGLIA,
                ufficiale={c:round(uff[c],2) for c in top},ombra={c:round(omb[c],2) for c in top},chi=chi,scarto=round(d[chi],2),
                coppia=due(uff)!=due(omb),coppia_ombra=due(omb),avviso=abs(d[chi])>=SOGLIA or due(uff)!=due(omb))
def avviso(o,nome,it):
    """il segnale per la lista dei segnali di svolta, o None"""
    if not o or not o['avviso']:return None
    c=o['chi'];su=o['scarto']>0;ll=lambda x:it(x).startswith(('8,','11,'))         # all'8,3%, l'11,2%
    al=lambda x:("all'" if ll(x) else 'al ')+it(x)+'%';il=lambda x:("l'" if ll(x) else 'il ')+it(x)+'%'
    t=(f"La media più reattiva, quella che segue più in fretta i sondaggi quando la campagna si muove, mette {nome(c)} {al(o['ombra'][c])} contro {il(o['ufficiale'][c])} della media ufficiale. "
       f"Nell'ultimo mese la media si è spostata di {it(o['vol30'])} punti, contro {it(o['mediana'])} di un'elezione tipica a questa distanza dal voto.")
    if o['coppia']:t+=f" Con la media reattiva i primi due sarebbero {' e '.join(nome(x) for x in o['coppia_ombra'])}."
    return dict(tipo='ombra',chi=c,titolo='Con la media reattiva cambiano i primi due' if o['coppia'] else f"La media reattiva vede {nome(c)} più {'in alto' if su else 'in basso'}",testo=t+" È un modello ombra: sul passato non ha superato la prova e non cambia la previsione.")

if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('--oggi');a.add_argument('--storia',action='store_true');a=a.parse_args()
    if a.storia:storia()
    else:
        f=json.loads((M.D/'fase.json').read_text(encoding='utf-8')) if (M.D/'fase.json').exists() else {}
        rif=f.get('riferimento') if f.get('riferimento') in M.SCENARI else next(iter(M.SCENARI))
        o=calcola(dt.date.fromisoformat(a.oggi) if a.oggi else dt.date.today(),rif);print(json.dumps(o,ensure_ascii=False,indent=1))
