#!/usr/bin/env python3
"""Secondo modello ombra (21 dicembre 2026, scelta di Daniele): forchette piu' larghe per chi si muove in fretta nei sondaggi, piu' strette per chi e' fermo.
Solo per il pannello riservato: non cambia nessun numero pubblicato e non entra nella previsione.

Perche' non e' il modello ufficiale: sul passato migliora la densita' di tutti i candidati (+0,12 sulle cinque elezioni, +0,03 su 43 straniere) ma
peggiora la coppia del 2002 (-0,15) e gran parte del guadagno viene dal 2022. Il voto del 2027 sara' la prima prova su un'elezione mai vista:
per questo le due probabilita' si conservano ogni giorno nell'archivio cifrato.

Come funziona: come simula.py, ma la parte dell'errore che cresce con i giorni (b) si moltiplica, candidato per candidato, per la sua velocita' (la variabilita'
nel tempo stimata da media.Curva) divisa per la media geometrica delle velocita' di chi e' sopra SOGLIA. Il gruppo dei piccoli resta a 1.
a e b sono ristimati per questa versione sulle stesse cinque elezioni e stanno in dati/veloci.json (rifarli con --storia se cambia lo storico o media.py).
uso: python scripts/veloci.py [--oggi AAAA-MM-GG] | --storia"""
import processi                                                                  # prima di numpy
import argparse,collections as C,datetime as dt,json,math
import numpy as np,media as M,simula as S
FILE=M.D/'veloci.json';F=S.GDL-2;PRIMI=5

def pesi(rw):
    rw=np.asarray(rw,float);return rw/np.exp(np.log(rw).mean())
def ampiezze(rw,giorni,a,b):
    """varianza (radici x10) per i candidati sopra SOGLIA e, in fondo, per il gruppo dei piccoli"""
    return a*a+b*b*giorni/100*np.append(pesi(rw),1.)

# ---------- passato ----------
def caso(x):
    anno,h=x;fine=S.VOTO[anno]-dt.timedelta(h);g=fine.toordinal();P,R=S.carica(anno,fine)
    visti=C.Counter(c for p in P for c in {c for q in p['ip'] for c in q['y']});scen=[c for c in R if visti[c]>=2]
    _,cur=M.modello(P,scen,M.Trasferimenti(P),set());m=M.a_cento({c:float(k.media(g)[0][0]) for c,k in cur.items()})
    no=[c for c in sorted(R,key=lambda c:-R[c]) if round(m.get(c,0),2)>=S.SOGLIA];mm=np.array([round(m[c],2) for c in no]);rr=np.array([R[c] for c in no])
    mm=np.append(mm,max(.5,100-mm.sum()));rr=np.append(rr,100-rr.sum());return dict(anno=anno,h=h,nomi=no,n=len(no),m=mm/mm.sum()*100,r=rr/rr.sum()*100,rw=np.array([cur[c].par[0] for c in no]),prima=[max(0.,float(cur[c].media(g-30)[0][0])) for c in no])
def stima(casi):
    """(a, b) a massima verosimiglianza, con la stessa correzione sulla sinistra del modello ufficiale"""
    sp=S.spinta(casi);Q=[]
    for c in casi:
        u=np.sqrt(S.correggi(c['m'],c['nomi'],c['h'],sp)/100);v=np.sqrt(c['r']/100);B=np.linalg.svd(u[None])[2][1:];Q.append((c,B,B@(v/(u@v)-u)*10))
    def ll(a,b):
        t=0
        for c,B,z in Q:V=(B*ampiezze(c['rw'],c['h'],a,b))@B.T;t+=-.5*np.linalg.slogdet(V)[1]-(S.GDL+c['n'])/2*math.log1p(float(z@np.linalg.solve(V,z))/F)
        return t
    return max((ll(a,b),round(float(a),2),round(float(b),2)) for a in np.arange(.2,.461,.02) for b in np.arange(.6,1.021,.02))[1:]
def storia():
    with processi.processi() as ex:casi=list(ex.map(caso,[(a,h) for a in S.VOTO for h in S.GIORNI]))
    a,b=stima(casi);FILE.write_text(json.dumps(dict(a=a,b=b,elezioni=list(S.VOTO)))+'\n',encoding='utf-8',newline='\n');print(f'a {a:g}, b {b:g}')

