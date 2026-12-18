"""Secondo turno: media dei sondaggi per ogni coppia, errore storico e legame col primo turno. Lo usa simula.py.

1. Media di ogni coppia con lo stesso metodo del primo turno (effetto istituto, peso su base_reale).
2. Coppie poco o mai sondate: valore ricavato dalla forza dei due candidati nelle altre coppie, con un margine largo
   (la regola "chi batte A batte anche chi perde con A" vale poco: nel 2017 sbagliava anche di 14 punti).
3. Il ballottaggio segue il primo turno: se un candidato guadagna 1 punto sul rivale al primo turno, ne guadagna circa mezzo al secondo (legame).
4. Errore = c^2 + d^2 * giorni/100: c resta anche alla vigilia, d e' cio' che puo' ancora cambiare.
5. Nei tre ballottaggi con un Le Pen (2002, 2017, 2022) i sondaggi lo davano sempre 3-4 punti troppo alto: il modello toglie al candidato
   RN tre quarti di quello scarto (i casi sono solo tre) e allarga il margine della meta' di quanto toglie.
Misurato sulle presidenziali 2002-2022."""
import collections as C,csv,datetime as dt,math
import numpy as np,media as M
from storico import RITARDO,VOTO,VOTO2
D=M.D;GDL=8;RN=('le-pen','bardella')
FORZA=12.;COPPIA=8.                                                             # scarti tipici di partenza: forza di un candidato, particolarita' di una coppia
GIORNI=(2,8,15,30,45,60,75,90,105,120)

def curva(v,k):
    """v: sondaggi di una coppia; media della quota di k"""
    return M.Curva([dict(ist=h['ist'],t=h['t'],visti={k},y={k:h['y'][k]},base=h['base'],fatt=h['fatt'],passo=.5 if h['y'][k]%1 else 1.,spostati=0) for h in v],k,0)
def storici(anno,fine,giorni=200):
    """({coppia: sondaggi}, risultato) noti a quella data"""
    H=C.OrderedDict();R={}
    for r in csv.DictReader((D/'storico.csv').open(encoding='utf-8')):
        if int(r['anno'])!=anno or r['tour']!='2':continue
        if r['institut']=='Risultato':R[r['candidat_id']]=float(r['score']);continue
        a,b=map(dt.date.fromisoformat,(r['terrain_debut'],r['terrain_fin']))
        if b+dt.timedelta(RITARDO.get(anno,0))<=fine and (fine-b).days<=giorni:H.setdefault((r['sondage_id'],r['configuration']),dict(ist=r['institut'],t=a.toordinal()+(b-a).days/2,al=b,base=max(300,min(4000,int(r['echantillon'] or 1000))*.6),fatt=1.5,y={}))['y'][r['candidat_id']]=float(r['score'])
    return per_coppia(H),R
def per_coppia(H):
    P=C.defaultdict(dict)
    for (s,_),h in H.items():
        if len(h['y'])==2:P[tuple(sorted(h['y']))].setdefault(s,h)              # una sola osservazione per sondaggio e coppia
    return {k:sorted(v.values(),key=lambda h:h['t']) for k,v in P.items()}
def attuali(oggi):
    """({coppia: sondaggi}, punti in piu' di Bardella su Le Pen nei ballottaggi dello stesso sondaggio, errore)"""
    H=C.OrderedDict()
    for r in csv.DictReader((D/'sondaggi.csv').open(encoding='utf-8')):
        if r['tour']!='2' or r['stato']!='verificato' or dt.date.fromisoformat(r['terrain_fin'])>oggi:continue
        a,b=map(dt.date.fromisoformat,(r['terrain_debut'],r['terrain_fin']))
        H.setdefault((r['sondage_id'],r['configuration']),dict(sid=r['sondage_id'],dal=a,ist=r['institut'],t=a.toordinal()+(b-a).days/2,al=b,base=int(r['base_reale']),fatt=M.MENO_AFFIDABILE[r['base_fonte']],y={}))['y'][r['candidat_id']]=float(r['score'])
    P=per_coppia(H);G=C.defaultdict(dict)
    for (s,_),h in H.items():
        for rn in RN:
            if rn in h['y'] and len(h['y'])==2:G[s][rn,next(c for c in h['y'] if c!=rn)]=h['y'][rn]
    z=[[v[x]-v['le-pen',x[1]] for x in v if x[0]=='bardella' and ('le-pen',x[1]) in v] for v in G.values()];z=[float(np.mean(x)) for x in z if x]
    return P,(float(np.mean(z)) if z else 0.,2.5)                               # 2,5: pochi confronti e vecchi di mesi
