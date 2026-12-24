#!/usr/bin/env python3
"""Simulazione delle presidenziali 2027: primo turno, coppie al ballottaggio, secondo turno.

    python scripts/simula.py              simula con i sondaggi noti oggi
    python scripts/simula.py --oggi 2026-11-01    come se fosse quel giorno: usa solo i sondaggi gia' usciti
    python scripts/simula.py --storia             ricostruisce l'evoluzione, una data a settimana da meta' ottobre
    python scripts/simula.py --taratura   rimisura gli errori storici (2002-2022), rifa' la taratura e il test retrospettivo

Come funziona
1. Su ogni presidenziale passata si ricalcola la media di media.py com'era a 2-120 giorni dal voto e la si confronta col risultato.
   L'errore misurato comprende gia' tutto: errore della media, opinioni che cambiano, errore comune a tutti gli istituti.
2. Si lavora sulle radici quadrate delle quote: un candidato al 9% e uno al 30% sbagliano in modo confrontabile, nessuno va sotto zero.
   Varianza = a^2 + b^2 * giorni/100, code spesse (t di Student), somma sempre 100. Provati e scartati, perche' fuori campione
   peggiorano: legami tra candidati della stessa area, ampiezza diversa secondo la taglia, tendenza recente, ritorno verso la media,
   correzione dell'estrema destra al primo turno (sopravvalutata nel 2007 e 2017, sottovalutata nel 2002 e 2012: nessuna regola).
   Una sola correzione sistematica: a sinistra, nei mesi prima del voto, i sondaggi sottovalutano Melenchon e sopravvalutano il
   candidato socialista o ecologista (voto utile). Sulle elezioni escluse dal calcolo migliora le percentuali di voto, non la
   probabilita' di superare il primo turno. Vedi spinta().
3. La taratura usa i candidati che contano (almeno SOGLIA): i piccoli sbagliano meno e renderebbero le forchette troppo strette.

Il modello si stringe da solo con l'avvicinarsi del voto: meno giorni (quindi meno errore, come misurato nel passato) e
piu' peso ai sondaggi recenti. Il numero di sondaggi non stringe le forchette del primo turno: provato, non cambia nulla. Dopo il primo turno si scrive il risultato in dati/primo_turno_2027.csv (candidat_id,score): la coppia diventa
certa e contano i sondaggi usciti dopo quella sera. Secondo turno: vedi secondo.py.

Le elezioni sono cinque: le probabilita' sono ordini di grandezza. Vanno in cache/simulazione (fuori da git) e NON si pubblicano
prima del test retrospettivo del punto 5."""
import argparse,collections as C,csv,datetime as dt,json,math,sys
from processi import processi
import numpy as np,media as M,secondo as Z
from storico import RITARDO,VOTO
D=M.D;OUT=M.Q/'cache'/'simulazione';CAL=json.loads((D/'calendario.json').read_text(encoding='utf-8'));VOTO27,BALL27=(dt.date.fromisoformat(CAL[k]) for k in('primo','secondo'));PRIMO=D/'primo_turno_2027.csv'
GIORNI=Z.GIORNI;SOGLIA=4.;GDL=8                          # gradi di liberta' fissi: cinque elezioni non bastano a stimarli
PS17={'valls','montebourg','peillon','hamon','hollande'}                        # 2017: fino alle primarie di gennaio il PS ha un candidato qualunque

SINISTRA={'radicale':{'melenchon'},'moderata':{'jospin','royal','hollande','hamon','jadot','hidalgo','glucksmann','faure'}}
REGOLE=2                                                                        # aumentarlo quando cambiano i calcoli: la serie delle probabilita' pubblicata si ricostruisce
ULTIMI=5                                                                        # avversario del test: media semplice degli ultimi 5 sondaggi con lo stesso motore d'errore
PRUDENZA=3                                                                      # la correzione media si riduce di n/(n+3), con n elezioni

# ---------- errori storici ----------
def carica(anno,fine,giorni=200):
    """(sondaggi noti a quella data, nella forma di media.py; risultato)"""
    P=C.OrderedDict();R={}
    for r in csv.DictReader((D/('storico.csv' if anno>=2002 else 'storico_vecchie.csv')).open(encoding='utf-8')):
        if int(r['anno'])!=anno or r['tour']!='1':continue
        if r['institut']=='Risultato':R[r['candidat_id']]=float(r['score']);continue
        a,b=map(dt.date.fromisoformat,(r['terrain_debut'],r['terrain_fin']))
        uscita=b+dt.timedelta(RITARDO.get(anno,0))                              # noto solo dopo la pubblicazione
        if anno<2002 and uscita>VOTO[anno]-dt.timedelta(8):continue              # prima del 2002 niente sondaggi nella settimana del voto
        if uscita>fine or (fine-b).days>giorni:continue
        p=P.setdefault(r['sondage_id'],dict(id=r['sondage_id'],ist=r['institut'],dal=a,al=b,t=a.toordinal()+(b-a).days/2,ip=C.OrderedDict(),n=int(r['echantillon'] or 1000)))
        p['ip'].setdefault(r['configuration'],{})[r['candidat_id']]=float(r['score'])
    for p in P.values():
        H=[]
        for y in p['ip'].values():
            ps=[c for c in y if c in PS17 and y[c]>0]
            if anno==2017 and len(ps)==1:y={('hamon' if c==ps[0] else c):x for c,x in y.items()}
            s=sum(y.values());H.append(dict(y={c:x*100/s for c,x in y.items()},base=max(300,int(min(p['n'],4000)*.65)),fonte='stimata'))   # base reale ignota: 65% del campione
        p['passo']=.5 if any(x%1 and x not in(.5,.25) for y in p['ip'].values() for x in y.values()) else 1.;p['ip']=H
    return sorted(P.values(),key=lambda p:p['t']),R
