#!/usr/bin/env python3
"""Aggiorna i sondaggi per le presidenziali francesi 2027.
Sondax fornisce i dati; la scheda depositata alla Commission des sondages (o il rapporto
dell'istituto) li conferma. Cio' che non si riesce a verificare resta fuori dal modello."""
import argparse,collections as C,csv,datetime as dt,difflib,hashlib,html,json,os,re,statistics as st,subprocess,sys,time,unicodedata
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import quote
Q=Path(__file__).resolve().parent.parent;D=Q/'dati';K=Q/'cache';COM='https://www.commission-des-sondages.fr'
for x in(sys.stdout,sys.stderr):x.reconfigure(encoding='utf-8')   # su Windows il terminale non usa UTF-8
SONDAX='https://sondax.fr/donnees/sondages-presidentielle-2027.csv'
WIKI="https://fr.wikipedia.org/w/api.php?action=parse&prop=text%7Crevid&redirects=1&format=json&formatversion=2&page="+quote("Liste de sondages sur l'élection présidentielle française de 2027")
GIORNI_ATTESA=7
NOMI={'le-pen':'le pen','dupont-aignan':'aignan','rn-generico':'bardella','le-maire':'le maire'}
N=r'(\d{1,2}[ ]\d{3}|\d{3,5})'
MESI=dict(janvier=1,fevrier=2,mars=3,avril=4,mai=5,juin=6,juillet=7,aout=8,septembre=9,octobre=10,novembre=11,decembre=12)
def na(s):
    s=s.lower().replace('’',"'").replace(' ',' ').replace(' ',' ')
    return ''.join(c for c in unicodedata.normalize('NFD',s) if unicodedata.category(c)!='Mn')
intero=lambda s:int(s.replace(' ',''))
nums=lambda s:[float(x.replace(',','.')) for x in re.findall(r'(?<![\d,.])\d{1,2}(?:[,.]\d)?(?!\d)',s)]

# ---------- rete ----------
def curl(url,dest):
    if not url.startswith('https://'):return False                             # gli indirizzi arrivano da dati esterni: solo https, mai letti come opzioni o file locali
    dest.parent.mkdir(exist_ok=True,parents=True)
    r=subprocess.run(['curl','-sSL','-m','60','--proto','=https','--proto-redir','=https','-o',str(dest),'-w','%{http_code}','--url',url],capture_output=True,text=True,encoding='utf-8',errors='replace')
    time.sleep(.3);return r.stdout.strip()=='200'
def poppler():
    """pdftotext di Poppler: Git per Windows ne contiene un altro (Xpdf), che dispone il testo in modo diverso"""
    if not hasattr(poppler,'exe'):
        for d in os.environ.get('PATH','').split(os.pathsep):
            e=Path(d.strip('"') or '.')/('pdftotext.exe' if os.name=='nt' else 'pdftotext')
            if d and e.is_file() and b'poppler' in subprocess.run([str(e),'-v'],capture_output=True).stderr.lower():poppler.exe=str(e);break
        else:raise SystemExit('pdftotext di Poppler non trovato: dati lasciati invariati')
    return poppler.exe
def testo(url):
    """(righe, pdf) di un documento PDF; [] se non si scarica o non e' un PDF"""
    f=K/(hashlib.sha1(url.encode()).hexdigest()[:16]+'.pdf');t=f.with_suffix('.txt')
    if not t.exists():
        if not(f.exists() or curl(url,f)) or f.read_bytes()[:4]!=b'%PDF':
            f.unlink(missing_ok=True);return [],None
        subprocess.run([poppler(),'-layout','-enc','UTF-8',str(f),str(t)],stderr=subprocess.DEVNULL)
    return [na(l) for l in t.read_text(encoding='utf-8',errors='replace').replace('\f','\n').split('\n')],f
def indice(anni):
    out={}
    for u in [COM+'/notices/']+[f'{COM}/notices/year/{a}' for a in anni]:
        f=K/'indice.html'
        if not curl(u,f):continue
        for a,b in re.findall(r'<a[^>]+href="([^"]*fichiers/add/\d+)"[^>]*>(.*?)</a>',f.read_text(encoding='utf-8',errors='replace'),re.S):
            t=na(html.unescape(re.sub(r'\s+',' ',re.sub('<[^>]+>','',b))).strip())
            m=re.search(r'(\d{1,2})(?:er)? ('+'|'.join(MESI)+r')\s*$',t);n=re.match(r'(\d+)',t)
            if ' mun ' not in f' {t} ' and m:out[COM+'/medias/fichiers/add/'+a.split('/')[-1]]=(t,int(m[1]),MESI[m[2]])
    return out
def rapporto(url):
    """PDF collegati alla pagina dell'istituto (es. Odoxa)"""
    if url.lower().endswith('.pdf'):return [url]
    f=K/(hashlib.sha1(url.encode()).hexdigest()[:16]+'.html')
    if not f.exists() and not curl(url,f):return []
    return list(dict.fromkeys(re.findall(r'https?://[^"\'\s<>?]+?\.pdf',html.unescape(f.read_text(encoding='utf-8',errors='replace')))))[:4]