def medie(P,nomi,giorno,rn=0.):
    """(R, E): quota media di nomi[i] contro nomi[j] ed errore, per tutte le coppie; rn: punti da aggiungere al candidato RN"""
    tutti=list(dict.fromkeys([*nomi,*(c for k in P for c in k if c not in('bardella','rn-generico'))]));ix={c:i for i,c in enumerate(tutti)};n=len(tutti)
    K=[k for k in P if k[0] in ix and k[1] in ix];y=[];e=[]
    for k in K:x,s=curva(P[k],k[0]).media(giorno);y.append(float(x[0])-50);e.append(float(s[0]))
    V=[(nomi[i],nomi[j]) for i in range(len(nomi)) for j in range(i+1,len(nomi))];seg=lambda k,q:1 if k==q else -1 if k==q[::-1] else 0
    def cov(A,B):
        m=np.zeros((len(A),len(B)))
        for a,k in enumerate(A):
            for b,q in enumerate(B):m[a,b]=FORZA**2*((k[0]==q[0])-(k[0]==q[1])-(k[1]==q[0])+(k[1]==q[1]))+COPPIA**2*seg(k,q)
        return m
    R=np.full((len(nomi),)*2,50.);E=np.zeros_like(R)
    if not V:return R,E
    if K:G=cov(V,K)@np.linalg.inv(cov(K,K)+np.diag(np.square(e)));x=G@np.array(y);v=np.diag(cov(V,V))-np.einsum('ij,ij->i',G,cov(V,K))
    else:x=np.zeros(len(V));v=np.diag(cov(V,V))
    for (a,b),m,s in zip(V,x,v):
        i,j=nomi.index(a),nomi.index(b);m=min(45.,max(-45.,m));q=rn*((a in RN)-(b in RN));R[i,j]=50+m+q;R[j,i]=50-m-q;E[i,j]=E[j,i]=(max(s,0)+(q/2)**2)**.5
    return R,E

# ---------- errori storici ----------
def storia():
    """[(anno, tipo, giorni al primo turno, giorni di distanza, variazione del vantaggio al primo turno, variazione del ballottaggio, errore delle medie)]
    fine: media prima del primo turno contro risultato; dopo: media dopo il primo turno contro risultato;
    moto: quanto si sono mosse, prima del voto, le coppie poi non realizzate"""
    m=C.defaultdict(dict);r1=C.defaultdict(dict);out=[]
    for r in csv.DictReader((D/'errori_storici.csv').open(encoding='utf-8')):
        if r['media']:m[int(r['anno']),int(r['giorni'])][r['candidat_id']]=float(r['media'])
        r1[int(r['anno'])][r['candidat_id']]=float(r['risultato'])
    for a in VOTO:
        Q={};gap=(VOTO2[a]-VOTO[a]).days
        for h in GIORNI:
            g=VOTO[a]-dt.timedelta(h);P,R=storici(a,g)
            for k,v in P.items():
                if len(v)>=3 and v[-1]['t']>=g.toordinal()-25:x,e=curva(v,k[0]).media(g.toordinal());Q[h,k]=float(x[0]),float(e[0])
        vera=tuple(sorted(R))
        for (h,k),(x,e) in Q.items():
            f=2 if (2,k) in Q else 8
            if k==vera:out.append((a,'fine',h,h+gap,r1[a][k[0]]-m[a,h][k[0]]-r1[a][k[1]]+m[a,h][k[1]],R[k[0]]-x,e))
            elif h>=15 and (f,k) in Q and all(c in m[a,h] and c in m[a,f] for c in k):out.append((a,'moto',h,h-f,m[a,f][k[0]]-m[a,h][k[0]]-m[a,f][k[1]]+m[a,h][k[1]],Q[f,k][0]-x,math.hypot(e,Q[f,k][1])))
        for d in(13,8,5,2):
            g=VOTO2[a]-dt.timedelta(d);v=[x for x in storici(a,g,60)[0].get(vera,[]) if x['al']>=VOTO[a]]
            if len(v)>=2:x,e=curva(v,vera[0]).media(g.toordinal());out.append((a,'dopo',0,d,0.,R[vera[0]]-float(x[0]),float(e[0])))
    return out
