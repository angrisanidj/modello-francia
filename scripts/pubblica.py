#!/usr/bin/env python3
"""Prepara cio' che si vede: dati/pubblico.json per la pagina pubblica, riservato/dati.json (cifrato) per il pannello.

La fase sta in dati/fase.json:
  1  medie dei sondaggi, sondaggi sui ballottaggi, probabilita' di passare il turno
  2  in piu', la previsione del primo turno (forchette)
  3  scatta da sola quando c'e' dati/primo_turno_2027.csv: previsione del ballottaggio
Nel file pubblico entra SOLO quello che la fase permette: cio' che manca non e' nascosto nella pagina, non c'e'.

Il pannello si apre con la chiave della variabile MODELLO_CHIAVE (su GitHub un "secret", mai scritta nei file). Senza chiave si aggiorna solo la pagina
pubblica. MODELLO_TOKEN (facoltativo) e' il permesso GitHub che fa funzionare il pulsante del pannello: puo' solo avviare i flussi di questo repository.
Il file cifrato contiene anche l'archivio delle previsioni fatte giorno per giorno: perdere la chiave significa perderlo.
Non stampa probabilita': i registri di GitHub Actions sono pubblici."""
import base64,collections as C,csv,datetime as dt,gzip,json,os,sys
from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.hashes import SHA256
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
import processi                                                                  # prima di numpy
import media as M,secondo as Z,simula as S,verifica as V
from consigli import NOMI,SCENARI,consiglia,giorno,it,nome,pronti
import svolta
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
        if len(v)>=2:out.append(dict(a=a,b=b,sondaggi=[[str(h['al']),h['ist'],h['y'][a]] for h in v[-8:]]))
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
        if r['candidato_rn']=='le-pen' and r['data']<=str(oggi):A[r['scenario']][r['data']][r['candidat_id']]=round(float(r['media']),1)
    out={}
    for s,g in A.items():
        d=sorted(g)[::-1][::3][::-1];c=sorted({c for x in d for c,m in g[x].items() if m>=5},key=lambda c:-g[d[-1]].get(c,0));out[s]=dict(date=d,serie={k:[g[x].get(k) for x in d] for k in c})
    return out
def comandi(oggi,IS,f,tutto=False):
    """scenari per i comandi «metti alla prova»; al pubblico, prima del primo turno, solo le probabilita' di passare"""
    g={k:v if tutto or f==3 else {x:v[x] for x in('chi','passa')} for k,v in IS['prova'].items()}
    return dict(passi=S.PASSI3 if f==3 else S.PASSI,larghezze=S.LARGHEZZE,esempi=[] if f==3 else S.esempi((S.VOTO27-oggi).days),griglia=g)
def pubblico(oggi,fase,F1,F2,IS):
    f=fase['fase'];s=C.defaultdict(list);b=C.defaultdict(list)
    for r in F1:
        x=dict(id=r[4],passa=round(float(r[11]),1))
        if f<3:x.update(margine=IS['margine'].get(r[0]+'/'+r[1],{}).get(r[4]))
        if f>=2:x.update(media=float(r[5]),min90=float(r[6]),min50=float(r[7]),mediana=float(r[8]),max50=float(r[9]),max90=float(r[10]))
        if f==3:x=dict(id=r[4],primo_turno=float(r[8]),vince=float(r[13]))
        if f==3 and float(r[11])<50:continue
        s[r[0]+'/'+r[1]].append(x)
    if f==3:
        for r in F2:b[r[0]+'/'+r[1]].append(dict(a=r[3],b=r[4],media=float(r[6]),min90=float(r[7]),mediana=float(r[8]),max90=float(r[9]),quota=IS['quota'][r[0]+'/'+r[1]].get(r[3]+'/'+r[4])))
    ids={x['id'] for v in s.values() for x in v};bl=ballottaggi(oggi);an=andamento(oggi);ids|={c for x in bl for c in(x['a'],x['b'])}|{c for v in an.values() for c in v['serie']}
    return dict(data=str(oggi),copertura=leggi(D/'test.json',dict(copertura={'1':{'90':None}}))['copertura']['1']['90'],fase=f,giorni=(S.VOTO27-oggi).days,riferimento=fase.get('riferimento','ampia'),nomi={c:nome(c) for c in sorted(ids)},scenari=SCENARI,previsioni=s,ballottaggio=b,prova=comandi(oggi,IS,f),andamento=an,ballottaggi=bl)

