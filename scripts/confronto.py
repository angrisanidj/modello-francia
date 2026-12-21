"""Quale dei quattro modelli sta andando meglio finora (richiesta di Daniele, 21 dicembre 2026). Lo usa pubblica.py, solo per il pannello riservato.

Ogni sondaggio nuovo si confronta con cio' che ciascun modello si aspettava GIORNI giorni prima, con i soli sondaggi di allora:
- ufficiale: media ufficiale, stessa incertezza di movimento per tutti;
- reattiva (ombra.py): media piu' reattiva quando la campagna e' agitata, stessa incertezza;
- veloci (veloci.py): media ufficiale, piu' incertezza per chi si muove in fretta e meno per chi e' fermo;
- tendenza (tendenza.py): media ufficiale piu' QUOTA del movimento degli ultimi 30 giorni, stessa incertezza. Qui vale da subito, anche se nella
  previsione del voto agirebbe solo sotto i 60 giorni: la domanda e' la stessa, se i movimenti continuano.
Punteggio: densita' logaritmica del risultato pubblicato, in media sui candidati sopra SOGLIA (piu' alto = meglio). Conta la differenza dall'ufficiale.
Sondaggi vicini vedono la stessa campagna: l'errore della differenza si calcola tra blocchi di GIORNI giorni (contati all'indietro dall'ultimo), non tra sondaggi.
Sotto MIN_SONDAGGI o MIN_BLOCCHI nessuna indicazione; indicazione solida solo se la differenza supera il margine del caso al 95% (t di Student: con pochi blocchi e' largo; corretto per i tre confronti).
Soglie scritte prima di vedere i numeri; i blocchi, al posto delle settimane, sono stati messi dopo il primo calcolo e rendono il giudizio piu' prudente.
Misura quanto un modello anticipa i sondaggi, non il voto: e' un indizio, non una prova."""
import datetime as dt,math
from processi import processi
import numpy as np,media as M,ombra,simula as S,tendenza,verifica as V
GIORNI=14;SOGLIA=5.;GDL=8;MIN_SONDAGGI=15;MIN_BLOCCHI=4;T95=(0,38.19,7.65,4.86,3.96,3.53,3.29,3.13,3.02,2.93,2.87,2.82,2.78,2.75,2.72,2.69)   # 95% diviso per tre confronti: con piu' modelli in gara e' piu' facile vincere per caso
NOMI=('ufficiale','reattiva','veloci','tendenza')

def densita(x,m,v):
    """t di Student con varianza v: un sondaggio strano non deve decidere da solo"""
    s=v*(GDL-2)/GDL;return math.lgamma((GDL+1)/2)-math.lgamma(GDL/2)-.5*math.log(GDL*math.pi*s)-(GDL+1)/2*math.log1p((x-m)**2/s/GDL)
