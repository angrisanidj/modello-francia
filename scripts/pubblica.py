#!/usr/bin/env python3
"""Prepara cio' che si vede: dati/pubblico.json per la pagina pubblica, riservato/dati.json (cifrato) per il pannello.

La fase sta in dati/fase.json:
  1  medie dei sondaggi, sondaggi sui ballottaggi, probabilita' di passare il turno
  2  in piu', la previsione del primo turno (forchette)
  3  scatta da sola quando c'e' dati/primo_turno_2027.csv: previsione del ballottaggio
  0  da sola, quando si e' votato e manca il risultato, o a elezioni finite: nessuna previsione, solo i sondaggi
Nel file pubblico entra SOLO quello che la fase permette: cio' che manca non e' nascosto nella pagina, non c'e'.

Il pannello si apre con la chiave della variabile MODELLO_CHIAVE (su GitHub un "secret", mai scritta nei file). Senza chiave si aggiorna solo la pagina
pubblica. MODELLO_TOKEN (facoltativo) e' il permesso GitHub che fa funzionare il pulsante del pannello: puo' solo avviare i flussi di questo repository.
Il file cifrato contiene anche l'archivio delle previsioni fatte giorno per giorno: perdere la chiave significa perderlo.
Non stampa probabilita': i registri di GitHub Actions sono pubblici."""
import base64,collections as C,csv,datetime as dt,gzip,hashlib,json,os,sys
from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.hashes import SHA256
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
import processi                                                                  # prima di numpy
import media as M,secondo as Z,simula as S,verifica as V
from consigli import NOMI,SCENARI,consiglia,giorno,it,nome,pronti
import confronto,gara,ombra,svolta,tendenza,veloci
D=M.D;PUB=D/'pubblico.json';RIS=M.Q/'riservato'/'dati.json';GIRI=600000;MINIMA=16
b64=lambda b:base64.b64encode(b).decode()
def chiave(parola,sale,giri):return PBKDF2HMAC(SHA256(),32,sale,giri).derive(parola.encode('utf-8'))
def cifra(o,parola):
    sale,iv=os.urandom(16),os.urandom(12);x=gzip.compress(json.dumps(o,ensure_ascii=False,separators=(',',':')).encode('utf-8'),9)
    return dict(giri=GIRI,sale=b64(sale),iv=b64(iv),dati=b64(AESGCM(chiave(parola,sale,GIRI)).encrypt(iv,x,None)))
def decifra(j,parola):
    d=base64.b64decode;return json.loads(gzip.decompress(AESGCM(chiave(parola,d(j['sale']),j['giri'])).decrypt(d(j['iv']),d(j['dati']),None)))