# ---------- lettura dei punteggi ----------
def valore(L,i,nome,cl):
    c=L[i].split(nome,1)[1]
    if not nums(c) and not re.search(r' [-–<]',c):
        c=' '+' '.join(x for x in L[max(0,i-2):i]+L[i+1:i+4] if re.fullmatch(r'\s*<?[\d.,]+ ?%?\s*',x))
    return c
def combacia(c,s,tol):
    v=nums(c)
    return s in v or (s in(0,.5,1) and re.search(r' [-–](?: |$)|<',c) is not None and (s==0 or '<' in c)) or (tol and any(abs(x-s)<=tol for x in v))
def finestra(L,cand,tol=0,ampiezza=30):
    hit=C.defaultdict(set)
    for i,l in enumerate(L):
        for j,(n,s) in enumerate(cand):
            if n in l and combacia(valore(L,i,n,None),s,tol):hit[i].add(j)
    best=None;ii=sorted(hit)
    for a in ii:
        need=set(range(len(cand)))
        for b in ii:
            if b<a:continue
            if b-a>ampiezza:break
            need-=hit[b]
            if not need:
                if best is None or b-a<best[1]-best[0]:best=(a,b)
                break
    return best
def parziale(L,cand,tol=0,ampiezza=30):
    """quanti punteggi coincidono al massimo in una stessa tabella, e quali no"""
    best=(set(),set());visti=set();giusti=set();ult=0
    for i,l in enumerate(L+['']):
        for j,(n,s) in enumerate(cand):
            if n in l and nums(valore(L,i,n,None)):
                if j in visti or i-ult>8:           # nome ripetuto o salto: comincia un'altra tabella
                    best=max(best,(giusti,visti),key=lambda x:len(x[0]));visti=set();giusti=set()
                visti.add(j);ult=i
                if combacia(valore(L,i,n,None),s,tol):giusti.add(j)
    best=max(best,(giusti,visti),key=lambda x:len(x[0]))
    return len(best[0]),[cand[j][0] for j in range(len(cand)) if j not in best[0]]
def lettura_posizioni(pdf,cand):
    """secondo metodo: nomi in testata e valori incolonnati sotto"""
    import pdfplumber
    with pdfplumber.open(pdf) as p:
        for pg in p.pages:
            W=[dict(w,t=na(w['text'])) for w in pg.extract_words()]
            V=[(w,float(w['t'].strip('%*').replace(',','.'))) for w in W if re.fullmatch(r'<?\d{1,2}(?:[.,]\d)?%?\*?',w['t']) and '<' not in w['t']]
            righe=C.defaultdict(list)
            for w,v in V:righe[round(w['top']/4)].append((w,v))
            for g in righe.values():
                if len(g)<len(cand):continue
                ok=0
                for n,s in cand:
                    k=n.split()[-1]
                    ok+=any(v==s and any(k in x['t'] and 0<w['top']-x['top']<140 and abs((x['x0']+x['x1'])/2-(w['x0']+w['x1'])/2)<32 for x in W) for w,v in g)
                if ok==len(cand):return pg.page_number
    return None

# ---------- base reale ----------
RX={'Ifop':[(r"certaines? +d'aller +voter +interrogees?, +"+N+" +personnes",1),(r"dont +"+N+r" +personnes? +certains? +d'aller",-1),(r"\("+N+r" +inscrits +certains +d'aller +voter +ayant +exprime",1)],
'Ipsos':[(r"exprimes, +soit +"+N+" +personnes",0)],'Elabe':[(r"effectifs +utiles +\(exprimes\) *"+N,0)],'OpinionWay':[(r"expriment +un +vote ?: ?"+N+" +personnes",0)],
'YouGov':[(r"\bbase(?: ponderee)? +\d{3,4} +"+N,-1),(r"\bbase ponderee +"+N,-1)],'Verian':[(r"intention +de +vote +\(n= ?"+N+r"\)",0)]}
NM=['attal','philippe','lisnard','retailleau','hollande','faure','glucksmann','melenchon','le pen','bardella','villepin','ruffin','riner','zemmour','knafo','darmanin']
def base(L,inst,win,ids,tour,ordine):
    T=' '.join(L);piatto=re.sub(' +',' ',T)
    if inst=='Cluster17' and 'effectif utile est de' in piatto:
        t=piatto[piatto.index('effectif utile est de'):][:900]
        m=[(int(s),intero(a)) for a,s,x in re.findall(N+r" personnes pour le scenario (\d)( du premier tour| du second tour)?",t) if ('2' if 'second' in x else '1')==tour]
        m=[a for _,a in sorted(m)];return m[ordine] if ordine is not None and ordine<len(m) else None
    if inst=='Harris':
        d={};cur=None
        for i,l in enumerate(L):
            nx=L[i+1] if i+1<len(L) else ''
            if re.match(r'\s*hypothese ',l) and l.count('hypothese')==1 and 'candidats' not in l:
                cur=frozenset(n.replace(' ','-') for n in NM if n in l+' '+(nx if len(nx)<90 and 'base' not in nx else ''))
            m=re.search("soit "+N+" personnes",re.sub(' +',' ',l+' '+nx))
            if m and cur:d[cur]=min(d.get(cur,10**6),intero(m[1]))
        c=sorted([(x,v) for x,v in d.items() if x and (x==ids if tour=='2' else x<=ids and not(len(x)==2 and 'le-pen' in x))],key=lambda z:-len(z[0]))
        return c[0][1] if c and (len(c)==1 or len(c[0][0])>len(c[1][0])) else None
    if inst=='Odoxa':
        for seg in re.findall(r"soit ?:(.*?)(?=dates de|article 3|$)",piatto)[:1]:
            p=re.split(r'au 1 ?er tour',seg,maxsplit=1);z=p[0] if tour=='1' else (p[1] if len(p)>1 else '')
            h=[(intero(a),{n.replace(' ','-') for n in NM if n in b}) for a,b in re.findall(N+r" \(hypothese ([^)]*)\)",z)]
            h=[(a,x) for a,x in h if x<=ids]
            if h:return max(h,key=lambda q:len(q[1]))[0]
            alt=re.findall(N+r" individus au "+('1 ?er' if tour=='1' else '2 ?nd')+r" tour pour l'hypothese (?:\d \()?([^.)]*)",seg)
            h=[(intero(a),{n.replace(' ','-') for n in NM if n in b}) for a,b in alt];h=[(a,x) for a,x in h if x and x<=ids]
            if h:return max(h,key=lambda q:len(q[1]))[0]
            m=re.search(N+' individus',seg if tour=='1' else z)
            if m and 'hypothese' not in seg:return intero(m[1])
        return None
    off=[0]
    for l in L:off.append(off[-1]+len(l)+1)
    if win is None:
        for rx,_ in RX.get(inst,[]):
            m=re.search(rx,T)
            if m:return intero(m[1])
        return None
    a,b=win;q=[]
    for rx,d in RX.get(inst,[]):
        for m in re.finditer(rx,T):
            p=m.start();lato=-1 if p<off[a] else 1 if p>off[b+1] else 0
            if d and lato and lato!=d:continue
            x=off[a]-p if lato<0 else p-off[b+1] if lato>0 else 0
            if x<3500:q.append((x,intero(re.sub(' +',' ',m[1]))))
    if q:return min(q)[1]
    if inst=='OpinionWay':
        m=re.search(r'9\+10 ?: ?'+N,T);l=next((l for l in L[b:b+14] if 'expriment pas d' in l),None)
        if m and l and re.findall(r'(\d+) ?%',l):return -round(intero(m[1])*(1-int(re.findall(r'(\d+) ?%',l)[-1])/100)*1.04)
    return None

