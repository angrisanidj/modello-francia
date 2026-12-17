#!/usr/bin/env python3
"""Media dei sondaggi del primo turno, per scenario di offerta politica, con effetto istituto.

1. Solo ipotesi verificate, normalizzate a 100.
2. Ogni sondaggio prova piu' offerte sullo stesso campione: i confronti interni dicono dove vanno i voti di chi manca.
3. Per ogni scenario, da ogni sondaggio si prende UNA osservazione: l'ipotesi piu' vicina, riportata allo scenario.
   Piu' punti si spostano, piu' l'osservazione e' incerta. Le ipotesi non contano mai come sondaggi indipendenti.
4. Per ogni candidato: livello che cambia nel tempo + effetto istituto + errore di campionamento (su base_reale).
5. Bardella non e' piu' sondato da giugno 2026: lo scenario senza Le Pen e' quello con Le Pen piu' la differenza
   misurata quando i due erano provati sullo stesso campione, con un margine piu' largo.

I margini riguardano la media dei sondaggi, NON il risultato del voto: un errore comune a tutti gli istituti qui non si vede.
L'effetto istituto e' lo scarto dalla media degli istituti, non dal valore vero."""
import argparse,collections as C,csv,datetime as dt,itertools,json,sys
from pathlib import Path
import numpy as np
Q=Path(__file__).resolve().parent.parent;D=Q/'dati'
for x in(sys.stdout,sys.stderr):x.reconfigure(encoding='utf-8')

# ---------- scelte ----------
COMUNI='melenchon glucksmann zemmour roussel dupont-aignan arthaud'.split()
CENTRO_DESTRA={'ampia':'lisnard philippe retailleau attal villepin riner','lisnard-philippe':'lisnard philippe villepin','solo-lisnard':'lisnard','solo-philippe':'philippe'}
# chi corre per il RN: 'candidato_rn' in dati/fase.json. Con 'le-pen' si calcolano tutti e due; con 'bardella' (Le Pen esclusa o ritirata) solo lui,
# ricavato da Le Pen finche' i sondaggi degli ultimi 60 giorni che lo provano sono meno di DIRETTI, poi misurato direttamente
CANDIDATO_RN=(json.loads((D/'fase.json').read_text(encoding='utf-8')) if (D/'fase.json').exists() else {}).get('candidato_rn','le-pen');DIRETTI=4
if CANDIDATO_RN not in('le-pen','bardella'):raise SystemExit("candidato_rn in dati/fase.json: 'le-pen' o 'bardella'")
SCENARI={k:[CANDIDATO_RN]+COMUNI+v.split() for k,v in CENTRO_DESTRA.items()}       # senza Tondelier, ritirata il 13 dicembre 2026
# ipotesi con un candidato di peso che non e' in nessuno scenario: non si riportano
FUORI=set('bardella rn-generico hollande faure knafo lagarde darmanin lecornu royal bertrand guedj maurel le-maire'.split())
PICCOLO=5.0             # un candidato dello scenario puo' mancare dall'ipotesi solo se vale meno di cosi'
MAX_SPOSTATI=25.0       # oltre questi punti da ridistribuire l'ipotesi non si usa
MENO_AFFIDABILE={'documento':1.0,'calcolata':1.25,'stimata':1.5}                # moltiplica la varianza campionaria
BLOCCHI={'melenchon':'sinistra','glucksmann':'sinistra','roussel':'sinistra','tondelier':'sinistra','arthaud':'sinistra',
 'philippe':'centro','attal':'centro','villepin':'centro','retailleau':'destra','lisnard':'destra','zemmour':'destra radicale','dupont-aignan':'destra radicale'}