def errore(a):
    anno,h=a;fine=VOTO[anno]-dt.timedelta(h);P,R=carica(anno,fine)
    visti=C.Counter(c for p in P for c in {c for q in p['ip'] for c in q['y']});scen=[c for c in R if visti[c]>=2]
    O,cur=M.modello(P,scen,M.Trasferimenti(P),set());m=M.a_cento({c:float(k.media(fine.toordinal())[0][0]) for c,k in cur.items()})
    return [[anno,h,len(O),c,f'{m[c]:.2f}' if c in m else '',R[c]] for c in sorted(R,key=lambda c:-R[c])]
def storia():
    """[caso]: un caso per elezione e distanza; i candidati sotto SOGLIA nella media stanno insieme, in fondo"""
    G=C.defaultdict(list);out=[]
    for r in csv.DictReader((D/'errori_storici.csv').open(encoding='utf-8')):G[int(r['anno']),int(r['giorni'])].append((r['candidat_id'],float(r['media'] or 0),float(r['risultato'])))
    for (a,h),v in G.items():
        g=[x for x in v if x[1]>=SOGLIA];m=np.array([x[1] for x in g]+[max(.5,100-sum(x[1] for x in g))]);r=np.array([x[2] for x in g]+[100-sum(x[2] for x in g)])
        out.append(dict(anno=a,h=h,nomi=[x[0] for x in g],m=m/m.sum()*100,r=r/r.sum()*100,n=len(g)))
    return out
def spinta(casi):
    """{area: scarto medio, in radici, per ognuna delle distanze GIORNI}"""
    out={}
    for k,nomi in SINISTRA.items():
        v=C.defaultdict(list)
        for c in casi:
            x=[(c['r'][i]/100)**.5-(c['m'][i]/100)**.5 for i,n in enumerate(c['nomi']) if n in nomi]
            if x:v[c['h']].append(np.mean(x))
        out[k]=[round(float(sum(v[h])/(len(v[h])+PRUDENZA)),4) for h in GIORNI]
    return out
def correggi(m,nomi,giorni,sp):
    """medie corrette, a somma 100; m puo' avere in fondo il gruppo dei piccoli"""
    u=np.sqrt(np.asarray(m,float)/100)
    for k,v in sp.items():
        for i,n in enumerate(nomi):
            if n in SINISTRA[k] and m[i]>=SOGLIA:u[i]=max(.05,u[i]+float(np.interp(giorni,GIORNI,v)))
    u=u*u;return u/u.sum()*100
def scarto(c,sp):
    """distanza (al quadrato) tra risultato e medie corrette"""
    u=np.sqrt(correggi(c['m'],c['nomi'],c['h'],sp)/100);v=np.sqrt(c['r']/100);z=np.linalg.svd(u[None])[2][1:]@(v/(u@v)-u)*10;return float(z@z)
def taratura(casi,sp=None):
    """(a, b, spinta) a massima verosimiglianza; la matrice e' proporzionale all'identita', quindi basta la somma dei quadrati"""
    sp=spinta(casi) if sp is None else sp;q=np.array([scarto(c,sp) for c in casi]);n=np.array([c['n'] for c in casi],float);h=np.array([c['h'] for c in casi])/100;best=None;f=(GDL-2)
    lg=sum(math.lgamma((GDL+x)/2)-math.lgamma(GDL/2)-.5*x*math.log(f*math.pi) for x in n)
    for a in np.arange(.02,1.001,.02):
        for b in np.arange(.2,2.001,.02):
            s=a*a+b*b*h;l=lg-.5*(n*np.log(s)).sum()-((GDL+n)/2*np.log1p(q/(s*f))).sum()
            if best is None or l>best[0]:best=(l,float(a),float(b))
    return (*best[1:],sp)