# ---------- verifica di un sondaggio ----------
def verifica(sid,conf,ind,oggi,log):
    r0=next(iter(conf.values()))[0];inst=r0['institut'];fine=dt.date.fromisoformat(r0['terrain_fin']);tol=.51 if inst=='Cluster17' else 0
    urls=[];u=r0['url_source'].replace('http://','https://')
    if 'commission-des-sondages.fr' in u:urls.append(u.replace('.fr/notices/','.fr/'))
    chiave={'Cluster17':'cluster','Harris':'harris'}.get(inst,na(inst));altri=[]
    for a,(t,g,m) in ind.items():
        anno=fine.year+(m<fine.month-6)
        try:x=(dt.date(anno,m,g)-fine).days
        except ValueError:continue
        if chiave in t and 0<=x<=35:altri.append((' iv ' not in t,x,a))
    urls+= [a for *_,a in sorted(altri)][:9]
    res={};docs=[];tutti=set(conf)
    def prova(url,tipo):
        L,f=testo(url)
        if not L:return
        campo=re.sub(' +',' ',' '.join(L[:400]))
        gg=str(fine.day);mm=[k for k,v in MESI.items() if v==fine.month][0]
        if tipo=='scheda' and not(re.search(rf'\b{gg}(?:er)?\b',campo) and re.search(rf'\b{mm}\b',campo)):return   # altra rilevazione
        docs.append(url);trov=[]
        for k in sorted(tutti-set(res)):
            cand=[(NOMI.get(r['candidat_id'],r['candidat_id']),float(r['score'])) for r in conf[k]]
            w=finestra(L,cand,tol,12 if len(cand)==2 else 30)
            if w:trov.append((w,k));res[k]=dict(esito='verificato',doc=url,win=w)
            elif len(cand)>=5:
                for j,(n,s) in enumerate(cand):
                    w=finestra(L,cand[:j]+cand[j+1:],tol)
                    if not w or any(n in l for l in L[w[0]:w[1]+1]):continue
                    nuovi=[x for x in NM if x not in [c for c,_ in cand] and any(x in L[i] and combacia(valore(L,i,x,None),s,tol) for i in range(w[0],w[1]+1))]
                    if len(nuovi)==1:
                        trov.append((w,k));res[k]=dict(esito='verificato',doc=url,win=w,scambio=(conf[k][j]['candidat_id'],nuovi[0].replace(' ','-')));break
        for t in '12':
            for o,(w,k) in enumerate(sorted(x for x in trov if x[1][0]==t)):
                ids={r['candidat_id'] for r in conf[k]};res[k]['base']=base(L,inst,w,ids,t,o)
                for r in conf[k]:                                   # "<1" pubblicato, 1 nei dati
                    if float(r['score'])==1:
                        n=NOMI.get(r['candidat_id'],r['candidat_id'])
                        for i in range(w[0],w[1]+1):
                            if n in L[i] and valore(L,i,n,None).strip().startswith('<'):res[k].setdefault('minori',[]).append(r['candidat_id'])
                zona=' '.join(L[max(0,w[0]-2):w[1]+3])
                if re.search(r'le pen ou +jordan +bardella|le pen ou .{0,40}bardella',re.sub(' +',' ',zona)):res[k]['rn']=1
        if tutti-set(res) and f:
            for k in sorted(tutti-set(res)):
                cand=[(NOMI.get(r['candidat_id'],r['candidat_id']),float(r['score'])) for r in conf[k]]
                if len(cand)<5:continue
                p=lettura_posizioni(f,cand)
                if p:res[k]=dict(esito='verificato',doc=url,metodo='posizioni',base=base(L,inst,None,set(),k[0],None))
    for x in urls:
        if not tutti-set(res):break
        prova(x,'scheda')
    schede=list(docs)
    if tutti-set(res) and u and 'commission-des-sondages.fr' not in u:
        for x in rapporto(u):prova(x,'rapporto')
        for k,v in res.items():
            if v['doc'] not in schede and not v.get('base'):
                for s in schede:
                    b=base(testo(s)[0],inst,None,{r['candidat_id'] for r in conf[k]},k[0],None)
                    if b:v['base']=b;break
    for k in tutti-set(res):
        pari=[x for x in res if x[0]==k[0] and res[x]['esito']=='verificato']
        cand=[(NOMI.get(r['candidat_id'],r['candidat_id']),float(r['score'])) for r in conf[k]]
        q=max([parziale(testo(x)[0],cand,tol) for x in docs] or [(0,[])],key=lambda z:z[0])
        if len(cand)>=5 and q[0]>=.7*len(cand):res[k]=dict(esito='da controllare',motivo=f'nessuna tabella dei documenti riporta {len(cand)} punteggi su {len(cand)} (al massimo {q[0]})')
        elif len(pari)>=2 and len(cand)>=5:res[k]=dict(esito='esclusa',motivo='ipotesi assente dai documenti ufficiali')
        elif (oggi-fine).days<=GIORNI_ATTESA:res[k]=dict(esito='in attesa',motivo='scheda non ancora pubblicata')
        else:res[k]=dict(esito='da controllare',motivo='punteggi non trovati nei documenti' if docs else 'nessun documento ufficiale trovato')
        res[k]['docs']=docs+([u] if u and u not in docs else [])
        if not res[k].get('base'):
            for s in schede:
                b=base(testo(s)[0],inst,None,{r['candidat_id'] for r in conf[k]},k[0],None)
                if b:res[k]['base']=b;break
    return res