# ---------- oggi ----------
def simula(m,rw,giorni,par,n,extra):
    """come simula.con_piccoli, con un'ampiezza per candidato; m in ordine decrescente, rw solo per chi e' sopra SOGLIA (None: ampiezza uguale per tutti)"""
    m=np.asarray(m,float);m=m/m.sum()*100;k=int((m>=S.SOGLIA).sum());a,b=par;g=m[k:].sum();testa=np.append(m[:k],g)/100;u=np.sqrt(testa)
    s=np.sqrt(ampiezze(np.ones(k) if rw is None else rw[:k],giorni,a,b)/100+(np.append(extra[:k],0)/100/(2*np.maximum(u,.05)))**2)
    r=np.random.default_rng(2027);z=r.standard_normal((n,k+1))*s*(F/r.chisquare(S.GDL,(n,1)))**.5;z-=(z@u)[:,None]*u;x=np.maximum(u+z,0)**2;x=x/x.sum(1)[:,None]*100
    f=(100/g)**.5;return np.hstack([x[:,:k],x[:,k:]*S.simula(m[k:],giorni,(a*f,b*f),n,seme=2028)/100])
def medie(oggi,rif):
    """(medie, errori, curve) dello scenario di riferimento con il candidato RN di oggi, o None; le usa anche tendenza.py"""
    P=[p for p in M.carica(M.D/'sondaggi.csv') if p['al']<=oggi];ef=M.effetto_bardella(P);da=M.comparsa(P);mis=M.rn_misurato(P,oggi);g=oggi.toordinal();rn=M.CANDIDATO_RN
    scen,fu=M.misurabile(M.SCENARI[rif],mis);scen=[c for c in scen if da.get(c,1e9)<=g]
    try:_,cur=M.modello(P,scen,M.Trasferimenti(P),fu)
    except SystemExit:return None
    v={c:k.media(g) for c,k in cur.items()};m,e=dict(M.versioni(M.a_cento({c:float(x[0][0]) for c,x in v.items()}),{c:float(x[1][0]) for c,x in v.items()},ef,mis))[rn][:2]
    return m,e,cur
def curva_di(cur,c):
    """la curva del candidato; quello del RN senza sondaggi suoi usa quella dell'altro"""
    return cur[c if c in cur else next(x for x in('le-pen','bardella') if x in cur)]
def calcola(oggi,rif,t,n=S.N,uguali=False):
    """dict per il pannello, o None se lo scenario di riferimento non si puo' calcolare; uguali: controllo, deve ridare la previsione ufficiale"""
    x=medie(oggi,rif)
    if not x:return None
    m,e,cur=x;giorni=(S.VOTO27-oggi).days;nomi=sorted(m,key=lambda c:-m[c]);mc=S.correggi([m[c] for c in nomi],nomi,giorni,t['sinistra']);o=np.argsort(-mc,kind='stable');nomi=[nomi[i] for i in o];mc=mc[o]
    if (mc>=S.SOGLIA).sum()>len(nomi)-2:return None                               # serve un gruppo dei piccoli
    rw=np.array([curva_di(cur,c).par[0] for c in nomi]);extra=np.array([max(0,e[c]**2-.8**2)**.5 if c=='bardella' else 0. for c in nomi])
    j=json.loads(FILE.read_text(encoding='utf-8'));X=simula(mc,None if uguali else rw,giorni,(t['a'],t['b']) if uguali else (j['a'],j['b']),n,extra);T=S.primi_due(X);k=int((mc>=S.SOGLIA).sum())
    return dict(giorni=giorni,passa={c:round(100*float((T==i).any(1).mean()),1) for i,c in enumerate(nomi)},velocita={c:round(float(x),2) for c,x in zip(nomi,pesi(rw[:k]))})

if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('--oggi');a.add_argument('--storia',action='store_true');a=a.parse_args()
    if a.storia:storia()
    else:
        f=json.loads((M.D/'fase.json').read_text(encoding='utf-8')) if (M.D/'fase.json').exists() else {};rif=f.get('riferimento') if f.get('riferimento') in M.SCENARI else next(iter(M.SCENARI))
        t=json.loads((M.D/'taratura.json').read_text(encoding='utf-8'));g=dt.date.fromisoformat(a.oggi) if a.oggi else dt.date.today()
        print(json.dumps(dict(ombra=calcola(g,rif,t),controllo=calcola(g,rif,t,uguali=True)['passa']),ensure_ascii=False))