def segno_rn(x):
    """+1 se il primo nome della coppia vera e' un Le Pen, -1 se lo e' il secondo, 0 se non c'e'; le coppie mai realizzate non contano"""
    return 0 if x[1]=='moto' else {2002:-1,2017:1,2022:1}.get(x[0],0)
def correzione_rn(casi):
    """scarto medio del RN ai ballottaggi (risultato meno sondaggi degli ultimi 45 giorni), ogni elezione pesa uguale; ridotto perche' i casi sono pochi"""
    v=C.defaultdict(list)
    for x in casi:
        if segno_rn(x) and x[3]<=45:v[x[0]].append(segno_rn(x)*x[5])
    return round(sum(float(np.mean(z)) for z in v.values())/(len(v)+1),1)
def stima(casi,legami):
    """(verosimiglianza, legame, c, d); ogni elezione e tipo di caso pesa uguale"""
    n=C.Counter((x[0],x[1]) for x in casi);w=np.array([1/n[x[0],x[1]] for x in casi]);fin=np.array([x[1]!='moto' for x in casi],float);_,_,_,g,dx,dy,e=map(np.array,zip(*casi));best=None
    for l in legami:
        for c in np.arange(1.5,5.01,.1):
            for d in np.arange(.5,6.01,.25):
                v=c*c*fin+d*d*g/100+e**2;q=(w*(-.5*np.log(v)-(GDL+1)/2*np.log1p((dy-l*dx)**2/v/(GDL-2)))).sum()
                if best is None or q>best[0]:best=(q,round(float(l),2),round(float(c),2),round(float(d),2))
    return best
def taratura(casi):
    """(legame, c, d, correzione RN). Il legame e' forte nei sondaggi di campagna (moto) e piu' debole nei ballottaggi reali (fine), che sono solo quattro:
    si stima sulle due fonti separatamente e si prende la media, poi c e d su tutto"""
    rn=correzione_rn(casi);casi=[(*x[:5],x[5]-segno_rn(x)*rn,x[6]) for x in casi];g=np.arange(0,1.01,.05);l=[stima([x for x in casi if x[1]==k],g)[1] for k in('fine','moto')]
    return (*stima(casi,[round(sum(l)/2,2)])[1:],rn)

# ---------- simulazione ----------
def simula(X,m,T,R,E,giorni,par,seme=4):
    """quota al ballottaggio del primo di ogni coppia T (due colonne di X), simulazione per simulazione; m: medie di oggi al primo turno"""
    g=np.random.default_rng(seme);l,c,d=par[:3];i,j=T[:,0],T[:,1];r=np.arange(len(X));m=np.asarray(m,float)
    dx=(X[r,i]-m[i])-(X[r,j]-m[j]);s=np.sqrt(c*c+d*d*giorni/100+E[i,j]**2)
    return np.clip(R[i,j]+l*dx+s*g.standard_normal(len(X))*((GDL-2)/g.chisquare(GDL,len(X)))**.5,1,99)