# ---------- controllo incrociato con Wikipedia ----------
# Segnala soltanto (tranne i ballottaggi mancanti, piu' sotto): Sondax deriva da Wikipedia, quindi l'accordo non e' una prova e la differenza non cambia lo stato.
class Tabelle(HTMLParser):
    """tabelle della pagina, ognuna con i titoli delle sezioni che la contengono; le note a pie' di pagina si saltano"""
    def __init__(s):super().__init__();s.titoli={};s.tab=[];s.cella=s.titolo=None;s.nota=0
    def handle_starttag(s,t,a):
        a=dict(a)
        if re.fullmatch('h[2-6]',t):s.titolo=[int(t[1]),'']
        elif t=='table':s.tab.append((list(s.titoli.values()),[]))
        elif t=='tr' and s.tab:s.tab[-1][1].append([])
        elif t in('td','th') and s.tab and s.tab[-1][1]:
            s.cella=dict(th=t=='th',x='',rs=int(a.get('rowspan') or 1),cs=int(a.get('colspan') or 1),url='');s.tab[-1][1][-1].append(s.cella)
        elif t=='sup':s.nota+=1
        elif t=='br' and s.cella:s.cella['x']+='|'
        elif t=='a' and s.cella and a.get('href','').startswith('http'):s.cella['url']=s.cella['url'] or a['href']
    def handle_endtag(s,t):
        if t=='sup':s.nota-=1
        elif s.titolo and re.fullmatch('h[2-6]',t):
            n,x=s.titolo;s.titoli={k:v for k,v in s.titoli.items() if k<n};s.titoli[n]=x;s.titolo=None
        elif t in('td','th'):s.cella=None
    def handle_data(s,d):
        if s.titolo:s.titolo[1]+=d
        elif s.cella and not s.nota:s.cella['x']+=d
def griglia(righe):
    """righe con rowspan e colspan sciolti: la stessa cella occupa tutte le sue posizioni"""
    G=[];sosp={}
    for r in righe:
        g=[];c=iter(r);j=0
        while True:
            if j in sosp:
                x,n=sosp.pop(j);g.append(x);j+=1
                if n>1:sosp[j-1]=(x,n-1)
                continue
            x=next(c,None)
            if x is None:
                if not any(k>j for k in sosp):break
                g.append(None);j+=1;continue
            for _ in range(x['cs']):
                g.append(x)
                if x['rs']>1:sosp[j]=(x,x['rs']-1)
                j+=1
        G.append(g)
    return G
def ident(nome):
    """nome in Wikipedia -> candidat_id"""
    n=re.sub(r'\([^)]*\)','',na(nome)).strip()
    if 'bardella' in n and 'le pen' in n:return 'rn-generico'
    return re.sub(r"[^a-z]+",'-',n).strip('-')
