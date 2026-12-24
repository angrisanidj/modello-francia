#!/usr/bin/env python3
"""Immagini che i social mostrano accanto al link: immagini/anteprima.png (pagina principale), anteprima-candidati.png e anteprima-test.png (stesso schema dei candidati),
anteprima-risultati.png (undici piccole mappe: il primo al primo turno in ogni dipartimento, dal 1965; testi in TR).
Titolo, sottotitolo, volti e la descrizione scritta nella pagina cambiano con la fase del voto (TESTI): prima del voto, risultati in arrivo, ballottaggio, fine.
Gira ogni giorno dopo il controllo dei candidati e dopo l'aggiornamento dei sondaggi, e rifa' le immagini solo se e' cambiato qualcosa: la fase, chi e' in corsa,
i cinque in testa, una foto, un testo o il modello anteprime.html. L'impronta sta in immagini/anteprime.json. --rifai le rifa' comunque.
Se i caratteri non si scaricano o il browser non parte restano le immagini di prima. Serve Chrome o Edge, senza finestra e con un profilo vuoto."""
import csv,hashlib,html,json,re,shutil,struct,subprocess,sys,tempfile,time,urllib.request
from pathlib import Path
RAD=Path(__file__).resolve().parent.parent;IMG=RAD/'immagini';NOTA=IMG/'anteprime.json'
BROWSER=[shutil.which('google-chrome'),shutil.which('chromium'),r'C:\Program Files\Google\Chrome\Application\chrome.exe',r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
legge=lambda f:json.loads(f.read_text(encoding='utf-8'));testo=lambda f:f.read_text(encoding='utf-8').replace('\r\n','\n')
def cognome(n):return re.sub(r'^de ','',n.split(' ',1)[-1])
P27='Presidenziali francesi 2027: '
# fase: (titolo sull'immagine, sottotitolo, titolo della card e della scheda del browser, descrizione della card, descrizione per i motori di ricerca). Titoli come nella pagina (pagina.js)
TESTI={
 1:('Chi arriverà al ballottaggio in Francia?','Presidenziali 2027: le previsioni del modello, la media delle intenzioni di voto e tutti i sondaggi verificati.',P27+'sondaggi e probabilità',
    'Chi ha più probabilità di arrivare al ballottaggio? Le previsioni del modello, la media delle intenzioni di voto e tutti i sondaggi verificati.',
    'Chi arriverà al ballottaggio delle presidenziali francesi del 2027? Le probabilità dei candidati, la media delle intenzioni di voto e tutti i sondaggi verificati.'),
 2:('Chi arriverà al ballottaggio in Francia?','Presidenziali 2027: la previsione del primo turno, le probabilità dei candidati e tutti i sondaggi verificati.',P27+'la previsione del primo turno',
    'Chi arriverà al ballottaggio? La previsione del primo turno, le probabilità dei candidati e tutti i sondaggi verificati.',
    'Chi arriverà al ballottaggio delle presidenziali francesi del 2027? La previsione del primo turno, le probabilità dei candidati e tutti i sondaggi verificati.'),
 'attesa':('Primo turno: in attesa dei risultati','La previsione del ballottaggio sarà elaborata sulla base dei risultati del primo turno.',P27+'in attesa dei risultati',
    'La previsione del ballottaggio sarà elaborata sulla base dei risultati del primo turno. Nel frattempo restano disponibili la media e tutti i sondaggi.',None),
 3:('Chi sarà il prossimo presidente francese?','{a} o {b}: si vota il {giorno}. Le probabilità di vittoria, la previsione del modello e tutti i sondaggi sulla sfida.','Chi sarà il prossimo presidente francese? Sondaggi e probabilità',
    '{a} o {b}: il ballottaggio è previsto per il {giorno}. Le probabilità di vittoria, la previsione del modello e tutti i sondaggi sulla sfida.',None),
 'fine':('Le presidenziali francesi del 2027','Le elezioni si sono concluse. Restano la media delle intenzioni di voto e tutti i sondaggi della campagna elettorale.','Le presidenziali francesi del 2027',
    'Le elezioni si sono concluse. Restano disponibili la media delle intenzioni di voto e tutti i sondaggi della campagna elettorale.',None)}
MESI='gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre'.split()
def stato():
    """fase, testi, volti della pagina principale e di quella dei candidati; un volto e' [id, cognome, iniziali se manca la foto]"""
    J=legge(RAD/'dati/pubblico.json');C=legge(RAD/'dati/candidati.json');cal=legge(RAD/'dati/calendario.json');rif=J['riferimento']
    m=J.get('medie',{}).get(rif) or {c:v[-1] for c,v in J.get('andamento',{}).get(rif,{}).get('serie',{}).items() if v and v[-1] is not None}
    nomi={c['id']:c['nome'] for l in('candidati','non_dichiarati') for c in C[l]};corti=J.get('nomi',{})
    def volto(i):
        n=nomi.get(i) or corti.get(i,i);return [i,cognome(n),'' if (IMG/f'{i}.webp').exists() else ''.join(x[0] for x in re.split('[ -]',n))[:2]]
    f=J['fase'] or ('fine' if J['data']>cal['secondo'] else 'attesa');via={c['id'] for c in C['ritirati']};r=RAD/'dati/primo_turno_2027.csv'
    primi=[volto(i) for i in sorted(m,key=lambda i:-m[i]) if i not in via][:5]                          # dalla media, cosi' c'e' anche chi sostituisce un candidato
    if f==3:
        b=next(iter(J['ballottaggio'].values()))[0];primi=[volto(b['a']),volto(b['b'])]
    elif f=='fine' and r.exists():
        primi=[volto(x[0].strip()) for x in sorted((x for x in list(csv.reader(r.open(encoding='utf-8-sig')))[1:] if len(x)==2),key=lambda x:-float(x[1]))[:2]]
    d=cal['secondo'].split('-');v=dict(giorno=f'{int(d[2])} {MESI[int(d[1])-1]}',a=primi[0][1],b=primi[1][1])
    T=[(x or '').format(**v) for x in TESTI[f]];T[4]=T[4] or T[3]
    return f,T,primi,[volto(c['id']) for c in sorted(C['candidati'],key=lambda c:-m.get(c['id'],0))]
def impronta(*S):
    """l'ordine dei volti non conta: due candidati vicini che si scambiano di posto non sono un motivo per rifare l'immagine"""
    f,T,A,B=S;h=hashlib.sha256((testo(RAD/'scripts/anteprime.html')+json.dumps([T,TC(f),TT,TR,mappe(),sorted(A),sorted(B)],sort_keys=True)).encode())
    for i,_,s in sorted(A+B):
        if not s:h.update((IMG/f'{i}.webp').read_bytes())
    return h.hexdigest()[:16]
TR=('Come ha votato la Francia','Le presidenziali dal 1965: dipartimenti, comuni e, dal 2002, i singoli seggi.','Il più votato al primo turno, dipartimento per dipartimento')   # pagina dei risultati
FC={'cen':'#cc8f27','exd':'#3a63d6','sin':'#e0564e','eco':'#3e9f63','des':'#5c9fe6','soc':'#d2689f','esd':'#9b1c31','sov':'#9479d6','alt':'#8a93a8'}   # come in risultati.js
CORTI={'des':'Destra','soc':'Socialisti','cen':'Centro','exd':'Estrema destra','sin':'Sinistra radicale','esd':'Estrema sinistra','eco':'Ecologisti','sov':'Destra sovranista','alt':'Altri'}
def mappe():
    """per ogni elezione il colore della famiglia del primo in ogni dipartimento di oggi (solo la Francia europea), piu' i confini e la legenda"""
    S=legge(RAD/'dati/risultati/storia.json');G=legge(RAD/'dati/risultati/mappa-dip.json');P={c:p['d'] for c,p in G['p'].items() if len(c)<3}
    M=[];usate=set()
    for e in S['elezioni']:
        t=e['turni'][0];u=e.get('unita',{});col={};uniti=[]
        for k,r in t['dip'].items():
            v=r['q'] if isinstance(r,dict) else r[5:];i=max(range(len(v)),key=lambda j:v[j] or 0);f=e['candidati'][t['cand'][i]]['famiglia'];usate.add(f)
            for c in u.get(k,[k]):
                if c in P:col[c]=FC[f]
            if len(u.get(k,[k]))>1:uniti+=u[k]
        M.append([e['anno'],col,uniti])
    ordine=['esd','sin','soc','eco','cen','des','sov','exd','alt']
    return dict(paths=P,anni=M,legenda=[[FC[f],CORTI[f]] for f in ordine if f in usate])
TT=('Con chi sei più d’accordo?','Il test sulle presidenziali francesi: le tue risposte e quelle dei candidati.')   # pagina del test
def TC(f):
    """testi della pagina dei candidati: dal primo turno in poi nessuno si candida piu'"""
    return ('Chi si candida all’Eliseo nel 2027' if f in(1,2) else 'I candidati all’Eliseo nel 2027','Gli annunci, le proposte programmatiche e i sondaggi.')
def scrivi(p,**k):
    """testi della card dentro la pagina"""
    f=RAD/p;t=testo(f)
    for n,x in k.items():
        t,q=re.subn(r'((?:name|property)="'+n.replace('_',':')+r'" content=")[^"]*',lambda m:m[1]+html.escape(x),t)
        if q!=1:raise RuntimeError(f'{p}: {n} trovato {q} volte')
    if p=='index.html':t=re.sub('<title>[^<]*',lambda m:'<title>'+html.escape(k['og_title']),t)
    f.write_text(t,encoding='utf-8',newline='\n')
def fotografa(b,pagina,titolo,sotto,V,dove,extra=None):
    t=RAD/'scripts/anteprime.tmp.html';t.write_text(testo(RAD/'scripts/anteprime.html').replace('__DATI__',json.dumps(dict(pagina=pagina,titolo=titolo,sotto=sotto,volti=V,**(extra or {}))).replace('<','\\u003c')),encoding='utf-8')
    try:
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as prof:
            subprocess.run([b,'--headless=new','--disable-gpu','--hide-scrollbars','--allow-file-access-from-files','--force-device-scale-factor=1','--window-size=1200,630','--virtual-time-budget=8000',f'--user-data-dir={prof}',f'--screenshot={dove}',t.as_uri()],check=True,capture_output=True,timeout=90)
            for _ in range(60):                                                 # su Windows il browser puo' tornare prima di aver scritto il file
                if dove.exists() and dove.stat().st_size:break
                time.sleep(.5)
            time.sleep(1)
    finally:t.unlink()
    x=dove.read_bytes()
    if x[:8]!=b'\x89PNG\r\n\x1a\n' or struct.unpack('>II',x[16:24])!=(1200,630) or len(x)<60000:raise RuntimeError(f'{pagina}: immagine non valida ({len(x)} byte)')
def main():
    f,T,A,B=S=stato();h=impronta(*S);tc=TC(f)
    if '--rifai' not in sys.argv and NOTA.exists() and legge(NOTA).get('impronta')==h:print('immagini per i social: niente da rifare');return
    b=next((x for x in BROWSER if x and Path(x).exists()),None)
    if not b:sys.exit('immagini per i social: serve Chrome o Edge')
    css=html.unescape(re.search(r'href="(https://fonts[^"]+)"',testo(RAD/'scripts/anteprime.html'))[1]);urllib.request.urlopen(css,timeout=20).read()   # senza caratteri l'immagine verrebbe diversa: meglio fermarsi
    with tempfile.TemporaryDirectory() as d:                                    # prima tutte, poi si sostituiscono
        F=[('ballottaggio',T[0],T[1],A,'anteprima.png',None),('candidati',*tc,B[:20],'anteprima-candidati.png',None),('candidati',*TT,B[:20],'anteprima-test.png',None),
           ('risultati',*TR[:2],[],'anteprima-risultati.png',dict(mappe=mappe(),nota=TR[2]))]
        for *x,n,ex in F:
            try:fotografa(b,*x,Path(d)/n,ex)
            except(subprocess.SubprocessError,RuntimeError) as e:print(f'{n}: secondo tentativo ({type(e).__name__})');fotografa(b,*x,Path(d)/n,ex)   # con il computer carico il browser puo' metterci troppo
        for *_,n,_ in F:shutil.copyfile(Path(d)/n,IMG/n)
    n=[c for _,c,_ in A];scrivi('index.html',description=T[4],og_title=T[2],og_description=T[3],og_image_alt=f"{T[0]}{'' if T[0][-1]=='?' else '.'} I volti di {', '.join(n[:-1])} e {n[-1]}")
    scrivi('candidati.html',og_title=tc[0],og_image_alt=tc[0]+': i volti dei candidati')
    scrivi('test.html',og_title=TT[0],og_image_alt=TT[0]+' I volti dei candidati')
    scrivi('risultati.html',og_image_alt=f'{TR[0]}: undici piccole mappe della Francia, una per ogni presidenziale dal 1965, con il primo classificato in ogni dipartimento')
    NOTA.write_text(json.dumps(dict(impronta=h))+'\n',encoding='utf-8',newline='\n');print(f'immagini per i social rifatte: fase {f}, {len(B)} candidati')
if __name__=='__main__':main()