# ---------- simulazione ----------
def simula(m,giorni,par,n=100000,seme=2027,extra=None):
    """n risultati possibili (righe) per i candidati con media m; extra: errore in piu', in punti, per candidato"""
    g=np.random.default_rng(seme);m=np.asarray(m,float);m=m/m.sum();u=np.sqrt(m);a,b=par[:2];s=(a*a+b*b*giorni/100)**.5/10
    s=np.sqrt(s*s+(np.asarray(extra)/100/(2*np.maximum(u,.05)))**2) if extra is not None else s
    z=g.standard_normal((n,len(m)))*s*((GDL-2)/g.chisquare(GDL,(n,1)))**.5
    z-=(z@u)[:,None]*u;x=np.maximum(u+z,0)**2
    return x/x.sum(1)[:,None]*100
def con_piccoli(m,giorni,par,n,extra):
    """come nella taratura: chi e' sotto SOGLIA sta in un gruppo unico, diviso poi al suo interno. m in ordine decrescente"""
    m=np.asarray(m,float);m=m/m.sum()*100;k=int((m>=SOGLIA).sum())
    if len(m)-k<2:return simula(m,giorni,par,n,extra=extra)
    g=m[k:].sum();X=simula([*m[:k],g],giorni,par,n,extra=[*extra[:k],0]);f=(100/g)**.5   # dentro il gruppo le quote sono piu' grandi, l'errore pure
    return np.hstack([X[:,:k],X[:,k:]*simula(m[k:],giorni,(par[0]*f,par[1]*f),n,seme=2028)/100])
def ordinati(m,giorni,par,n,extra):
    """con_piccoli vuole le medie in ordine, e la correzione sulla sinistra puo' cambiarlo"""
    o=np.argsort(-np.asarray(m,float),kind='stable');return con_piccoli(np.asarray(m,float)[o],giorni,par,n,[extra[i] for i in o])[:,np.argsort(o)]
def primi_due(X):
    return np.sort(np.argpartition(-X,1,axis=1)[:,:2],axis=1)
def passano(X):
    """chi supera il primo turno: i primi due; se qualcuno ha piu' del 50% e' eletto subito e occupa tutte e due le colonne, perche' il ballottaggio non si tiene"""
    T=primi_due(X);e=X.max(1)>50;T[e]=X[e].argmax(1)[:,None];return T
def logp(x):return math.log(max(float(x),.005))                                  # sotto lo 0,5% non si scende: con cinque elezioni non avrebbe senso
def avversario(casi,ball,p2):
    """({elezione: (coppia, vincitore)}, errore tipico) della media semplice degli ultimi ULTIMI sondaggi: niente effetto istituto ne' correzioni, stesso motore d'errore"""
    G=[];O=C.defaultdict(list);E=[]
    for c in casi:
        P,R=carica(c['anno'],VOTO[c['anno']]-dt.timedelta(c['h']));v=C.defaultdict(list)
        for p in sorted(P,key=lambda p:(p['al'],p['t']))[-ULTIMI:]:
            for n in R:
                x=[q['y'][n] for q in p['ip'] if n in q['y']]
                if x:v[n].append(np.mean(x))
        m={n:float(np.mean(x)) for n,x in v.items()};s=sum(m.values());m={n:100*x/s for n,x in m.items()};nomi=[n for n in sorted(R,key=lambda n:-R[n]) if m.get(n,0)>=SOGLIA]
        x=np.array([m[n] for n in nomi]);x=np.append(x,max(.5,100-x.sum()));r=np.array([R[n] for n in nomi]);r=np.append(r,100-r.sum());G.append(dict(anno=c['anno'],h=c['h'],nomi=nomi,m=x/x.sum()*100,r=r/r.sum()*100,n=len(nomi)))
    for a in VOTO:
        t=taratura([c for c in G if c['anno']!=a],{})
        for c in (c for c in G if c['anno']==a):
            g=VOTO[a]-dt.timedelta(c['h']);PB,R2=Z.storici(a,g);R,S2=Z.medie(PB,c['nomi'],g.toordinal(),p2[a][3]);X=simula(c['m'],c['h'],t);T=passano(X[:,:-1]);q=Z.simula(X,c['m'][:-1],T,R,S2,c['h']+(Z.VOTO2[a]-VOTO[a]).days,p2[a]);w=np.where(q>50,T[:,0],T[:,1])
            O[a].append((logp((T==sorted(np.argsort(-c['r'][:-1])[:2])).all(1).mean()),logp((w==c['nomi'].index(max(R2,key=R2.get))).mean())));E.append(float(np.mean((c['m']-c['r'])[:-1]**2)))
    return {a:tuple(np.mean(v,0)) for a,v in O.items()},float(np.mean(E))**.5