def date_wiki(x,anno):
    """'26 novembre - 3 decembre 2026' -> (inizio, fine)"""
    m=re.fullmatch(r'(\d{1,2})(?:er)?(?: ([a-z]+))?(?: (\d{4}))?(?: ?[-–—] ?(\d{1,2})(?:er)? ([a-z]+)(?: (\d{4}))?| ([a-z]+)(?: (\d{4}))?)?',re.sub(r'\s+',' ',na(x)).strip())
    if not m:return None
    g1,m1,a1,g2,m2,a2,*_=m.groups()
    if not g2:g2,m2,a2=g1,m1,a1
    a2=int(a2 or anno or 0);m1=m1 or m2
    if not a2 or m1 not in MESI or m2 not in MESI:return None
    try:return dt.date(int(a1 or a2-(MESI[m1]>MESI[m2])),MESI[m1],int(g1)),dt.date(a2,MESI[m2],int(g2))
    except ValueError:return None
def wikipedia(istituti):
    """ipotesi pubblicate su Wikipedia; None se la pagina non si scarica o non si riconosce"""
    f=K/'wikipedia.json'
    if not curl(WIKI,f):return None
    try:d=json.loads(f.read_text(encoding='utf-8'))['parse']
    except(ValueError,KeyError):return None
    p=Tabelle();p.feed(d['text']);out=[];visti=set();chiavi={re.sub(r'\W','',na(i)):i for i in istituti}
    for titoli,righe in p.tab:
        tour='1' if 'premier tour' in titoli[0] else '2' if 'second tour' in titoli[0] else None
        if not tour:continue
        anno=next((m[1] for x in titoli for m in [re.search(r'Année (\d{4})',x)] if m),None);testa={}
        for g in griglia(righe):
            if all(c is None or c['th'] for c in g):
                for j,c in enumerate(g):
                    n=[x for x in c['x'].split('|') if x.strip() and not x.strip().startswith('(')] if c else []
                    if n:testa[j]=' '.join(n)
                continue
            if len(g)<5 or g[0] is g[1] or not(g[0] and g[1]) or g[0]['th']:continue   # avvenimenti e colori dei partiti
            q=date_wiki(g[1]['x'],anno);i=re.sub(r'\W','',na(g[0]['x'].split('|')[0]))
            if not q:
                if i:print('Wikipedia: data non letta:',g[0]['x'],g[1]['x'])
                continue
            vicino=difflib.get_close_matches(i,chiavi,1,.85);P={};prec=None   # refusi come "OpinonWay"
            for j,c in enumerate(g[3:],3):
                if c is None or c is prec:continue
                prec=c;x=na(c['x']).replace('|',' ')
                for v,n in re.findall(r'(<? ?\d+(?:[.,]\d+)?) ?%?([^\d<]*)',x):
                    P[ident(n) or ident(testa.get(j,''))]=.5 if '<' in v else float(v.replace(',','.'))
            fir=(i,q,tour,tuple(sorted(P.items())))
            if not P or fir in visti:continue
            visti.add(fir);n=re.sub(r'\D','',g[2]['x'])
            out.append(dict(istituto=chiavi[vicino[0]] if vicino else g[0]['x'].split('|')[0].strip(),dal=q[0],al=q[1],campione=int(n or 0),tour=tour,punti=P,url=g[0]['url'],rev=d['revid']))
    return out if len(out)>=300 else None