# ---------- dati ----------
def carica(f):
    """[sondaggio], ognuno con le sue ipotesi normalizzate a 100"""
    P=C.OrderedDict()
    for r in csv.DictReader(f.open(encoding='utf-8')):
        if r['stato']!='verificato' or r['tour']!='1':continue
        p=P.setdefault(r['sondage_id'],dict(id=r['sondage_id'],ist=r['institut'],dal=dt.date.fromisoformat(r['terrain_debut']),al=dt.date.fromisoformat(r['terrain_fin']),ip=C.OrderedDict()))
        h=p['ip'].setdefault(r['configuration'],dict(y={},base=int(r['base_reale']),fonte=r['base_fonte']));h['y'][r['candidat_id']]=float(r['score'])
    for p in P.values():
        p['t']=p['dal'].toordinal()+(p['al']-p['dal']).days/2                   # meta' della rilevazione
        v=[x for h in p['ip'].values() for x in h['y'].values()]
        p['passo']=.5 if any(x%1 and x!=.5 for x in v) else 1.                  # 0,5 da solo e' la convenzione per "<1"
        p['ip']=[dict(h,y={c:x*100/sum(h['y'].values()) for c,x in h['y'].items()}) for h in p['ip'].values()]
    return sorted(P.values(),key=lambda p:p['t'])

# ---------- dove vanno i voti di chi manca ----------
class Trasferimenti:
    """I voti di c vanno ai presenti in proporzione a forza x affinita'(c, presente). L'affinita' si stima sulle coppie di ipotesi
    dello stesso sondaggio in cui la seconda ha gli stessi candidati meno qualcuno; senza dati resta 1 (solo la forza)."""
    def __init__(s,P,rid=1.5):
        co=[(p,a['y'],b['y']) for p in P for a,b in itertools.permutations(p['ip'],2) if set(b['y'])<set(a['y'])]
        s.n=len(co);s.nomi=sorted({c for _,a,_ in co for c in a});s.ix={c:i for i,c in enumerate(s.nomi)};k=len(s.nomi);s.B=np.zeros((k,k));s.sig=1.
        dati=[]
        for p,a,b in co:
            R=[s.ix[c] for c in b];T=[s.ix[c] for c in a if c not in b]
            dati.append((R,T,np.array([a[c] for c in b]),np.array([a[c] for c in a if c not in b]),np.array([b[c]-a[c] for c in b]),2*p['passo']**2/12+.25))
        coppie=sorted({(t,r) for R,T,*_ in dati for t in T for r in R});pos={x:i for i,x in enumerate(coppie)}
        for _ in range(60 if coppie else 0):                                    # Gauss-Newton con vincolo morbido verso 1
            A=np.eye(len(coppie))*rid;g=np.array([-rid*s.B[x] for x in coppie])
            for R,T,ya,yt,d,v in dati:
                J=np.zeros((len(R),len(coppie)));e=d.copy()
                for t,q in zip(T,yt):
                    w=np.maximum(ya,.1)*np.exp(s.B[t,R]);m=w/w.sum();e-=q*m
                    J[:,[pos[t,r] for r in R]]+=q*(np.diag(m)-np.outer(m,m))
                A+=J.T@J/v;g+=J.T@e/v
            passo=np.clip(np.linalg.solve(A,g),-.5,.5)
            for x,q in zip(coppie,passo):s.B[x]+=q
            if abs(passo).max()<1e-4:break
        if dati:                                                                # errore tipico per punto spostato, in aggiunta all'arrotondamento
            q=m=0.
            for p,a,b in co:
                via=[c for c in a if c not in b];z=s.togli(a,via);q+=sum((z[c]-b[c])**2-2*p['passo']**2/12 for c in b);m+=len(b)*sum(a[c] for c in via)**2
            s.sig=max(.02,(max(0.,q)/m)**.5)
    def quote(s,c,y):
        """come si dividono tra i presenti i voti di c"""
        w={r:max(q,.1)*(np.exp(s.B[s.ix[c],s.ix[r]]) if c in s.ix and r in s.ix else 1) for r,q in y.items()};t=sum(w.values());return {r:q/t for r,q in w.items()}
    def togli(s,y,via):
        z={c:q for c,q in y.items() if c not in via}
        for c in via:
            for r,m in s.quote(c,{r:y[r] for r in z}).items():z[r]+=y[c]*m
        return z
    def aggiungi(s,y,c,q):
        m=s.quote(c,y);return dict({r:max(0.,x-q*m[r]) for r,x in y.items()},**{c:q})

def comparsa(P):
    """{candidato: giorno del primo sondaggio che lo prova}: prima non faceva parte dell'offerta"""
    d={}
    for p in P:
        for h in p['ip']:
            for c in h['y']:d.setdefault(c,p['t'])
    return d