def prova(casi,ball):
    """test retrospettivo: ogni elezione simulata con le tarature fatte sulle altre quattro, primo e secondo turno insieme.
    Confronto con una previsione semplice: passano i primi due della media, vince chi dei due e' avanti nei sondaggi di ballottaggio.
    Alla previsione semplice si da' la probabilita' che avrebbe meritato nelle altre quattro elezioni alla stessa distanza."""
    senza=lambda L,k,a:[c for c in L if k(c)!=a];p1={a:taratura(senza(casi,lambda c:c['anno'],a)) for a in VOTO};p2={a:Z.taratura(senza(ball,lambda c:c[0],a)) for a in VOTO};cop=C.defaultdict(list);pas=[];U={}
    print("taratura senza ciascuna elezione:",{a:(*(round(x,2) for x in p1[a][:2]),*p2[a]) for a in VOTO});err=[[],[]]
    for c in casi:
        a,h=c['anno'],c['h'];giorno=VOTO[a]-dt.timedelta(h);P,R2=Z.storici(a,giorno);nomi=c['nomi'];R,E=Z.medie(P,nomi,giorno.toordinal(),p2[a][3]);m=c['m'][:-1];mc=correggi(c['m'],nomi,h,p1[a][2])
        for k,x in enumerate((c['m'],mc)):err[k].append(float(np.mean((x-c['r'])[:-1]**2)))
        X=simula(mc,h,p1[a]);T=passano(X[:,:-1]);q=Z.simula(X,m,T,R,E,h+(Z.VOTO2[a]-VOTO[a]).days,p2[a]);w=np.where(q>50,T[:,0],T[:,1])
        vera=sorted(np.argsort(-c['r'][:-1])[:2]);v=nomi.index(max(R2,key=R2.get));oggi=sorted(np.argsort(-m)[:2]);tv=(T==vera).all(1);R0=Z.medie(P,nomi,giorno.toordinal())[0];fav=oggi[0] if R0[oggi[0],oggi[1]]>50 or (R0[oggi[0],oggi[1]]==50 and m[oggi[0]]>m[oggi[1]]) else oggi[1]
        U[a,h]=dict(coppia=tv.mean(),vince=(w==v).mean(),semplice=vera==oggi,fav=fav==v,ncop=len(nomi)*(len(nomi)-1)//2,nomi=len(nomi),q=q[tv],r2=R2[nomi[vera[0]]],sondata=tuple(sorted(R2)) in P)
        for i in range(len(nomi)):pas.append(((T==i).any(1).mean(),i in vera))
        for l in(50,80,90):
            lo,hi=np.percentile(X[:,:-1],[50-l/2,50+l/2],axis=0);den=list((c['r'][:-1]>=lo)&(c['r'][:-1]<=hi));cop[1,h,l]+=den;cop[a,l]+=den
            if l==90:[cop['fascia',0 if x<8 else 1 if x<20 else 2].append(d) for x,d in zip(m,den)]
            if U[a,h]['sondata'] and tv.sum()>500:lo,hi=np.percentile(U[a,h]['q'],[50-l/2,50+l/2]);cop[2,h,l].append(lo<=U[a,h]['r2']<=hi)
    som=C.Counter();per={a:C.Counter() for a in VOTO}
    print("giorni | coppia vera (* = primi due della media) | vincitore vero | punteggio coppia e vincitore: modello contro semplice (piu' alto e' meglio)")
    for h in GIORNI:
        s=C.Counter()
        for a in VOTO:
            u=U[a,h];al=[U[b,h] for b in VOTO if b!=a];f=(sum(x['semplice'] for x in al)+.5)/5;g=(sum(x['fav'] for x in al)+.5)/5
            x=dict(cm=logp(u['coppia']),cs=logp(f if u['semplice'] else (1-f)/(u['ncop']-1)),vm=logp(u['vince']),vs=logp(g if u['fav'] else (1-g)/(u['nomi']-1)));per[a].update(x)
            for k in x:s[k]+=x[k]/5
        som.update(s);print(f"{h:>6} | {'  '.join(str(a)+' '+format(100*U[a,h]['coppia'],'.0f')+'%'+('*' if U[a,h]['semplice'] else '') for a in VOTO)} | {'  '.join(str(a)+' '+format(100*U[a,h]['vince'],'.0f')+'%'+('*' if U[a,h]['fav'] else '') for a in VOTO)} | {s['cm']:.2f}/{s['cs']:.2f}  {s['vm']:.2f}/{s['vs']:.2f}")
    print('punteggio medio: coppia %.2f contro %.2f, vincitore %.2f contro %.2f'%tuple(som[k]/len(GIORNI) for k in('cm','cs','vm','vs')))
    av,ea=avversario(casi,ball,p2);D5=np.array([per[a]['cm']/len(GIORNI)-av[a][0] for a in VOTO]);pari=bool(D5.mean()+2*D5.std(ddof=1)/len(D5)**.5>=0)   # non dimostrabilmente peggio: la differenza sta entro due errori standard
    print(f"media degli ultimi {ULTIMI} sondaggi, stesso motore d'errore: coppia {np.mean([v[0] for v in av.values()]):.2f}, vincitore {np.mean([v[1] for v in av.values()]):.2f}, errore {ea:.2f}; coppia, modello meno avversario {D5.mean():+.3f} (+-{D5.std(ddof=1)/len(D5)**.5:.3f}), alla pari {pari}")
    fasce={k:round(100*float(np.mean(cop['fascia',i]))) for i,k in enumerate(('4-8','8-20','20+'))};print('forchette al 90% per livello nei sondaggi:',fasce)
    print('errore tipico al primo turno: %.2f punti, media dei sondaggi senza correzione %.2f'%(np.mean(err[1])**.5,np.mean(err[0])**.5))
    for k in(1,2):print(f'turno {k}, quante volte la forchetta contiene il risultato:',' '.join(f"{l}% -> {100*np.mean([x for h in GIORNI for x in cop[k,h,l]]):.0f}%" for l in(50,80,90)),f"({len([x for h in GIORNI for x in cop[k,h,90]])} casi)")
    righe=[dict(giorni=h,**{str(a):dict(coppia=round(100*float(U[a,h]['coppia'])),vince=round(100*float(U[a,h]['vince'])),semplice=bool(U[a,h]['semplice'])) for a in VOTO}) for h in GIORNI]
    (D/'test.json').write_text(json.dumps(dict(punteggi={k:round(som[k]/len(GIORNI),2) for k in('cm','cs','vm','vs')},ultimi=dict(sondaggi=ULTIMI,coppia=round(float(np.mean([v[0] for v in av.values()])),2),vincitore=round(float(np.mean([v[1] for v in av.values()])),2),errore=round(ea,2),pari=pari),fasce=fasce,copertura={str(k):{str(l):round(100*float(np.mean([x for h in GIORNI for x in cop[k,h,l]]))) for l in(50,80,90)} for k in(1,2)},per_elezione={str(a):dict({k:round(v/len(GIORNI),2) for k,v in per[a].items()},c5=round(float(av[a][0]),2),v5=round(float(av[a][1]),2),copertura=round(100*float(np.mean(cop[a,90])))) for a in VOTO},errore=[round(float(np.mean(x))**.5,2) for x in err],righe=righe),ensure_ascii=False,indent=1)+'\n',encoding='utf-8',newline='\n')
    print('per elezione (punteggi e forchette al 90%):',{a:(*(round(per[a][k]/len(GIORNI),2) for k in('cm','cs','vm','vs')),round(100*float(np.mean(cop[a,90])))) for a in VOTO})
    p=np.array([x for x,_ in pas]);v=np.array([x for _,x in pas])
    for lo,hi in((0,.05),(.05,.25),(.25,.5),(.5,.8),(.8,.95),(.95,1.01)):
        k=(p>=lo)&(p<hi)
        if k.any():print(f"  passaggio previsto tra {100*lo:.0f} e {min(100,100*hi):.0f}%: in media {100*p[k].mean():.0f}%, avvenuto {100*v[k].mean():.0f}% ({k.sum()} casi)")

# ---------- 2027 ----------
SC={}                                                                            # medie gia' calcolate, per data: servono sia alla previsione sia alla versione senza correzione
def scenari(oggi):
    if oggi not in SC:SC[oggi]=_scenari(oggi)
    return SC[oggi]
def _scenari(oggi):
    """{(scenario, candidato RN): ({candidato: media}, {candidato: errore})} con i soli sondaggi noti a quella data"""
    P=[p for p in M.carica(D/'sondaggi.csv') if p['al']<=oggi];tr=M.Trasferimenti(P);ef=M.effetto_bardella(P);da=M.comparsa(P);mis=M.rn_misurato(P,oggi);out={};g=oggi.toordinal()
    for nome,scen in M.SCENARI.items():
        scen,fu=M.misurabile(scen,mis);scen=[c for c in scen if da.get(c,1e9)<=g]
        try:_,cur=M.modello(P,scen,tr,fu)
        except SystemExit:continue                                              # scenario non ancora sondato a quella data
        v={c:k.media(g) for c,k in cur.items()};m=M.a_cento({c:float(x[0][0]) for c,x in v.items()});e={c:float(x[1][0]) for c,x in v.items()}
        for rn,x in M.versioni(m,e,ef,mis):out[nome,rn]=x
    return out
def istogramma(x,centro,passo,lato):
    """quante simulazioni su cento in ogni barra; 'lato' barre per parte, le estreme raccolgono anche cio' che sta oltre"""
    k=np.clip(np.floor((x-centro)/passo),-lato,lato-1).astype(int)+lato;return [round(float(v),2) for v in 100*np.bincount(k,minlength=2*lato)/len(x)]
N=1000000;N_STORIA=200000;QUOTA_PROVA=4                                                  # simulazioni per scenario; per i comandi della pagina una su QUOTA_PROVA
MARGINE=(0,2.5,16);QUOTA=(50,2,15)                                                # centro, larghezza e numero di barre per parte
PASSI=tuple(range(-10,11));LARGHEZZE=(60,100,140,180);PASSI3=tuple(x/2 for x in range(-12,13))   # comandi della pagina: punti spostati, ampiezza dell'errore in %
# pulsanti «Come…»: per ogni posto, in ordine di preferenza; il primo con uno scarto nel verso giusto, di almeno 2 punti e dentro il cursore. Lontano dal voto Melenchon e Pecresse 2022 escono dal cursore
ESEMPI=((1,((2002,'le-pen','Jean-Marie Le Pen nel 2002'),)),(1,((2022,'melenchon','Mélenchon nel 2022'),(2017,'macron','Macron nel 2017'))),
        (-1,((2002,'jospin','Jospin nel 2002'),)),(-1,((2022,'pecresse','Pécresse nel 2022'),(2017,'fillon','Fillon nel 2017'))))
def esempi(giorni):
    """quanto si sono mossi davvero, da questa distanza al voto, alcuni candidati del passato: [(testo, punti)]"""
    v=C.defaultdict(dict)
    for r in csv.DictReader((D/'errori_storici.csv').open(encoding='utf-8')):
        if r['media']:v[int(r['anno']),r['candidat_id']][int(r['giorni'])]=float(r['risultato'])-float(r['media'])
    q=lambda a,c:round(float(np.interp(giorni,sorted(v[a,c]),[v[a,c][h] for h in sorted(v[a,c])])))
    z=[next(((te,q(a,c)) for a,c,te in casi if 2<=segno*q(a,c)<=PASSI[-1]),None) for segno,casi in ESEMPI];return [x for x in z if x]
def sposta(X,i,d):
    """in ogni simulazione il candidato i prende d punti in piu'; gli altri cedono, o guadagnano, in proporzione"""
    x=np.clip(X[:,i]+d,0,99.);Y=X*((100-x)/np.maximum(100-X[:,i],1e-6))[:,None];Y[:,i]=x;return Y
def alla_prova(m,giorni,t,extra,nomi,chi,base,R,E,g2,n):
    """passa e vince per ogni ampiezza dell'errore, candidato spostato e passo: [ampiezza][spostato][passo][candidato], in %"""
    k=[nomi.index(c) for c in chi];par2=(t['legame'],t['c'],t['d']);P=[];V=[]
    for l in LARGHEZZE:
        f=l/100;X=ordinati(m,giorni,(t['a']*f,t['b']*f),n,extra);p=[];v=[]
        for i in k:
            a=[];b=[]
            for d in PASSI:
                Y=sposta(X,i,d) if d else X;T=passano(Y);q=Z.simula(Y,base,T,R,E,g2,par2);w=np.where(q>50,T[:,0],T[:,1])
                a.append([round(100*float((T==j).any(1).mean())) for j in k]);b.append([round(100*float((w==j).mean())) for j in k])
            p.append(a);v.append(b)
        P.append(p);V.append(v)
    return dict(chi=chi,passa=P,vince=V)
def uno_scenario(a):
    """primo turno, coppie e istogrammi di un solo scenario; None se non contiene i due candidati passati davvero"""
    sc,rn,m_,e_,oggi,t,n,prova,PB,piu,sb,fatto=a;F1=[];F2=[];H=dict(margine={},quota={},prova={},eletto={})
    giorni=max(0,(VOTO27-oggi).days);g2=max(0,(BALL27-oggi).days);par2=(t['legame'],t['c'],t['d']);rn_=t['rn']
    nomi=sorted(m_,key=lambda c:-m_[c]);m=np.array([m_[c] for c in nomi]);vivo=rn=='bardella' and sum((oggi-h['al']).days<=45 for k,v in PB.items() if 'bardella' in k for h in v)>=(1 if fatto else 3)   # sondaggi recenti su Bardella al ballottaggio: allora valgono i suoi
    come=[c if vivo or c!='bardella' else 'le-pen' for c in nomi];R,E=Z.medie(PB,come,oggi.toordinal(),rn_)
    if rn=='bardella' and not vivo:
        i=nomi.index(rn);j=[k for k in range(len(nomi)) if k!=i];R[i,j]+=piu;R[j,i]-=piu;E[i,j]=E[j,i]=np.hypot(E[i,j],sb)
    if fatto:
        if set(sorted(fatto,key=lambda c:-fatto[c])[:2])-set(nomi):return None
        X=np.tile([fatto.get(c,0.) for c in nomi],(n,1));nuovi=any(h['al']>=VOTO27 for h in PB.get(tuple(sorted(sorted(fatto,key=lambda c:-fatto[c])[:2])),[]));base=X[0] if nuovi else m
    else:
        extra=[max(0,e_[c]**2-.8**2)**.5 if c=='bardella' else 0. for c in nomi]   # il passaggio da Le Pen a Bardella e' un'incertezza che la storia non contiene
        X=ordinati(correggi(m,nomi,giorni,t['sinistra']),giorni,(t['a'],t['b']),n,extra);base=m   # base: le medie non corrette, su cui e' misurato il legame
    T=primi_due(X) if fatto else passano(X);q=Z.simula(X,base,T,R,E,g2,par2);w=np.where(q>50,T[:,0],T[:,1]);primo=X.argmax(1)
    alto=np.sort(X,axis=1)[:,::-1][:,:3];sub=alto[:,0]-50                   # sub > 0: eletto al primo turno, e di tanto resta fuori il secondo
    if not fatto:H['eletto'][f'{sc}/{rn}']=round(100*float((sub>0).mean()),1)
    for i,c in enumerate(nomi):
        if not fatto and (T==i).any(1).mean()>=.01:H['margine'].setdefault(f'{sc}/{rn}',{})[c]=istogramma(np.where((sub>0)&(X[:,i]<alto[:,0])&(X[:,i]>=alto[:,1]),-sub,np.where(X[:,i]>=alto[:,1],X[:,i]-alto[:,2],X[:,i]-alto[:,1])),*MARGINE)
        z=np.percentile(X[:,i],[5,25,50,75,95]);ok=(T==i).any(1);F1.append([sc,rn,oggi,giorni,c,f'{m[i]:.1f}',*[f'{x:.1f}' for x in z],f'{100*ok.mean():.1f}',f'{100*(primo==i).mean():.1f}',f'{100*(w==i).mean():.1f}'])
    for (i,j),k in C.Counter(map(tuple,T.tolist())).most_common():
        if i==j:continue                                                        # eletto al primo turno: nessuna sfida
        s=(T==(i,j)).all(1)
        if k>=.01*n:H['quota'].setdefault(f'{sc}/{rn}',{})[f'{nomi[i]}/{nomi[j]}']=istogramma(q[s],*QUOTA)
        z=np.percentile(q[s],[5,50,95]);F2.append([sc,rn,oggi,nomi[i],nomi[j],f'{100*k/n:.1f}',f'{R[i,j]:.1f}',*[f'{x:.1f}' for x in z],f'{100*(q[s]>50).mean():.0f}'])
    if prova and not fatto:
        chi=[r[4] for r in F1 if (r[0],r[1])==(sc,rn) and float(r[11])>=1]
        g=H['prova'][f'{sc}/{rn}']=alla_prova(correggi(m,nomi,giorni,t['sinistra']),giorni,t,extra,nomi,chi,base,R,E,g2,max(1,n//QUOTA_PROVA))
        uf={r[4]:r for r in F1 if (r[0],r[1])==(sc,rn)}                      # a comandi fermi, gli stessi numeri della previsione (che usa piu' simulazioni)
        for k,v in(('passa',11),('vince',13)):
            for x in g[k][LARGHEZZE.index(100)]:x[PASSI.index(0)]=[float(uf[c][v]) for c in chi]
    if prova and fatto:                                                     # dopo il primo turno si sposta la quota del primo nome
        i,j=T[0];z=np.median(q);H['prova'][f'{sc}/{rn}']=dict(a=nomi[i],b=nomi[j],vince=[[round(100*float((z+(q-z)*l/100+d>50).mean())) for d in PASSI3] for l in LARGHEZZE])
        H['prova'][f'{sc}/{rn}']['vince'][LARGHEZZE.index(100)][PASSI3.index(0)]=round(100*float((q>50).mean()),1)
    return F1,F2,H
def risultato():
    """{candidato: percentuale} scritto a mano la sera del voto: un errore di battitura deve fermare tutto, con un messaggio chiaro"""
    R=list(csv.reader(PRIMO.open(encoding='utf-8-sig')));noti={r['candidat_id'] for r in csv.DictReader((D/'sondaggi.csv').open(encoding='utf-8'))};male=lambda x:SystemExit(f'{PRIMO.name}: {x}')
    if not R or [x.strip() for x in R[0]]!=['candidat_id','score']:raise male('la prima riga deve essere candidat_id,score')
    out={}
    for r in R[1:]:
        if not ''.join(r).strip():continue
        if len(r)!=2:raise male(f'riga «{",".join(r)}»: servono nome e percentuale, con il punto decimale (30.5)')
        if r[0].strip() not in noti:raise male(f'candidato «{r[0]}» sconosciuto: usare i nomi della colonna candidat_id di sondaggi.csv')
        out[r[0].strip()]=float(r[1].replace(',','.'))
    if not 97<=sum(out.values())<=103:raise male(f'le percentuali sommano {sum(out.values()):.1f}, non 100')
    return out
def previsione(oggi,t,n=N,prova=False,insieme=False,sc=None):
    """[righe candidati], [righe coppie], istogrammi. margine: punti sopra o sotto la soglia per passare (il secondo tra gli altri candidati);
    quota: voti al ballottaggio del primo nome della coppia; prova=True aggiunge gli scenari per i comandi della pagina"""
    PB,(piu,sb)=Z.attuali(oggi);fatto=risultato() if PRIMO.exists() and oggi>=VOTO27 else None
    if fatto:PB={k:[h for h in v if h['al']>=VOTO27] or v for k,v in PB.items()}   # dopo il primo turno contano i sondaggi nuovi, se ci sono
    L=[(sc,rn,m,e,oggi,t,n,prova,PB,piu,sb,fatto) for (sc,rn),(m,e) in (sc or scenari(min(oggi,VOTO27-dt.timedelta(1)))).items()]
    if fatto:
        R=[next((x for x in map(uno_scenario,L) if x),None)]                      # l'offerta e' ormai quella vera: basta il primo scenario che la contiene
        if not R[0]:raise SystemExit('I due qualificati non stanno insieme in nessuno scenario di media.py: aggiungerli in testa al file.')
    elif insieme:
        with processi() as ex:R=list(ex.map(uno_scenario,L))   # uno scenario per processo: il risultato non dipende dall'ordine
    else:R=list(map(uno_scenario,L))
    return [r for x in R for r in x[0]],[r for x in R for r in x[1]],{k:{s:v for x in R for s,v in x[2][k].items()} for k in('margine','quota','prova','eletto')}
def ricostruisci(oggi,t,date=None):
    """previsioni del primo turno che il modello avrebbe fatto, una a settimana da meta' ottobre (o alle date indicate), con i soli sondaggi noti a ogni data"""
    date=date or [oggi-dt.timedelta(7*i) for i in range(40) if dt.date(2026,10,18)<=oggi-dt.timedelta(7*i)<VOTO27][::-1]
    with processi() as ex:
        nuove=[d for d in date if d not in SC];SC.update(zip(nuove,ex.map(_scenari,nuove)));k=len(date)
        return [r for f1,_,_ in ex.map(previsione,date,[t]*k,[N_STORIA]*k,[False]*k,[False]*k,[SC[d] for d in date]) for r in f1]
def scrivi(f,te,r,chiave=None):
    """con chiave (indice della data) aggiunge all'archivio, sostituendo le righe delle stesse date"""
    OUT.mkdir(parents=True,exist_ok=True);p=OUT/f;r=[list(map(str,x)) for x in r]
    if chiave is not None and p.exists():nuove={x[chiave] for x in r};r=sorted([x for x in list(csv.reader(p.open(encoding='utf-8')))[1:] if x[chiave] not in nuove]+r,key=lambda x:x[chiave])
    with p.open('w',newline='',encoding='utf-8') as fo:w=csv.writer(fo);w.writerow(te.split());w.writerows(r)
TE1='scenario candidato_rn data giorni candidat_id media min90 min50 mediana max50 max90 passa primo vince'

def main():
    A=argparse.ArgumentParser();A.add_argument('--taratura',action='store_true');A.add_argument('--storia',action='store_true');A.add_argument('--oggi');A=A.parse_args();oggi=dt.date.fromisoformat(A.oggi) if A.oggi else dt.date.today()
    if A.taratura:
        with processi() as ex:R=[r for x in ex.map(errore,[(a,h) for a in VOTO for h in GIORNI]) for r in x]
        with (D/'errori_storici.csv').open('w',newline='',encoding='utf-8') as f:w=csv.writer(f);w.writerow('anno giorni sondaggi candidat_id media risultato'.split());w.writerows(R)
        casi=storia();ball=Z.storia();prova(casi,ball);a,b,sp=taratura(casi);l,c,d,rn=Z.taratura(ball)
        (D/'taratura.json').write_text(json.dumps(dict(a=round(a,2),b=round(b,2),legame=l,c=c,d=d,rn=rn,giorni=list(GIORNI),sinistra=sp,gradi_liberta=GDL,soglia=SOGLIA,elezioni=list(VOTO)))+'\n',encoding='utf-8',newline='\n');print(f'taratura finale: a={a:.2f} b={b:.2f} legame={l} c={c} d={d} rn={rn} sinistra={sp}')
    t=json.loads((D/'taratura.json').read_text(encoding='utf-8'))
    if A.storia:
        scrivi('evoluzione.csv',TE1,ricostruisci(oggi,t),2)
    F1,F2,_=previsione(oggi,t,insieme=True);scrivi('candidati.csv',TE1,F1);scrivi('coppie.csv','scenario candidato_rn data candidato_1 candidato_2 probabilita media_1 min90_1 mediana_1 max90_1 vince_1',F2);scrivi('evoluzione.csv',TE1,F1,2)
    for k in dict.fromkeys((r[0],r[1]) for r in F1):
        a=[r for r in F1 if (r[0],r[1])==k];b=[r for r in F2 if (r[0],r[1])==k];print(f"\n{k[0]} / {k[1]} ({a[0][3]} giorni al voto)")
        print('  '+' | '.join(f"{r[4]} {r[5]} [{r[6]}-{r[10]}] passa {float(r[11]):.0f}% vince {float(r[13]):.0f}%" for r in a if float(r[11])>=1));print('  coppie: '+', '.join(f"{r[3]}-{r[4]} {float(r[5]):.0f}% (vince {r[3]} {r[10]}%)" for r in b[:5]))
if __name__=='__main__':main()