def confronta(righe,W):
    """(differenze, ipotesi abbinate, ipotesi totali) tra i dati finali e Wikipedia"""
    H=C.OrderedDict()
    for r in righe:H.setdefault((r['sondage_id'],r['_k']),[]).append(r)
    P={k:{r['candidat_id']:float(r['score']) for r in g} for k,g in H.items()};inizio=min(dt.date.fromisoformat(g[0]['terrain_fin']) for g in H.values());prove=[]
    W=[w for w in W if w['al']>=inizio]                                   # Sondax parte da febbraio 2026
    for k,g in H.items():
        r=g[0];a,b=dt.date.fromisoformat(r['terrain_debut']),dt.date.fromisoformat(r['terrain_fin'])
        for j,w in enumerate(W):
            gg=abs((w['al']-b).days)+abs((w['dal']-a).days)
            if w['istituto']!=r['institut'] or w['tour']!=k[1][0] or abs((w['al']-b).days)>3:continue
            x,y=P[k],w['punti'];com=set(x)&set(y)
            if len(com)<(2 if k[1][0]=='2' else .6*max(len(x),len(y))):continue
            prove.append((sum(abs(x.get(c,-3)-y.get(c,-3)) for c in set(x)|set(y))+2*gg+(w['campione']!=int(r['echantillon'])),k,j))
    coppie={};presi=set()                                                 # prima gli abbinamenti piu' vicini
    for _,k,j in sorted(prove,key=lambda z:z[0]):
        if k not in coppie and j not in presi:coppie[k]=j;presi.add(j)
    out=[];gen=C.OrderedDict()
    def nota(sid,ip,stato,tipo,cand,noi,loro,esito,w):out.append(dict(sondage_id=sid,ipotesi=ip,stato=stato,tipo=tipo,candidato=cand,nostro=noi,wikipedia=loro,esito=esito,fonte_wikipedia=w['url'] if w else '',revisione=W[0]['rev']))
    for k,g in H.items():
        r=g[0];ip='|'.join(k[1]);w=W[coppie[k]] if k in coppie else None
        if not w:nota(k[0],ip,r['stato'],'ipotesi assente da Wikipedia','',' '.join(f'{c}={v:g}' for c,v in P[k].items()),'',{'verificato':'vale il documento','esclusa':"gia' esclusa"}.get(r['stato'],'da controllare'),None);continue
        x,y=P[k],w['punti']
        # vale il documento solo se lo ha letto lo script: non vede i candidati che ci mancano ne' gli errori nelle righe approvate a mano
        doc=r['stato']=='verificato' and 'correzione:' not in r['nota'];scambi={x[c] for c in x if c not in y}
        for c in list(x)+[c for c in y if c not in x]:
            if x.get(c)!=y.get(c):nota(k[0],ip,r['stato'],'punteggio' if c in x and c in y else 'candidato',c,f'{x[c]:g}' if c in x else 'assente',f'{y[c]:g}' if c in y else 'assente','vale il documento' if doc and(c in x or y[c] in scambi) else 'da controllare',w)
        for tipo,noi,loro in(('date',r['terrain_debut']+' / '+r['terrain_fin'],f"{w['dal']} / {w['al']}"),('campione',r['echantillon'],str(w['campione']))):
            if noi!=loro:gen.setdefault((k[0],tipo,noi,loro),[]).append((ip,r['stato'],w))
    for (sid,tipo,noi,loro),v in gen.items():nota(sid,' '.join(i for i,*_ in v),v[0][1],tipo,'',noi,loro,'da controllare',v[0][2])   # la verifica riguarda i punteggi, non date e campione
    for j,w in enumerate(W):
        if j not in presi:nota(f"{na(w['istituto'])}-{w['al']}",w['tour'],'','ipotesi assente dai nostri dati','',f"rilevazione {w['dal']} / {w['al']}, campione {w['campione']}",' '.join(f'{c}={v:g}' for c,v in w['punti'].items()),'da controllare',w)
    return out,len(coppie),len(H)

# ---------- ballottaggi che Sondax non ha ----------
# Wikipedia li segnala, la scheda decide: entrano "in attesa" e seguono la stessa verifica di tutti gli altri.
RN={'le-pen','bardella','rn-generico'}
def stessa_sfida(a,b):return a==b or('rn-generico' in a|b and a-RN==b-RN and bool(a&RN) and bool(b&RN))
def numero(coppia):
    """numero dell'ipotesi: dipende solo dai due nomi, cosi' non cambia di giorno in giorno e non urta quelli di Sondax (da 1 in su)"""
    return str(100+int(hashlib.sha1(' '.join(sorted(coppia)).encode()).hexdigest(),16)%900)
def ballottaggi_mancanti(P,W,prima,S,cor,log):
    """ballottaggi di Wikipedia, dentro sondaggi che Sondax ha gia', che Sondax non riporta: {sondaggio: [ipotesi]}.
    prima: quelli del giro precedente. Restano se Wikipedia non risponde (W None) o se sono gia' verificati; spariscono quando Sondax li inserisce"""
    T={sid:next(iter(c.values()))[0] for sid,c in P.items()};noti={r['candidat_id'] for c in P.values() for g in c.values() for r in g}|RN;sfide={}
    for sid,conf in P.items():
        sfide[sid]=[]
        for k,g in conf.items():
            if k[0]!='2':continue
            x={r['candidat_id'] for r in g};sfide[sid].append(x)
            nomi={c['candidato']:c['valore'] for c in cor.get((sid,'|'.join(k)),[]) if c['azione']=='nome'}
            if nomi:sfide[sid].append({nomi.get(c,c) for c in x})
    libera=lambda sid,x:not any(stessa_sfida(x,y) for y in sfide[sid]);nuovi={}
    for w in W or []:
        x=set(w['punti'])
        if w['tour']!='2' or len(x)!=2 or x-noti:continue
        q=[]
        for sid,r in T.items():
            if r['institut']!=w['istituto']:continue
            a,b=(abs((w[c]-dt.date.fromisoformat(r[d])).days) for c,d in(('dal','terrain_debut'),('al','terrain_fin')));camp=w['campione']==int(r['echantillon'] or 0)
            if(b==0 and(a==0 or camp)) or(camp and a+b<=3):q.append((a+b,not camp,sid))   # lo stesso sondaggio, non uno vicino
        if q and libera(min(q)[2],x):nuovi.setdefault((min(q)[2],numero(x)),[]).append(dict(numero=numero(x),punti=w['punti'],url=w['url'],rev=w['rev']))
    out={}
    for (sid,n),v in nuovi.items():
        if any(x['punti']!=v[0]['punti'] for x in v):log.append((sid,'2|'+n,'ballottaggio con punteggi diversi su Wikipedia: non ripreso'));continue
        out.setdefault(sid,{})[n]=v[0]
    for sid,v in prima.items():
        for x in v:
            if sid not in P or not libera(sid,set(x['punti'])):continue
            k='2|'+x['numero'];sicuro=S.get(sid,{}).get('res',{}).get(k,{}).get('esito')=='verificato'
            if W is None or sicuro or(cor.get((sid,k)) and x['numero'] not in out.get(sid,{})):out.setdefault(sid,{})[x['numero']]=x
    return {sid:[v[n] for n in sorted(v)] for sid,v in sorted(out.items())}