def riga(a):
    """[sondaggio, data, candidati, punteggio dei quattro modelli] o None"""
    P,sid=a;p=next(p for p in P if p['id']==sid);base=p['dal']-dt.timedelta(GIORNI);prima=[q for q in P if q['al']<base];g=base.toordinal()
    if not prima:return None
    da=M.comparsa(prima);scen,fu=M.misurabile(V.SCEN,M.rn_misurato(prima,base));vivi=M.comparsa([q for q in prima if (base-q['al']).days<60]);scen=[c for c in scen if da.get(c,1e9)<g and c in vivi];tr=M.Trasferimenti(prima)
    def curve(F):
        ombra.con_fattore(F)
        try:return M.modello(prima,scen,tr,fu)
        finally:ombra.con_fattore(1)
    try:O,cur=curve(1)
    except SystemExit:return None
    if len(O)<8:return None
    oss=M.osservazioni([p],scen,tr,{c:(lambda t,k=k:max(0.,float(k.media(t)[0][0]))) for c,k in cur.items()},{c:0 for c in scen},fu)
    if not oss:return None
    o=oss[0];z={c:k.media([g,g-30])[0] for c,k in cur.items()};med=lambda i:M.a_cento({c:max(0.,float(x[i])) for c,x in z.items()})
    ecc=max(0.,ombra.pedersen(med(0),med(1))-ombra.mediana((S.VOTO27-base).days));rea=curve(1+ombra.K*ecc)[1]
    chi=[c for c in scen if c in o['visti'] and float(z[c][0])>=SOGLIA];gm=math.exp(np.mean([math.log(cur[c].par[0]) for c in chi])) if chi else 0
    if len(chi)<3:return None
    dist=o['t']-g;t=np.zeros(len(NOMI));r=lambda x:(max(.3,x)/100)**.5
    for c in chi:
        fisso=(10*M.scala(max(o['y'][c],.5)))**2/o['base']*o['fatt']+o['passo']**2/12+(tr.sig*o['spostati'])**2   # campione, arrotondamento, ipotesi diverse
        a,b=map(float,z[c]);piu=100*max(.05,r(a)+tendenza.QUOTA*(r(a)-r(b)))**2-a
        for i,(k,w,d) in enumerate(((cur[c],1.,0),(rea[c],1.,0),(cur[c],cur[c].par[0]/gm,0),(cur[c],1.,piu))):
            m,e=k.media(g,p['ist']);t[i]+=densita(o['y'][c],float(m[0])+d,fisso+float(e[0])**2+(cur[c].par[2]*k.k)**2+(gm*k.k)**2*dist*w)
    return [sid,str(p['al']),len(chi),*(round(float(x)/len(chi),4) for x in t)]
def aggiorna(righe,oggi,da=dt.date(2026,10,1)):
    """righe gia' in archivio piu' i sondaggi nuovi: cio' che e' scritto non si ricalcola (salvo se si aggiunge un modello)"""
    P=[p for p in M.carica(M.D/'sondaggi.csv') if p['al']<=oggi];righe=[r for r in righe if len(r)==3+len(NOMI)];gia={r[0] for r in righe};nuovi=[p['id'] for p in P if p['al']>=da and p['id'] not in gia]
    if nuovi:
        with processi() as ex:righe=righe+[r for r in ex.map(riga,[(P,s) for s in nuovi]) if r]
    return sorted(righe,key=lambda r:(r[1],r[0]))
def giudizio(righe):
    """dict per il pannello: vantaggio medio sull'ufficiale, suo errore e quale modello promette di piu'"""
    if not righe:return dict(sondaggi=0,blocchi=0,minimo=[MIN_SONDAGGI,MIN_BLOCCHI*GIORNI//7],giorni=GIORNI,stato='pochi',modelli=[],migliore=None)
    X=np.array([[x-r[3] for x in r[4:]] for r in righe]);G=np.array([dt.date.fromisoformat(r[1]).toordinal() for r in righe]);W=(G.max()-G)//GIORNI;u=np.unique(W);n=len(righe);out=[dict(id='ufficiale',vantaggio=0.,margine=0.,meglio=None)]
    for i,k in enumerate(NOMI[1:]):
        m=X[:,i].mean();q=[(X[W==w,i]-m).sum() for w in u];e=(sum(x*x for x in q)*len(u)/max(1,len(u)-1))**.5/n*T95[min(len(u)-1,len(T95)-1)] if len(u)>1 else 9.;out.append(dict(id=k,vantaggio=round(float(m),3),margine=round(float(e),3),meglio=int((X[:,i]>0).sum())))
    pochi=n<MIN_SONDAGGI or len(u)<MIN_BLOCCHI;v=sorted(out,key=lambda x:-x['vantaggio']);a=v[0]
    if a['id']=='ufficiale':solida=all(x['vantaggio']<-x['margine'] for x in v[1:])
    else:solida=a['vantaggio']>a['margine']
    return dict(sondaggi=n,blocchi=len(u),stato='pochi' if pochi else 'solida' if solida else 'debole',modelli=out,migliore=None if pochi else a['id'],minimo=[MIN_SONDAGGI,MIN_BLOCCHI*GIORNI//7],giorni=GIORNI)
if __name__=='__main__':
    r=aggiorna([],dt.date.today());print(*r,sep='\n');print(giudizio(r))