def livello_grezzo(P,c):
    """primo valore approssimato: media delle ipotesi che contengono c, nei sondaggi entro 20 giorni (o nel piu' vicino)"""
    v=[(p['t'],np.mean([h['y'][c] for h in p['ip'] if c in h['y']])) for p in P if any(c in h['y'] for h in p['ip'])]
    def f(t):
        d=max(20,min(abs(x-t) for x,_ in v));return float(np.mean([y for x,y in v if abs(x-t)<=d]))
    return f
def osservazioni(P,scen,tr,livelli,da,fuori=FUORI):
    """una osservazione per sondaggio, riportata allo scenario; livelli: {candidato: funzione del tempo} per chi manca dall'ipotesi"""
    out=[]
    for p in P:
        prove=[]
        for h in p['ip']:
            y=h['y']
            if set(y)&fuori:continue
            via=[c for c in y if c not in scen];q={c:livelli[c](p['t']) if p['t']>=da[c] else 0. for c in scen if c not in y}
            if any(x>=PICCOLO for x in q.values()):continue
            m=sum(y[c] for c in via)+sum(q.values())
            if m<=MAX_SPOSTATI:prove.append((m+sum(q.values()),m,h,via,q))      # chi manca pesa doppio: il suo valore va stimato
        if not prove:continue
        d0=min(x[0] for x in prove);z=[];scelte=[x for x in prove if x[0]<=d0+.5]
        for _,_,h,via,q in scelte:
            y=tr.togli(h['y'],via)
            for c,x in q.items():y=tr.aggiungi(y,c,x)
            z.append(y)
        h=scelte[0][2];y={c:float(np.mean([x[c] for x in z])) for c in scen}
        out.append(dict(id=p['id'],ist=p['ist'],t=p['t'],al=p['al'],y=y,visti={c for c in scen if c not in scelte[0][4]},spostati=d0,base=h['base'],fatt=MENO_AFFIDABILE[h['fonte']],passo=p['passo']))
    return out

# ---------- media nel tempo ----------
def scala(m):return (max(m,.5)*(100-max(m,.5)))**.5/10                         # errore tipico di una quota m, a meno del campione
class Curva:
    """livello(t) = passeggiata casuale; osservato = livello + effetto istituto + errore. Tutto gaussiano, soluzione esatta."""
    RW=np.geomspace(.01,.4,12);IST=np.geomspace(.05,.8,8);EXT=np.geomspace(.03,.6,6)
    TIPICI=(.06,.25,.15);LIBERTA=.8                                            # valori di partenza di variabilita' nel tempo, tra istituti, residua; quanto ci si puo' allontanare
    def __init__(s,O,c,sig):
        O=[o for o in O if c in o['visti']];s.c=c;s.t=np.array([o['t'] for o in O]);s.y=np.array([o['y'][c] for o in O]);s.ist=[o['ist'] for o in O];s.n=len(O)
        s.m=float(s.y.mean());s.u=np.array([[a==b for b in s.ist] for a in s.ist],float);s.t0=s.t.min();s.k=scala(float(np.median(s.y[-10:])))
        s.V=np.array([10*scala(o['y'][c])*10*scala(o['y'][c])/o['base']*o['fatt']+o['passo']**2/12+(sig*o['spostati'])**2 for o in O])
        s.par=s.stima()
        rw,ist,ext=s.par;s.Ki=np.linalg.inv(s.K(rw,ist,ext));s.a=s.Ki@(s.y-s.m)
    def liv(s,a,b,rw):return 900+(rw*s.k)**2*np.maximum(0,np.minimum.outer(a,b)-s.t0)
    def K(s,rw,ist,ext):return s.liv(s.t,s.t,rw)+(ist*s.k)**2*s.u+np.diag(s.V+(ext*s.k)**2)
    def stima(s):
        """variabilita' nel tempo, tra istituti e residua: massima verosimiglianza, con valori tipici di partenza per chi ha pochi dati"""
        best=None
        for rw,ist,ext in itertools.product(s.RW,s.IST,s.EXT):
            L=np.linalg.cholesky(s.K(rw,ist,ext));z=np.linalg.solve(L,s.y-s.m)
            q=-.5*z@z-np.log(np.diag(L)).sum()-.5*sum((np.log(v/v0)/s.LIBERTA)**2 for v,v0 in zip((rw,ist,ext),s.TIPICI))
            if best is None or q>best[0]:best=(q,(rw,ist,ext))
        return best[1]
    def media(s,t,ist=None):
        """(media, errore) del livello al giorno t; con ist, di cio' che pubblicherebbe quell'istituto (senza campionamento)"""
        t=np.atleast_1d(np.asarray(t,float));rw,si,ext=s.par;k=s.liv(t,s.t,rw);v=900+(rw*s.k)**2*np.maximum(0,t-s.t0)
        if ist:k=k+(si*s.k)**2*np.array([a==ist for a in s.ist],float);v=v+(si*s.k)**2
        return s.m+k@s.a,np.sqrt(np.maximum(1e-9,v-np.einsum('ij,jk,ik->i',k,s.Ki,k)))
    def istituto(s,i):
        x=(s.par[1]*s.k)**2;k=x*np.array([a==i for a in s.ist],float);return float(k@s.a),float(max(1e-9,x-k@s.Ki@k))**.5

