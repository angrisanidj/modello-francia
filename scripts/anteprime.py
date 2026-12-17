#!/usr/bin/env python3
"""Immagini che i social mostrano accanto al link: immagini/anteprima.png (pagina principale) e anteprima-candidati.png.
Gira ogni giorno dopo il controllo dei candidati e rifa' le immagini solo se e' cambiato qualcosa: chi e' in corsa, i cinque in testa,
una foto o il modello anteprime.html. L'impronta sta in immagini/anteprime.json. --rifai le rifa' comunque.
Se i caratteri non si scaricano o il browser non parte restano le immagini di prima. Serve Chrome o Edge, senza finestra e con un profilo vuoto."""
import hashlib,html,json,re,shutil,struct,subprocess,sys,tempfile,time,urllib.request
from pathlib import Path
RAD=Path(__file__).resolve().parent.parent;IMG=RAD/'immagini';NOTA=IMG/'anteprime.json'
BROWSER=[shutil.which('google-chrome'),shutil.which('chromium'),r'C:\Program Files\Google\Chrome\Application\chrome.exe',r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
legge=lambda f:json.loads(f.read_text(encoding='utf-8'));testo=lambda f:f.read_text(encoding='utf-8').replace('\r\n','\n')
def cognome(n):return re.sub(r'^de ','',n.split(' ',1)[-1])
def volti():
    """[id, cognome, iniziali se manca la foto], in ordine di media dei sondaggi"""
    J=legge(RAD/'dati/pubblico.json');m=J.get('medie',{}).get(J['riferimento'],{})
    return [[c['id'],cognome(c['nome']),'' if (IMG/f"{c['id']}.webp").exists() else ''.join(x[0] for x in re.split('[ -]',c['nome']))[:2]] for c in sorted(legge(RAD/'dati/candidati.json')['candidati'],key=lambda c:-m.get(c['id'],0))]
def impronta(V):
    """l'ordine non conta: due candidati vicini che si scambiano di posto non sono un motivo per rifare l'immagine"""
    h=hashlib.sha256((testo(RAD/'scripts/anteprime.html')+json.dumps([sorted(V),sorted(V[:5])])).encode())
    for i,_,s in sorted(V):
        if not s:h.update((IMG/f'{i}.webp').read_bytes())
    return h.hexdigest()[:16]
def fotografa(b,pagina,V,dove):
    t=RAD/'scripts/anteprime.tmp.html';t.write_text(testo(RAD/'scripts/anteprime.html').replace('__DATI__',json.dumps(dict(pagina=pagina,volti=V)).replace('<','\\u003c')),encoding='utf-8')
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
    V=volti();h=impronta(V)
    if '--rifai' not in sys.argv and NOTA.exists() and legge(NOTA).get('impronta')==h:print('immagini per i social: niente da rifare');return
    b=next((x for x in BROWSER if x and Path(x).exists()),None)
    if not b:sys.exit('immagini per i social: serve Chrome o Edge')
    css=html.unescape(re.search(r'href="(https://fonts[^"]+)"',testo(RAD/'scripts/anteprime.html'))[1]);urllib.request.urlopen(css,timeout=20).read()   # senza caratteri l'immagine verrebbe diversa: meglio fermarsi
    with tempfile.TemporaryDirectory() as d:                                    # prima tutte e due, poi si sostituiscono
        F=[('ballottaggio',V[:5],'anteprima.png'),('candidati',V[:20],'anteprima-candidati.png')]
        for p,v,f in F:fotografa(b,p,v,Path(d)/f)
        for _,_,f in F:shutil.copyfile(Path(d)/f,IMG/f)
    n=[c for _,c,_ in V[:5]];i=RAD/'index.html';t=testo(i)
    u=re.sub(r'(og:image:alt" content=")[^"]*',lambda m:m[1]+html.escape(f"Chi arriverà al ballottaggio in Francia? I volti di {', '.join(n[:-1])} e {n[-1]}"),t);i.write_text(u,encoding='utf-8',newline='\n')
    NOTA.write_text(json.dumps(dict(impronta=h))+'\n',encoding='utf-8',newline='\n');print(f'immagini per i social rifatte: {len(V)} candidati')
if __name__=='__main__':main()
