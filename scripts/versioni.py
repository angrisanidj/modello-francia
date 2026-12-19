#!/usr/bin/env python3
"""Scrive nelle pagine la versione di ogni file js e css, e delle immagini per i social (pagina.js?v=1a2b3c4d), ricavata dal suo contenuto.
GitHub Pages lascia i file dieci minuti nella memoria del browser: senza versione, subito dopo un caricamento una pagina nuova
puo' usare file vecchi e restare senza numeri (successo il 17 dicembre 2026). Da lanciare dopo ogni modifica a js, css o html.
Ogni pagina ha anche <meta name="versione">, l'impronta della pagina stessa: comune.js la confronta con quella sul server e, se e' diversa,
ricarica la pagina una volta (l'HTML resta dieci minuti nella memoria del browser, e ricaricando si vuole sempre l'ultima versione).
  versioni.py             aggiorna le pagine
  versioni.py --controlla esce con errore se una pagina non e' aggiornata"""
import hashlib,re,sys
from pathlib import Path
RAD=Path(__file__).resolve().parent.parent;vecchie=[]
for p in ('index.html','candidati.html','test.html','risultati.html','riservato/index.html'):
    f=RAD/p;t=f.read_text(encoding='utf-8')
    def v(m):
        h=hashlib.sha256((f.parent/m[2]).read_bytes().replace(b'\r\n',b'\n')).hexdigest()[:8];return f'{m[1]}{m[2]}?v={h}"'
    n=re.sub(r'((?:<script src|<link rel="stylesheet" href)=")((?:\.\./)?\w+\.(?:js|css))(?:\?v=\w+)?"',v,t)
    def im(m):                                                                   # immagine per i social: indirizzo nuovo = niente copia vecchia
        h=hashlib.sha256((RAD/'immagini'/m[2]).read_bytes()).hexdigest()[:8];return f'{m[1]}{m[2]}?v={h}"'
    n=re.sub(r'(og:image" content="https://[^"]*/immagini/)([\w-]+\.png)(?:\?v=\w+)?"',im,n)
    senza=re.sub(r'<meta name="versione" content="\w*">','',n)                   # impronta della pagina senza il suo stesso numero
    h=hashlib.sha256(senza.encode()).hexdigest()[:8];m=f'<meta name="versione" content="{h}">'
    n=senza.replace('<meta charset="utf-8">','<meta charset="utf-8">'+m,1)
    if m not in n:raise SystemExit(f'{p}: manca <meta charset="utf-8">')
    if n!=t:
        vecchie.append(p)
        if '--controlla' not in sys.argv:f.write_text(n,encoding='utf-8',newline='\n')
if '--controlla' in sys.argv and vecchie:sys.exit('versioni da aggiornare (python3 scripts/versioni.py): '+', '.join(vecchie))
print('versioni aggiornate: '+', '.join(vecchie) if vecchie else 'versioni gia\' a posto')