def modello(P,scen,tr,fuori=FUORI):
    """curve dei candidati; tre giri, perche' il valore di chi manca da un'ipotesi si ricava dalle curve stesse"""
    da=comparsa(P);liv={c:livello_grezzo(P,c) for c in scen}
    for _ in range(3):
        O=osservazioni(P,scen,tr,liv,da,fuori)
        if not all(any(c in o['visti'] for o in O) for c in scen):raise SystemExit('Candidato mai sondato nello scenario: '+' '.join(scen))
        cur={c:Curva(O,c,tr.sig) for c in scen};liv={c:(lambda t,k=k:max(0.,float(k.media(t)[0][0]))) for c,k in cur.items()}
    return O,cur
def rn_misurato(P,oggi):
    """il candidato del RN su cui si fa la media: quello che gli istituti provano davvero"""
    return 'bardella' if CANDIDATO_RN=='bardella' and sum((oggi-p['al']).days<=60 and any('bardella' in h['y'] for h in p['ip']) for p in P)>=DIRETTI else 'le-pen'
def misurabile(scen,mis):
    """(scenario con il candidato RN misurato, candidati esclusi)"""
    return [mis if c in('le-pen','bardella') else c for c in scen],FUORI if mis=='le-pen' else (FUORI-{'bardella'})|{'le-pen'}
def versioni(m,e,ef,mis):
    """[(candidato RN, (medie, errori))] da pubblicare per uno scenario"""
    if mis=='bardella':return [('bardella',(m,e))]
    b=('bardella',con_bardella(m,e,ef));return [b] if CANDIDATO_RN=='bardella' else [('le-pen',(m,e)),b]
def fermi(P,oggi,giorni=8):
    """{scenario: data dell'ultimo sondaggio usabile} per gli scenari rimasti indietro: succede quando si ritira un candidato di peso e i sondaggi nuovi non lo provano piu'"""
    out={}
    if not P:return out
    tr=Trasferimenti(P);da=comparsa(P);mis=rn_misurato(P,oggi);ult=max(p['al'] for p in P)
    for nome,scen in SCENARI.items():
        s,fu=misurabile(scen,mis);s=[c for c in s if c in da];O=osservazioni([p for p in P if (ult-p['al']).days<=90],s,tr,{c:livello_grezzo(P,c) for c in s},da,fu);u=max((o['al'] for o in O),default=None)
        if not u or (ult-u).days>giorni:out[nome]=str(u) if u else None
    return out
def a_cento(m):
    t=sum(max(0.,x) for x in m.values());return {c:max(0.,x)*100/t for c,x in m.items()}

# ---------- senza Le Pen ----------
def effetto_bardella(P):
    """(punti in piu' del RN, errore, {blocco: variazione relativa}, coppie, sondaggi), dalle ipotesi gemelle sullo stesso campione"""
    per=C.defaultdict(list)
    for p in P:
        for a,b in itertools.permutations([h['y'] for h in p['ip']],2):
            if 'le-pen' in a and 'bardella' in b and set(a)-{'le-pen'}==set(b)-{'bardella'}:per[p['id']].append((a,b))
    d=[np.mean([b['bardella']-a['le-pen'] for a,b in v]) for v in per.values()];bl={}
    for k in set(BLOCCHI.values()):
        x=sum(a.get(c,0)/len(v) for v in per.values() for a,b in v for c in BLOCCHI if BLOCCHI[c]==k);y=sum(b.get(c,0)/len(v) for v in per.values() for a,b in v for c in BLOCCHI if BLOCCHI[c]==k);bl[k]=y/x-1
    return float(np.mean(d)),float(np.std(d,ddof=1)),bl,sum(map(len,per.values())),len(d)