def leggi(f,vuoto):return json.loads(f.read_text(encoding='utf-8')) if f.exists() else vuoto
def scrivi(f,o):f.parent.mkdir(exist_ok=True);f.write_text(json.dumps(o,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8',newline='\n')

def ballottaggi(oggi):
    """solo sondaggi: per ogni coppia gli ultimi, con la quota del primo nome"""
    P,_=Z.attuali(oggi);out=[]
    for k,v in P.items():
        a=next((c for c in k if c in Z.RN),k[0]);b=next(c for c in k if c!=a);v=[h for h in v if (oggi-h['al']).days<=90]
        if len(v)>=2:out.append(dict(a=a,b=b,totale=len(v),sondaggi=[[str(h['al']),h['ist'],h['y'][a]] for h in v[-8:]]))
    return sorted(out,key=lambda x:-len(x['sondaggi']))
def ultimi(oggi,n=12):
    """ultimi sondaggi del primo turno, ipotesi principale, cosi' come sono usciti"""
    P={}
    for r in csv.DictReader((D/'sondaggi.csv').open(encoding='utf-8')):
        if r['stato']=='verificato' and r['tour']=='1' and r['configuration_principale']=='1' and r['terrain_fin']<=str(oggi):P.setdefault(r['sondage_id'],dict(ist=r['institut'],al=r['terrain_fin'],base=r['base_reale'],y={}))['y'][r['candidat_id']]=r['score']
    return sorted(P.values(),key=lambda p:p['al'],reverse=True)[:n]
def andamento(oggi):
    """medie di media.py, un giorno ogni tre, per chi e' stato almeno al 5%"""
    A=C.defaultdict(lambda:C.defaultdict(dict))
    for r in csv.DictReader((D/'medie.csv').open(encoding='utf-8')):
        if r['candidato_rn']==M.CANDIDATO_RN and r['data']<=str(oggi):A[r['scenario']][r['data']][r['candidat_id']]=round(float(r['media']),1)
    out={}
    for s,g in A.items():
        d=sorted(g)[::-1][::3][::-1];c=sorted({c for x in d for c,m in g[x].items() if m>=5},key=lambda c:-g[d[-1]].get(c,0));out[s]=dict(date=d,serie={k:[g[x].get(k) for x in d] for k in c})
    return out
def medie_oggi(oggi):
    """{scenario: {candidato: media}} dell'ultimo giorno, per tutti: serve alla pagina dei candidati"""
    A=C.defaultdict(lambda:C.defaultdict(dict))
    for r in csv.DictReader((D/'medie.csv').open(encoding='utf-8')):
        if r['candidato_rn']==M.CANDIDATO_RN and r['data']<=str(oggi):A[r['scenario']][r['data']][r['candidat_id']]=round(float(r['media']),1)
    return {s:g[max(g)] for s,g in A.items()}
def controlla(J):
    """rete di sicurezza: nel file pubblico non deve finire cio' che la fase non permette. Un errore ferma la pubblicazione"""
    vietati={0:{'vince','media','mediana','min50','max50','min90','max90','margine'},1:{'vince','media','mediana','min50','max50','min90','max90'},2:{'vince'},3:set()}[J['fase']]
    Z=J.get('senza') or dict(previsioni={},griglia={});male={k for p in(J['previsioni'],Z['previsioni']) for v in p.values() for x in v for k in x}&vietati
    if J['fase']<3:
        if J['ballottaggio']:male.add('ballottaggio')
        male|={k for v in [*(J['prova'] or dict(griglia={}))['griglia'].values(),*Z['griglia'].values()] for k in v}-{'chi','passa'};male|={k for r in J['test']['righe'] for a,v in r.items() if a!='giorni' for k in v}&{'vince'}
    if male:raise SystemExit(f"dati non permessi nella fase {J['fase']}: {', '.join(sorted(male))}. Pagina non aggiornata.")
    return J
def istituti(an):
    """di quanto ogni istituto si scosta di solito dalla media, per i candidati del grafico: {scenario: {candidato: [[istituto, sondaggi, punti, errore]]}}"""
    out={}
    for r in csv.DictReader((D/'effetti_istituto.csv').open(encoding='utf-8')):
        if r['candidat_id']=='le-pen' and M.CANDIDATO_RN=='bardella':r['candidat_id']='bardella'   # ricavato da Le Pen: le differenze tra istituti sono le sue
        if r['candidat_id'] in an.get(r['scenario'],{}).get('serie',{}) and int(r['sondaggi'])>=2:out.setdefault(r['scenario'],{}).setdefault(r['candidat_id'],[]).append([r['institut'],int(r['sondaggi']),round(float(r['effetto']),2),round(float(r['errore']),2)])
    return {s:{c:sorted(v[c],key=lambda x:-x[2]) for c in an[s]['serie'] if c in v} for s,v in out.items()}
def base():
    """impronta di cio' che, oltre ai sondaggi, decide le probabilita': data del voto, taratura e regole di calcolo. Se cambia, la serie si ricostruisce alle stesse date"""
    return hashlib.sha256(json.dumps([str(S.VOTO27),S.REGOLE,leggi(D/'taratura.json',None)],sort_keys=True).encode()).hexdigest()[:12]
def probabilita(oggi,F1,vecchio,t,prima=None):
    """come sono cambiate le probabilita' di passare il turno. Continua la serie gia' pubblicata; se manca, o se sono cambiati l'offerta, il calendario o la taratura, la ricostruisce. prima: la serie da continuare, se non e' quella della previsione"""
    off={k:sorted(v) for k,v in M.SCENARI.items()};prima=vecchio.get('storia') if prima is None else prima;ok=prima and vecchio.get('offerta')==off and vecchio.get('base')==base();P=C.defaultdict(dict)
    if ok:
        for k,v in prima.items():
            for c,z in v['serie'].items():
                for d,x in zip(v['date'],z):
                    if x is not None:P[k,d][c]=x
    else:
        date=sorted({dt.date.fromisoformat(d) for v in (prima or {}).values() for d in v['date'] if d<str(oggi)});date=[d for i,d in enumerate(date) if i%7==0 or (oggi-d).days<=14] if len(date)>30 else date
        for r in S.ricostruisci(oggi,t,date):P[f'{r[0]}/{r[1]}',str(r[2])][r[4]]=round(float(r[11]),1)
    for k in {k for k,d in P if d==str(oggi)}:del P[k,str(oggi)]
    for r in F1:P[f'{r[0]}/{r[1]}',str(oggi)][r[4]]=round(float(r[11]),1)
    out={}
    for k in sorted({k for k,_ in P}):
        d=sorted(d for q,d in P if q==k);out[k]=dict(date=d,serie={c:[P[k,x].get(c) for x in d] for c in P[k,d[-1]] if max(P[k,x].get(c,0) for x in d)>=5})
    return dict(storia=out,offerta=off,base=base(),ricostruita=vecchio.get('ricostruita') if ok else str(oggi))
def griglia(IS,f,tutto=False):
    return {k:v if tutto or f==3 else {x:v[x] for x in('chi','passa')} for k,v in IS['prova'].items()}
def righe1(F1,IS,f):
    """{scenario: [candidati]} del primo turno, con i soli numeri che la fase permette"""
    s=C.defaultdict(list)
    for r in F1:
        x=dict(id=r[4],passa=round(float(r[11]),1))
        if f<3:x.update(margine=IS['margine'].get(r[0]+'/'+r[1],{}).get(r[4]))
        if f>=2:x.update(media=float(r[5]),min90=float(r[6]),min50=float(r[7]),mediana=float(r[8]),max50=float(r[9]),max90=float(r[10]))
        if f==3:x=dict(id=r[4],primo_turno=float(r[8]),vince=float(r[13]))
        if f==3 and float(r[11])<50:continue
        s[r[0]+'/'+r[1]].append(x)
    return s
def senza_correzione(oggi,fase,t,vecchio):
    """la stessa simulazione senza la spinta a Melenchon e il freno ai socialisti: (file pubblico, {scenario: {candidato: passa}} per il pannello).
    La pagina la mostra quando il lettore toglie la correzione, sempre dicendo che non e' la previsione"""
    t0={**t,'sinistra':{k:[0.]*len(v) for k,v in t['sinistra'].items()}};F1,_,IS=S.previsione(oggi,t0,prova=True,insieme=True);F1=[list(map(str,r)) for r in F1];f=fase['fase'];p=righe1(F1,IS,f)
    passa=C.defaultdict(dict)
    for r in F1:passa[r[0]+'/'+r[1]][r[4]]=round(float(r[11]))
    return dict(previsioni=p,eletto=IS['eletto'],griglia=griglia(IS,f),storia=probabilita(oggi,F1,vecchio,t0,(vecchio.get('senza') or {}).get('storia') or {})['storia']),passa
def comandi(oggi,IS,f,tutto=False):
    """scenari per i comandi «metti alla prova»; al pubblico, prima del primo turno, solo le probabilita' di passare"""
    return dict(passi=S.PASSI3 if f==3 else S.PASSI,larghezze=S.LARGHEZZE,esempi=[] if f==3 else S.esempi((S.VOTO27-oggi).days),griglia=griglia(IS,f,tutto))
def pubblico(oggi,fase,F1,F2,IS,piu):
    f=fase['fase'];s=righe1(F1,IS,f);b=C.defaultdict(list)
    if f==3:
        for r in F2:b[r[0]+'/'+r[1]].append(dict(a=r[3],b=r[4],media=float(r[6]),min90=float(r[7]),mediana=float(r[8]),max90=float(r[9]),quota=IS['quota'][r[0]+'/'+r[1]].get(r[3]+'/'+r[4])))
    ids={x['id'] for v in s.values() for x in v};bl=ballottaggi(oggi);an=andamento(oggi);ids|={c for x in bl for c in(x['a'],x['b'])}|{c for v in an.values() for c in v['serie']}
    T=leggi(D/'test.json',{});righe=T.get('righe',[]);righe=righe if f==3 else [{a:x if a=='giorni' else {k:y for k,y in x.items() if k!='vince'} for a,x in r.items()} for r in righe]
    return controlla(dict(data=str(oggi),copertura=leggi(D/'test.json',dict(copertura={'1':{'90':None}}))['copertura']['1']['90'],copertura_peggiore=min(([v['copertura'],a] for a,v in leggi(D/'test.json',{}).get('per_elezione',{}).items()),default=None),fase=f,giorni=(S.VOTO27-oggi).days,riferimento=fase['riferimento'],rn=M.CANDIDATO_RN,**attuale(oggi),calendario=S.CAL,medie=medie_oggi(oggi),sondaggi=sorted({r['sondage_id'] for r in csv.DictReader((D/'sondaggi.csv').open(encoding='utf-8')) if r['stato']=='verificato'}),fuori=sorted(M.FUORI),copertura2=T.get('copertura',{}).get('2',{}).get('90') if f==3 else None,correzione_rn=round(-leggi(D/'taratura.json',dict(rn=0))['rn'],1) if f==3 else None,nomi={c:nome(c) for c in sorted(ids)},scenari=nomi_scenari(),previsioni=s,eletto=IS.get('eletto',{}) if f in(1,2) else {},ballottaggio=b,prova=comandi(oggi,IS,f) if f else None,andamento=an,ballottaggi=bl,test=dict(righe=righe,**({x:T[x] for x in('ultimi','fasce') if x in T} if f==2 else dict(confronto=[T['punteggi']['cm'],T['ultimi']['coppia']]) if f==1 and 'ultimi' in T else {})),
        **({} if f in(0,3) else dict(istituti=istituti(an),**piu))))
def attuale(oggi):
    """chi e' misurato davvero per il RN e quali scenari sono rimasti indietro"""
    P=[p for p in M.carica(D/'sondaggi.csv') if p['al']<=oggi];return dict(rn_misurato=M.rn_misurato(P,oggi),fermi=M.fermi(P,oggi))
def nomi_scenari():return {k:SCENARI.get(k,k.replace('-',' ').capitalize()) for k in M.SCENARI}

def main():
    oggi=dt.date.fromisoformat(sys.argv[1]) if len(sys.argv)>1 else dt.date.today();fase=leggi(D/'fase.json',dict(fase=1));fase['fase']=0 if oggi>S.BALL27 or (oggi>S.VOTO27 and not S.PRIMO.exists()) else 3 if S.PRIMO.exists() and oggi>=S.VOTO27 else max(1,min(2,int(fase['fase'])));fase['riferimento']=fase.get('riferimento') if fase.get('riferimento') in M.SCENARI else next(iter(M.SCENARI));t=leggi(D/'taratura.json',None);parola=os.environ.get('MODELLO_CHIAVE','').strip()
    vecchio=leggi(RIS,None);arch=dict(evoluzione=[],coppie=[],verifica=[])
    if parola:
        if len(parola)<MINIMA:raise SystemExit(f'La chiave deve avere almeno {MINIMA} caratteri: il file cifrato e\' pubblico e una chiave corta si indovina.')
        if vecchio:
            try:arch=decifra(vecchio,parola)['archivio']
            except InvalidTag:raise SystemExit('La chiave non apre l\'archivio esistente: non lo sovrascrivo. Per cambiarla: python scripts/pubblica.py --cambia')
        else:arch['evoluzione']=[list(map(str,r)) for r in S.ricostruisci(oggi,t)]   # prima volta: l'archivio parte dalla ricostruzione
    if not fase['fase']:
        scrivi(PUB,pubblico(oggi,fase,[],[],{},{}));print('si e\' votato: nessuna previsione pubblicata')
        if parola and vecchio:
            j=decifra(vecchio,parola);j.update(data=str(oggi),giorni=(S.VOTO27-oggi).days,fase=fase,svolte=[],prompt=None,condizioni=[],consigli=[dict(livello='intervento',titolo='Inserire il risultato del primo turno',perche='Il voto c\'è stato. La pagina pubblica è in attesa e non mostra previsioni.',proposta='Scrivere dati/primo_turno_2027.csv (candidat_id,score) e rilanciare il flusso.')] if oggi<=S.BALL27 else [dict(livello='bene',titolo='Le elezioni sono finite',perche='Il modello non fa più previsioni. Qui resta l\'ultima, con tutto l\'archivio.',proposta='')]);scrivi(RIS,cifra(j,parola))
        return
    F1,F2,IS=S.previsione(oggi,t,prova=True,insieme=True);F1=[list(map(str,r)) for r in F1];F2=[list(map(str,r)) for r in F2];piu={};passa0={}
    if fase['fase']<3:ieri=leggi(PUB,{});z,passa0=senza_correzione(oggi,fase,t,ieri);piu=dict(probabilita(oggi,F1,ieri,t),senza=z)
    scrivi(PUB,pubblico(oggi,fase,F1,F2,IS,piu));print(f"pagina pubblica: fase {fase['fase']}, {len(F1)} righe")
    if not parola:print('MODELLO_CHIAVE non impostata: pannello riservato non aggiornato');return
    for k,r,tieni in(('evoluzione',F1,lambda x:float(x[11])>=1 or float(x[5])>=3),('coppie',F2,lambda x:float(x[5])>=1)):arch[k]=sorted([x for x in arch[k] if x[2]!=str(oggi) and tieni(x)]+[x for x in r if tieni(x)],key=lambda x:x[2])
    # segnali e confronti valgono solo tra previsioni fatte con la stessa offerta: se cambia la lista dei candidati, i numeri si muovono senza che sia successo niente
    rif=fase['riferimento'];off={k:sorted(v) for k,v in M.SCENARI.items()};O=arch.setdefault('offerte',{});prima=min(O.items())[1] if O else off
    for d in {r[2] for r in arch['evoluzione']}:O.setdefault(d,prima)
    O[str(oggi)]=off;peso=C.defaultdict(float)
    for r in arch['evoluzione']:peso[r[2],r[0],r[4]]=max(peso[r[2],r[0],r[4]],float(r[5]))
    stessa=lambda d,s:not any(max(peso[d,s,c],peso[str(oggi),s,c])>=3 for c in set(O[d].get(s,[]))^set(off.get(s,[])));evo=[r for r in arch['evoluzione'] if stessa(r[2],r[0])]
    arch['verifica']=V.aggiorna(arch['verifica'],oggi);test=leggi(D/'test.json',None);cons=consiglia(oggi,arch['verifica'],F1,F2,evo,test,fase,t)
    bl=ballottaggi(oggi);av=[] if fase['fase']==3 else svolta.svolte(oggi,F1,evo,bl,rif,nome,it,giorno)
    om=None if fase['fase']==3 else ombra.calcola(oggi,rif);x=ombra.avviso(om,nome,it)   # modello ombra: solo un avviso nel pannello
    if x:av.append(x)
    ga=None if fase['fase']==3 else gara.calcola(oggi,evo,rif);x=gara.avviso(ga,nome,it)          # gara concentrata su due nomi o voto diviso: solo un indicatore
    if x:av.append(x)
    print('modello ombra:','non calcolato' if not om else f"fattore {om['fattore']:g}, differenza massima {abs(om['scarto']):g} punti, avviso {'si' if om['avviso'] else 'no'}")
    ve=None if fase['fase']==3 else veloci.calcola(oggi,rif,t)                      # secondo modello ombra: resta nell'archivio, per confrontarlo con il voto
    if ve:
        uv={r[4]:float(r[11]) for r in F1 if (r[0],r[1])==(rif,M.CANDIDATO_RN)};ve['ufficiale']={c:uv[c] for c in uv if c in ve['passa']}
        arch['veloci']=sorted([r for r in arch.get('veloci',[]) if r[0]!=str(oggi)]+[[str(oggi),rif,c,ve['ufficiale'][c],ve['passa'][c]] for c in ve['ufficiale'] if max(ve['ufficiale'][c],ve['passa'][c])>=1])
    if fase['fase']!=3:arch['modelli']=confronto.aggiorna(arch.get('modelli',[]),oggi)   # quale dei quattro modelli anticipa meglio i sondaggi; dopo il primo turno resta com'era
    gm=confronto.giudizio(arch.get('modelli',[]));print('confronto tra i modelli:',gm['sondaggi'],'sondaggi, indicazione',gm['stato'])
    te=None if fase['fase']==3 else tendenza.calcola(oggi,rif)                      # terzo modello ombra: agisce negli ultimi 60 giorni
    if te and te['passa']:
        uv={r[4]:float(r[11]) for r in F1 if (r[0],r[1])==(rif,M.CANDIDATO_RN)};te['ufficiale']={c:uv[c] for c in uv if c in te['passa']}
        arch['tendenza']=sorted([r for r in arch.get('tendenza',[]) if r[0]!=str(oggi)]+[[str(oggi),rif,c,te['ufficiale'][c],te['passa'][c]] for c in te['ufficiale'] if max(te['ufficiale'][c],te['passa'][c])>=1])
    print('modello ombra della tendenza:','non calcolato' if not te else 'attivo' if te['passa'] else 'in attesa')
    print('modello ombra delle velocita\':','calcolato' if ve else 'non calcolato')
    pr=None if fase['fase']==3 or not test else svolta.prompt(oggi,(S.VOTO27-oggi).days,F1,F2,arch['evoluzione'],arch['verifica'],bl,av,cons,t,test,rif,nomi_scenari()[rif],nome,it,giorno,ultimi(oggi))
    ids={r[4] for r in F1}|{c for r in arch['verifica'] for c in r[4].split('/')}|{c for r in arch['coppie'] for c in r[3:5]}
    RIS.parent.mkdir(exist_ok=True);scrivi(RIS,cifra(dict(data=str(oggi),ora=dt.datetime.now(dt.timezone.utc).isoformat(timespec='minutes'),giorni=(S.VOTO27-oggi).days,fase=fase,azione=dict(repo=os.environ.get('GITHUB_REPOSITORY','angrisanidj/modello-francia'),token=os.environ.get('MODELLO_TOKEN','').strip()),nomi={c:nome(c) for c in ids},scenari=nomi_scenari(),senza=passa0,candidati=F1,coppie=F2,istogrammi={k:IS[k] for k in('margine','quota')},prova=comandi(oggi,IS,fase['fase'],True),svolte=av,ombra=om,veloci=ve,tendenza=te,modelli=gm,gara=ga,prompt=pr,consigli=cons,condizioni=pronti(arch['verifica'],cons,test,fase),
        sintesi=[V.sintesi(arch['verifica'],1),V.sintesi(arch['verifica'],2)],test=test,risultato=S.risultato() if S.PRIMO.exists() else None,archivio=arch),parola));print(f"pannello riservato: {len(av)} avvisi, {len(cons)} consigli, {len(arch['verifica'])} valori verificati, {RIS.stat().st_size//1024} KB")
def imposta(f):
    """cambia la fase pubblica: la usa il flusso quando si preme il pulsante del pannello"""
    if f not in('1','2'):raise SystemExit('La fase si sceglie tra 1 e 2; la 3 scatta con il risultato del primo turno.')
    o=leggi(D/'fase.json',{});o['fase']=int(f);(D/'fase.json').write_text(json.dumps(o)+'\n',encoding='utf-8',newline='\n');print('fase pubblica:',f)
def cambia():
    """nuova chiave: vecchia in MODELLO_CHIAVE, nuova in MODELLO_CHIAVE_NUOVA"""
    v,n=(os.environ.get(k,'').strip() for k in('MODELLO_CHIAVE','MODELLO_CHIAVE_NUOVA'))
    if len(n)<MINIMA:raise SystemExit(f'La nuova chiave deve avere almeno {MINIMA} caratteri.')
    scrivi(RIS,cifra(decifra(leggi(RIS,None),v),n));print('chiave cambiata. Le versioni vecchie del file restano nella storia di git e si aprono ancora con la chiave vecchia: se era conosciuta da altri, revocare su GitHub anche il permesso MODELLO_TOKEN e crearne uno nuovo.')
if __name__=='__main__':imposta(sys.argv[-1]) if '--fase' in sys.argv else cambia() if '--cambia' in sys.argv else main()
