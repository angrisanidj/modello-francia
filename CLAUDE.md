# modello-francia
Modello previsionale per le elezioni francesi 2027. Autore: Daniele Angrisani. Testi e commenti in italiano.

## Stato
- Pronto: raccolta e verifica dei sondaggi (`scripts/`, `.github/workflows/sondaggi.yml`), controllo incrociato con Wikipedia (punto 1: in `aggiorna.py`, differenze in `dati/wikipedia.csv`), media del primo turno con effetto istituto (punto 2: `scripts/media.py`, 4 scenari con Le Pen o Bardella; riferimento: `ampia`), pagina provvisoria (`index.html`).
- Da fare, in quest'ordine: 3) simulazione del primo turno e coppie al ballottaggio; 4) secondo turno; 5) test retrospettivo; 6) pagina definitiva; 7) modulo legislative (577 collegi).

## Regole sui dati
- Sondax segnala, la scheda della Commission des sondages (o il rapporto dell'istituto) decide. L'accordo tra Sondax e Wikipedia non e' una prova: il primo deriva dalla seconda.
- Nel modello entrano solo le righe con `stato = verificato`. Chi non ha la scheda resta "in attesa".
- Il peso di un sondaggio usa `base_reale`, mai `echantillon`. Le basi `stimata` e `calcolata` sono meno affidabili.
- "<1%" e' registrato come 0,5 (convenzione): normalizzare a 100 nel modello.
- Un ballottaggio non trovato nei documenti non si scarta mai in automatico: va in "da controllare".
- Le ipotesi di uno stesso sondaggio condividono il campione: non contarle come sondaggi indipendenti.
- `dati/correzioni.csv` contiene decisioni di Daniele: non modificarlo senza che lo chieda.

## Scelte sul modello
- Servono scenari separati per offerta politica, in particolare con e senza Le Pen (attesa la decisione della Cassazione).
- Il doppio turno va scritto da zero. Nelle legislative le desistenze sono una variabile esplicita e le forchette devono essere larghe.
- Nessuna probabilita' va pubblicata prima del test retrospettivo (2017, 2022 e, per le legislative, 2024). Ogni modifica ai calcoli deve superarlo.
- I margini di `dati/medie.csv` riguardano la media dei sondaggi, non il risultato del voto. Gli scenari si cambiano in testa a `media.py`; vanno rivisti con la lista ufficiale dei candidati.

## Prove
Su Windows: `python` al posto di `python3`, e serve il `pdftotext` di Poppler (quello incluso in Git e' Xpdf: lo script lo rifiuta).
`python3 scripts/aggiorna.py --da-zero` ricalcola tutto da capo (qualche minuto). Al 16 dicembre 2026: 67 sondaggi, 427 ipotesi, 402 verificate da un ambiente senza accesso a odoxa.fr (su GitHub di piu').
Dati derivati da Sondax/Wikipedia: CC BY-SA 4.0, citare "Sondax, d'apres Wikipedia".