def con_bardella(m,e,ef):
    """dallo scenario con Le Pen a quello con Bardella: il RN guadagna, gli altri cedono secondo il loro blocco"""
    piu,sd,bl,*_=ef;w={c:-bl.get(BLOCCHI.get(c),0)*m[c] for c in m if c!='le-pen'};t=sum(w.values());y={'bardella':m['le-pen']+piu}
    for c in w:y[c]=max(0.,m[c]-w[c]*piu/t) if t>0 else m[c]*(1-piu/(100-m['le-pen']))
    s={c:(e[c]**2+(abs(m[c]-y[c]))**2)**.5 for c in w};s['bardella']=(e['le-pen']**2+sd**2+1.5**2)**.5   # 1,5: la differenza ha sei mesi e la campagna e' cambiata
    return a_cento(y),s

def main():
    a=argparse.ArgumentParser();a.add_argument('--oggi');a=a.parse_args();oggi=dt.date.fromisoformat(a.oggi) if a.oggi else dt.date.today()
    P=[p for p in carica(D/'sondaggi.csv') if p['al']<=oggi];tr=Trasferimenti(P);ef=effetto_bardella(P);mis=rn_misurato(P,oggi);M=[];E=[]
    print(f"sondaggi {len(P)} | coppie per i trasferimenti {tr.n}, errore per punto spostato {tr.sig:.3f} | Bardella {ef[0]:+.1f} (scarto {ef[1]:.1f}) da {ef[3]} coppie in {ef[4]} sondaggi")
    da=comparsa(P)
    for nome,scen in SCENARI.items():
        scen,fu=misurabile(scen,mis);scen=[c for c in scen if c in da]          # un candidato appena aggiunto e non ancora sondato non deve bloccare il calcolo
        try:O,cur=modello(P,scen,tr,fu)
        except SystemExit as e:print(f'{nome}: saltato. {e}');continue
        print(f"{nome}: {len(O)} sondaggi dal {O[0]['al']} al {O[-1]['al']}, punti spostati in media {np.mean([o['spostati'] for o in O[-8:]]):.1f} (ultimi 8)")
        inizio=max(k.t0 for k in cur.values() if k.media(k.t.max())[0][0]>=PICCOLO)   # da quando tutti i candidati di peso sono sondati
        giorni=list(range(int(inizio),oggi.toordinal()+1))
        val={c:k.media(giorni) for c,k in cur.items()}
        for i,g in enumerate(giorni):
            m={c:float(v[0][i]) for c,v in val.items()};e={c:float(v[1][i]) for c,v in val.items()};m=a_cento({c:x for c,x in m.items() if g>=int(cur[c].t0)})
            for rn,(mm,ee) in versioni(m,e,ef,mis):
                if rn!=CANDIDATO_RN and g!=giorni[-1]:continue                  # per l'alternativa a Le Pen solo l'ultimo giorno: prima non c'e' una serie
                for c in sorted(mm,key=lambda c:-mm[c]):M.append([nome,rn,dt.date.fromordinal(g),c,f'{mm[c]:.2f}',f'{max(0,mm[c]-1.645*ee[c]):.2f}',f'{mm[c]+1.645*ee[c]:.2f}'])
        for i in sorted({o['ist'] for o in O}):
            for c,k in cur.items():
                n=k.ist.count(i)
                if n:x,s=k.istituto(i);E.append([nome,i,c,n,f'{x:.2f}',f'{s:.2f}'])
    for f,t,r in(('medie.csv',['scenario','candidato_rn','data','candidat_id','media','min90','max90'],M),('effetti_istituto.csv',['scenario','institut','candidat_id','sondaggi','effetto','errore'],E)):
        with (D/f).open('w',newline='',encoding='utf-8') as fo:w=csv.writer(fo);w.writerow(t);w.writerows(r)
if __name__=='__main__':main()
