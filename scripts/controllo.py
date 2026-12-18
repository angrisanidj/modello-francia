#!/usr/bin/env python3
"""Controllo dei casi aperti con Claude, nel flusso dei sondaggi (job `controllo` di sondaggi.yml).

    python3 scripts/controllo.py prepara CARTELLA [commenti.txt]   documenti dei casi nuovi, richiesta.md e domini.txt
    python3 scripts/controllo.py schema                            forma della risposta di Claude
    python3 scripts/controllo.py commento CARTELLA risposta.json   commento.md da pubblicare nell'avviso

Claude propone soltanto: il commento lo scrive il bot del flusso, e applica.py registra solo i commenti di Daniele.
Un caso gia' controllato (stessi punteggi) non si ricontrolla: lo ricorda il segno nascosto in testa ai commenti."""
import hashlib,html,json,re,sys
from pathlib import Path
from urllib.parse import urlparse
Q=Path(__file__).resolve().parent.parent;sys.path.insert(0,str(Q/'scripts'))
import aggiorna as A,applica,avviso
for x in(sys.stdout,sys.stderr):x.reconfigure(encoding='utf-8')
# l'agente puo' aprire pagine web solo su questi siti, piu' quelli dei documenti dei casi
SITI=['commission-des-sondages.fr','ifop.com','elabe.fr','harris-interactive.fr','toluna.com','ipsos.com','odoxa.fr','opinion-way.com','cluster17.com','veriangroup.com','yougov.com']
SEGNO=re.compile(r'<!-- controllo: (.*?) -->')
SCHEMA=dict(type='object',required=['spiegazione','righe'],properties=dict(
    spiegazione=dict(type='array',items=dict(type='string'),description='una voce per caso: che cosa dice il documento e dove (documento e pagina)'),
    righe=dict(type='array',items=dict(type='string'),description='una riga per ipotesi, nel formato richiesto')))
PREMESSA='''Lavori da solo, senza nessuno a cui chiedere: alla fine Daniele rilegge le tue prove prima di registrare qualcosa.
I documenti indicati per ogni caso sono gia' scaricati come testo nella cartella documenti/, una sottocartella per sondaggio: la prima riga di ogni file e' l'indirizzo da cui viene. Leggili con Read e Grep (cerca i cognomi in minuscolo e senza accenti, poi leggi la tabella intorno). I PDF sono convertiti con pdftotext -layout: le colonne di una tabella possono essere spostate, controlla che ogni numero stia sotto il candidato giusto.
Se i documenti non bastano puoi cercare in rete (WebSearch) e aprire pagine (WebFetch) solo sui siti della Commission des sondages e degli istituti.
Rispondi con il JSON richiesto: in "spiegazione" una voce per caso, in "righe" le righe del blocco finale, senza il blocco di codice.

'''
def chiave(c):return f"{c['id']}/{c['ipotesi']}/"+hashlib.sha1(json.dumps(c['punteggi'],sort_keys=True).encode()).hexdigest()[:8]
def casi():return json.loads((Q/'dati/casi.json').read_text(encoding='utf-8'))
def nuovi(commenti=''):
    visti={k for m in SEGNO.findall(commenti) for k in m.split()}
    return [c for c in casi() if chiave(c) not in visti]
def pagina(url):
    """testo di una pagina dell'istituto, per gli articoli che riportano i numeri"""
    f=A.K/(hashlib.sha1(url.encode()).hexdigest()[:16]+'.html')
    if not f.exists() and not A.curl(url,f):return ''
    t=f.read_text(encoding='utf-8',errors='replace');t=re.sub(r'(?is)<(script|style)\b.*?</\1>',' ',t)
    return re.sub(r'[ \t]+',' ',re.sub(r'\s*\n\s*','\n',html.unescape(re.sub(r'<[^>]+>','\n',t)))).strip()[:200_000]
def documenti(url):
    """[(indirizzo, testo)] per un documento: un PDF, oppure una pagina e i PDF a cui rimanda"""
    righe,f=A.testo(url)
    if f:return [(url,f.with_suffix('.txt').read_text(encoding='utf-8',errors='replace'))]
    out=[(url,pagina(url))] if not url.lower().endswith('.pdf') else []
    for u in A.rapporto(url):
        if u!=url and(f:=A.testo(u)[1]):out.append((u,f.with_suffix('.txt').read_text(encoding='utf-8',errors='replace')))
    return [(u,t) for u,t in out if t.strip()]