def aggiungi(P,B):
    """le ipotesi riprese da Wikipedia, con la stessa forma delle righe di Sondax"""
    N={r['candidat_id']:(r['candidat'],r['parti']) for c in P.values() for g in c.values() for r in g};N['rn-generico']=('Candidato RN (Le Pen o Bardella)','RN')
    for sid,v in B.items():
        r0=next(iter(P[sid].values()))[0]
        for x in v:
            P[sid]['2',x['numero']]=[dict(r0,tour='2',configuration=x['numero'],configuration_principale='0',echantillon_configuration='',candidat_id=c,candidat=N[c][0],parti=N[c][1],score=f'{s:g}',source='wikipedia',wikipedia_revid=str(x['rev']),url_source=x['url'] or r0['url_source']) for c,s in x['punti'].items()]

def carica_correzioni():
    f=D/'correzioni.csv';out=C.defaultdict(list)
    if f.exists():
        for r in csv.DictReader(f.open(encoding='utf-8')):out[(r['sondage_id'],r['tour']+'|'+r['configuration'])].append(r)
    return out

def main():
    a=argparse.ArgumentParser();a.add_argument('--csv');a.add_argument('--oggi');a.add_argument('--da-zero',action='store_true');a=a.parse_args()
    oggi=dt.date.fromisoformat(a.oggi) if a.oggi else dt.date.today();K.mkdir(exist_ok=True)
    f=Path(a.csv) if a.csv else K/'sondax.csv'
    if not a.csv and not curl(SONDAX,f):raise SystemExit('Sondax non raggiungibile: dati lasciati invariati')
    R=list(csv.DictReader(f.open(encoding='utf-8')))
    if len(R)<3000 or 'score' not in R[0]:raise SystemExit('File Sondax anomalo: dati lasciati invariati')
    P=C.OrderedDict()
    for r in R:P.setdefault(r['sondage_id'],C.OrderedDict()).setdefault((r['tour'],r['configuration']),[]).append(r)
    sf=D/'stato.json';S={} if a.da_zero or not sf.exists() else json.loads(sf.read_text(encoding='utf-8'))
    cor=carica_correzioni();log=[];bf=D/'ballottaggi_aggiunti.json';prima=json.loads(bf.read_text(encoding='utf-8')) if bf.exists() else {}
    W=wikipedia({r['institut'] for r in R});B=ballottaggi_mancanti(P,W,prima,json.loads(sf.read_text(encoding='utf-8')) if sf.exists() else {},cor,log);aggiungi(P,B)
    ripresi={(sid,'2',x['numero']) for sid,v in B.items() for x in v}
    ind=indice(sorted({r['terrain_fin'][:4] for r in R}));vf=D/'correzioni_valori.json';VAL=json.loads(vf.read_text(encoding='utf-8')) if vf.exists() else {};righe=[];casi=[]
    for sid,conf in P.items():
        visti={};attivi=C.OrderedDict()
        for k,g in conf.items():
            sig=(k[0],tuple(sorted((r['candidat_id'],r['score']) for r in g)))
            if sig in visti:log.append((sid,'|'.join(k),'rimossa: duplicato'));continue
            visti[sig]=k;attivi[k]=g
        h=hashlib.sha1(json.dumps([[k,[(r['candidat_id'],r['score']) for r in g]] for k,g in attivi.items()]).encode()).hexdigest()
        old=S.get(sid)
        if old and old['hash']==h and all(v['esito'] in('verificato','esclusa') for v in old['res'].values()):res={tuple(k.split('|')):v for k,v in old['res'].items()}
        else:res=verifica(sid,attivi,ind,oggi,log)
        S[sid]=dict(hash=h,res={'|'.join(k):v for k,v in res.items()})
        for k,g in attivi.items():
            v=res[k];ck=(sid,'|'.join(k));g=[dict(r) for r in g];note=[];es=v['esito'];fonte='documento'
            if (sid,*k) in ripresi:note.append('ripreso da Wikipedia: Sondax non lo riporta');v=dict(v,motivo=(v.get('motivo','')+' (ripreso da Wikipedia: Sondax non lo riporta)').strip())
            if v.get('scambio'):
                x,y=v['scambio']
                for r in g:
                    if r['candidat_id']==x:r['candidat_id']=y;r['candidat']=y.replace('-',' ').title();r['parti']='';note.append(f'{y}, era {x}')
            for r in g:
                if r['candidat_id'] in v.get('minori',[]):r['score']='0.5';note.append(r['candidat']+' <1')
                if v.get('rn') and r['candidat_id'] in('le-pen','bardella'):r['candidat_id']='rn-generico';r['candidat']='Candidato RN (Le Pen o Bardella)';note.append('candidato RN generico')
            # una correzione vale per i punteggi che Daniele ha visto: se la fonte li cambia dopo, il caso si riapre
            # (riapprovato, valgono solo le correzioni nuove: 'da' dice quante di quelle vecchie saltare)
            tc=cor.get(ck,[]);ora=' '.join(sorted(f"{r['candidat_id']}={float(r['score']):g}" for r in attivi[k]));vec=VAL.get(' '.join(ck)) or {};da=vec.get('da',0);cambiati=bool(vec) and vec['punteggi']!=ora
            riaperto=bool(tc) and cambiati and len(tc)<=vec['correzioni']
            if cambiati and len(tc)>vec['correzioni']:da=vec['correzioni']
            # la fonte ha cambiato i punteggi e ora coincidono con la scheda: decide la scheda, la correzione non serve piu'
            superata=riaperto and v['esito']=='verificato' and all(c['azione']!='escludi' for c in tc)
            if tc and not riaperto:VAL[' '.join(ck)]=dict(correzioni=len(tc),punteggi=ora,**({'da':da} if da else {}))
            if superata:riaperto=False;tc=[];note.append("correzione non piu' usata: i punteggi nuovi della fonte coincidono con la scheda")
            cc=tc[da:]
            if riaperto:es='da controllare';v=dict(v,motivo=f"punteggi cambiati nella fonte dopo la correzione a mano, prima erano: {vec['punteggi']}");cc=[]
            for c in cc:
                if c['azione']=='ok':es='verificato'
                elif c['azione']=='escludi':es='esclusa';v['motivo']=c['nota']
                elif c['azione']=='valore':
                    for r in g:
                        if r['candidat_id']==c['candidato']:r['score']=c['valore']
                    es='verificato'
                elif c['azione']=='nome':
                    for r in g:
                        if r['candidat_id']==c['candidato']:r['candidat_id']=c['valore'];r['candidat']=c['valore'].replace('-',' ').title();r['parti']=''
                    es='verificato'
                fonte='correzione manuale';note.append('correzione: '+c['azione']+' '+c['nota'])
            somma=sum(float(r['score']) for r in g)
            if not riaperto and es=='verificato' and not 97<=somma<=103:es='da controllare';v['motivo']=f'somma {somma:g}'
            if note:log.append((sid,'|'.join(k),'; '.join(note)))
            if es=='esclusa':log.append((sid,'|'.join(k),'esclusa: '+v.get('motivo','')))
            if es=='da controllare':casi.append(dict(id=sid,ipotesi='|'.join(k),istituto=g[0]['institut'],dal=g[0]['terrain_debut'],al=g[0]['terrain_fin'],campione=g[0]['echantillon'],motivo=v.get('motivo',''),punteggi={r['candidat_id']:float(r['score']) for r in g},documenti=v.get('docs',[])))
            for r in g:righe.append(dict(r,_k=k,_b=v.get('base'),stato=es,doc=v.get('doc',''),nota='; '.join(note)))
    if W is None:print('Wikipedia non raggiungibile o cambiata: confronto lasciato invariato')
    else:
        diff,ab,tot=confronta(righe,W);print(f'Wikipedia: {ab} ipotesi abbinate su {tot} | differenze',dict(C.Counter(x['tipo'] for x in diff)))
        with (D/'wikipedia.csv').open('w',newline='',encoding='utf-8') as fo:
            w=csv.DictWriter(fo,['sondage_id','ipotesi','stato','tipo','candidato','nostro','wikipedia','esito','fonte_wikipedia','revisione']);w.writeheader();w.writerows(diff)
    # basi mancanti: rapporto mediano dell'istituto
    rap=C.defaultdict(list)
    for r in righe:
        if r['_b'] and r['_b']>0:rap[(r['institut'],r['tour'])].append(r['_b']/int(r['echantillon']))
    col=['sondage_id','institut','terrain_debut','terrain_fin','echantillon','tour','configuration','configuration_principale','base_reale','base_fonte','candidat_id','candidat','parti','score','stato','documento','nota']
    with (D/'sondaggi.csv').open('w',newline='',encoding='utf-8') as fo:
        w=csv.DictWriter(fo,col,extrasaction='ignore');w.writeheader()
        for r in righe:
            b=r['_b'];q=rap.get((r['institut'],r['tour'])) or [x for v in rap.values() for x in v] or [.62]
            r['base_reale'],r['base_fonte']=(b,'documento') if b and b>0 else (-b,'calcolata') if b else (round(int(r['echantillon'])*st.median(q)),'stimata')
            r['documento']=r['doc'] or r['url_source'];w.writerow(r)
    with (D/'registro.csv').open('w',newline='',encoding='utf-8') as fo:
        w=csv.writer(fo);w.writerow(['sondage_id','ipotesi','intervento']);w.writerows(log)
    vf.write_text(json.dumps(VAL,indent=1,ensure_ascii=False)+'\n',encoding='utf-8',newline='\n')
    bf.write_text(json.dumps(B,indent=1,ensure_ascii=False)+'\n',encoding='utf-8',newline='\n')
    sf.write_text(json.dumps(S,indent=0,ensure_ascii=False,sort_keys=True),encoding='utf-8',newline='\n');(D/'casi.json').write_text(json.dumps(casi,indent=1,ensure_ascii=False),encoding='utf-8',newline='\n')
    e=C.Counter((r['sondage_id'],r['_k'],r['stato']) for r in righe);print('sondaggi',len(P),'| ipotesi',dict(C.Counter(k[2] for k in e)),'| interventi',len(log),'| casi',len(casi),'| ballottaggi ripresi da Wikipedia',len(ripresi))
if __name__=='__main__':main()
