#!/usr/bin/env python3
"""Immagini che i social mostrano accanto al link: immagini/anteprima.png (pagina principale) e anteprima-candidati.png.
Si rifanno a mano quando cambiano i testi o i candidati: serve Edge o Chrome, che qui gira senza finestra e con un profilo vuoto. Poi versioni.py."""
import json,shutil,subprocess,sys,tempfile,time
from pathlib import Path
RAD=Path(__file__).resolve().parent.parent
BROWSER=[r'C:\Program Files\Google\Chrome\Application\chrome.exe',r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',shutil.which('google-chrome') or '',shutil.which('chromium') or '']
b=next((x for x in BROWSER if x and Path(x).exists()),None) or sys.exit('Serve Edge o Chrome.')
D=json.loads((RAD/'dati/candidati.json').read_text(encoding='utf-8'));J=json.loads((RAD/'dati/pubblico.json').read_text(encoding='utf-8'));m=J.get('medie',{}).get(J['riferimento'],{})
DUE={'le-pen':'Le Pen','villepin':'Villepin'};nome=lambda c:DUE.get(c['id'],c['nome'].split(' ')[-1])
V=[[c['id'],nome(c)] for c in sorted(D['candidati'],key=lambda c:-m.get(c['id'],0)) if (RAD/f"immagini/{c['id']}.webp").exists()]
for pagina,volti,file in(('ballottaggio',V[:5],'anteprima.png'),('candidati',V[:14],'anteprima-candidati.png')):
    t=RAD/'scripts/anteprime.tmp.html';t.write_text((RAD/'scripts/anteprime.html').read_text(encoding='utf-8').replace('__DATI__',json.dumps(dict(pagina=pagina,volti=volti))),encoding='utf-8')
    f=RAD/'immagini'/file;prima=f.stat().st_mtime_ns if f.exists() else 0
    try:
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as prof:
            subprocess.run([b,'--headless=new','--disable-gpu','--hide-scrollbars','--allow-file-access-from-files','--force-device-scale-factor=1','--window-size=1200,630','--virtual-time-budget=8000',f'--user-data-dir={prof}',f"--screenshot={RAD/'immagini'/file}",t.as_uri()],check=True,capture_output=True,timeout=90)
            for _ in range(60):                                                 # su Windows il browser puo' tornare prima di aver scritto il file
                if f.exists() and f.stat().st_mtime_ns>prima:break
                time.sleep(.5)
            else:sys.exit(f'{file}: immagine non creata')
            time.sleep(1)
    finally:t.unlink()
    print(file,len(volti),'volti',(RAD/'immagini'/file).stat().st_size//1024,'KB')