def prepara(cartella,commenti=''):
    N=nuovi(commenti);c=Path(cartella)
    if not N:print('nessun caso nuovo da controllare');return
    siti=set(SITI)
    for k,v in avviso.gruppi(N).items():
        d=c/'documenti'/k;d.mkdir(parents=True,exist_ok=True);i=0;scritti=set()
        for u in dict.fromkeys(x for y in v for x in y['documenti']):
            siti.add(urlparse(u).hostname or '')
            for uu,t in documenti(u):
                if uu in scritti:continue   # un PDF citato sia da solo sia dalla pagina dell'istituto
                scritti.add(uu);i+=1;(d/f'{i:02d}.txt').write_text(f'Fonte: {uu}\n\n{t}',encoding='utf-8',newline='\n')
        print(f'{k}: {len(v)} ipotesi, {i} documenti')
    siti={s.removeprefix('www.') for s in siti if s}
    (c/'domini.txt').write_text(''.join(f'{s}\nwww.{s}\n' for s in sorted(siti)),encoding='utf-8',newline='\n')
    (c/'richiesta.md').write_text(PREMESSA+avviso.ISTR+avviso.elenco(N),encoding='utf-8',newline='\n')
    (c/'casi.json').write_text(json.dumps(N,ensure_ascii=False),encoding='utf-8',newline='\n')
def leggi_risposta(f):
    j=json.loads(Path(f).read_text(encoding='utf-8'))
    if isinstance(j,dict) and 'structured_output' in j:j=j['structured_output']
    elif isinstance(j,dict) and 'righe' not in j:raise SystemExit(f"risposta di Claude senza dati: {str(j.get('result',j))[:300]}")
    return j
def commento(cartella,risposta):
    c=Path(cartella);N=json.loads((c/'casi.json').read_text(encoding='utf-8'));j=leggi_risposta(risposta)
    no_ping=lambda s:re.sub(r'@(?=\w)','@​',s)   # nessuna menzione a persone da testo scritto leggendo documenti esterni
    righe=[no_ping(r.strip().strip('`').strip()) for r in j.get('righe',[]) if r.strip()]
    ok,no=applica.leggi('\n'.join(righe),N)
    fatti={(m[1],m[2]) for r in righe if(m:=re.match(r'^([a-z0-9-]+-\d{4}-\d{2}-\d{2}) \| ([12]\|\d+) \|',r))}
    segnati=[chiave(x) for x in N if(x['id'],x['ipotesi']) in fatti];manca=[x for x in N if(x['id'],x['ipotesi']) not in fatti]
    dubbi=sum(' | dubbio' in r for r in righe);sp=j.get('spiegazione','')
    sp='\n'.join(f'- {x.strip()}' for x in sp if x.strip()) if isinstance(sp,list) else sp.strip()
    t=f'<!-- controllo: {" ".join(segnati)} -->\n**Controllo automatico di Claude** su {len(N)} ipotesi nuove: {len(ok)} proposte di correzione o conferma, {dubbi} {'dubbio' if dubbi==1 else 'dubbi'}.\n'
    t+='È solo una proposta, non viene registrata. Se le prove ti convincono, copia il blocco (anche solo le righe giuste) in un tuo commento a questo avviso.\n\n'
    t+=no_ping(sp)+'\n\n```text\n'+'\n'.join(righe)+'\n```\n'
    if no:t+='\n**Righe che il sistema non accetterebbe:**\n'+''.join(f'- {p}: `{r[:150]}`\n' for r,p in no)
    if manca:t+='\n**Ipotesi senza risposta** (si ricontrollano al prossimo giro):\n'+''.join(f"- {x['id']} {x['ipotesi']}\n" for x in manca)
    (c/'commento.md').write_text(t,encoding='utf-8',newline='\n');print(f'commento: {len(ok)} righe valide, {len(no)} scartate, {len(manca)} senza risposta')
if __name__=='__main__':
    a=sys.argv[1:]
    if a[:1]==['prepara']:prepara(a[1],Path(a[2]).read_text(encoding='utf-8') if len(a)>2 and Path(a[2]).exists() else '')
    elif a[:1]==['schema']:print(json.dumps(SCHEMA))
    elif a[:1]==['commento']:commento(a[1],a[2])
    else:raise SystemExit(__doc__)