def main():
    oggi=dt.date.fromisoformat(sys.argv[1]) if len(sys.argv)>1 else dt.date.today();fase=leggi(D/'fase.json',dict(fase=1));fase['fase']=3 if S.PRIMO.exists() and oggi>=S.VOTO27 else max(1,min(2,int(fase['fase'])));t=leggi(D/'taratura.json',None);parola=os.environ.get('MODELLO_CHIAVE','').strip()
    vecchio=leggi(RIS,None);arch=dict(evoluzione=[],coppie=[],verifica=[])
    if parola:
        if len(parola)<MINIMA:raise SystemExit(f'La chiave deve avere almeno {MINIMA} caratteri: il file cifrato e\' pubblico e una chiave corta si indovina.')
        if vecchio:
            try:arch=decifra(vecchio,parola)['archivio']
            except InvalidTag:raise SystemExit('La chiave non apre l\'archivio esistente: non lo sovrascrivo. Per cambiarla: python scripts/pubblica.py --cambia')
        else:arch['evoluzione']=[list(map(str,r)) for r in S.ricostruisci(oggi,t)]   # prima volta: l'archivio parte dalla ricostruzione
    F1,F2,IS=S.previsione(oggi,t,prova=True,insieme=True);F1=[list(map(str,r)) for r in F1];F2=[list(map(str,r)) for r in F2];scrivi(PUB,pubblico(oggi,fase,F1,F2,IS));print(f"pagina pubblica: fase {fase['fase']}, {len(F1)} righe")
    if not parola:print('MODELLO_CHIAVE non impostata: pannello riservato non aggiornato');return
    for k,r,tieni in(('evoluzione',F1,lambda x:float(x[11])>=1),('coppie',F2,lambda x:float(x[5])>=1)):arch[k]=sorted([x for x in arch[k] if x[2]!=str(oggi) and tieni(x)]+[x for x in r if tieni(x)],key=lambda x:x[2])
    arch['verifica']=V.aggiorna(arch['verifica'],oggi);test=leggi(D/'test.json',None);cons=consiglia(oggi,arch['verifica'],F1,F2,arch['evoluzione'],test,fase,t)
    rif=fase.get('riferimento','ampia');bl=ballottaggi(oggi);av=[] if fase['fase']==3 else svolta.svolte(oggi,F1,arch['evoluzione'],bl,rif,nome,it,giorno)
    pr=None if fase['fase']==3 or not test else svolta.prompt(oggi,(S.VOTO27-oggi).days,F1,F2,arch['evoluzione'],arch['verifica'],bl,av,cons,t,test,rif,SCENARI[rif],nome,it,giorno,ultimi(oggi))
    ids={r[4] for r in F1}|{c for r in arch['verifica'] for c in r[4].split('/')}|{c for r in arch['coppie'] for c in r[3:5]}
    RIS.parent.mkdir(exist_ok=True);scrivi(RIS,cifra(dict(data=str(oggi),ora=dt.datetime.now(dt.timezone.utc).isoformat(timespec='minutes'),giorni=(S.VOTO27-oggi).days,fase=fase,azione=dict(repo=os.environ.get('GITHUB_REPOSITORY','angrisanidj/modello-francia'),token=os.environ.get('MODELLO_TOKEN','').strip()),nomi={c:nome(c) for c in ids},scenari=SCENARI,candidati=F1,coppie=F2,istogrammi={k:IS[k] for k in('margine','quota')},prova=comandi(oggi,IS,fase['fase'],True),svolte=av,prompt=pr,consigli=cons,condizioni=pronti(arch['verifica'],cons,test,fase),
        sintesi=[V.sintesi(arch['verifica'],1),V.sintesi(arch['verifica'],2)],test=test,risultato={r['candidat_id']:float(r['score']) for r in csv.DictReader(S.PRIMO.open(encoding='utf-8'))} if S.PRIMO.exists() else None,archivio=arch),parola));print(f"pannello riservato: {len(av)} avvisi, {len(cons)} consigli, {len(arch['verifica'])} valori verificati, {RIS.stat().st_size//1024} KB")
def imposta(f):
    """cambia la fase pubblica: la usa il flusso quando si preme il pulsante del pannello"""
    if f not in('1','2'):raise SystemExit('La fase si sceglie tra 1 e 2; la 3 scatta con il risultato del primo turno.')
    o=leggi(D/'fase.json',{});o['fase']=int(f);(D/'fase.json').write_text(json.dumps(o)+'\n',encoding='utf-8',newline='\n');print('fase pubblica:',f)
def cambia():
    """nuova chiave: vecchia in MODELLO_CHIAVE, nuova in MODELLO_CHIAVE_NUOVA"""
    v,n=(os.environ.get(k,'').strip() for k in('MODELLO_CHIAVE','MODELLO_CHIAVE_NUOVA'))
    if len(n)<MINIMA:raise SystemExit(f'La nuova chiave deve avere almeno {MINIMA} caratteri.')
    scrivi(RIS,cifra(decifra(leggi(RIS,None),v),n));print('chiave cambiata')
if __name__=='__main__':imposta(sys.argv[-1]) if '--fase' in sys.argv else cambia() if '--cambia' in sys.argv else main()
