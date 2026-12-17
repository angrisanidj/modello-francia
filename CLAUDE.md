# modello-francia
Modello previsionale per le elezioni francesi 2027. Autore: Daniele Angrisani. Testi e commenti in italiano.

## Stato
- Pronto: raccolta e verifica dei sondaggi (`scripts/`, `.github/workflows/sondaggi.yml`), controllo incrociato con Wikipedia (punto 1: in `aggiorna.py`, differenze in `dati/wikipedia.csv`), media del primo turno con effetto istituto (punto 2: `scripts/media.py`, 4 scenari con Le Pen o Bardella; riferimento: `ampia`), simulazione del primo turno e coppie al ballottaggio (punto 3: `scripts/simula.py`, tarata sugli errori delle presidenziali 2002-2022 raccolti da `scripts/storico.py`), secondo turno (punto 4: `scripts/secondo.py`, usato da `simula.py`), test retrospettivo delle presidenziali (punto 5: `simula.py --taratura`), pagina pubblica a fasi (`index.html`) e pannello riservato cifrato (`riservato/`), entrambi alimentati da `scripts/pubblica.py`.
- Da fare, in quest'ordine: 7) modulo legislative (577 collegi), con il suo test sul 2024.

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
- Le probabilita' di `simula.py` vanno in `cache/simulazione/`, fuori da git: il repository e' pubblico, non spostarle in `dati/` prima del test retrospettivo.
- Dopo ogni modifica a `media.py`, `simula.py` o `secondo.py`: `python3 scripts/simula.py --taratura` (poco piu' di un minuto) rifa' taratura e test, ogni elezione con la taratura delle altre quattro. Condizioni per pubblicare: forchette al 90% che contengono il risultato almeno nell'85% dei casi; punteggio migliore della previsione semplice. Al 17 dicembre 2026: 86% al primo turno e 100% al secondo (troppo larghe); coppia -1,18 contro -1,67, vincitore -0,50 contro -0,93; errore tipico al primo turno 4,15 punti contro 4,48 della sola media.
- Il modello e' dinamico: si stringe con i giorni che mancano, pesa di piu' i sondaggi recenti e tiene l'archivio in `evoluzione.csv`. Dopo il primo turno scrivere il risultato in `dati/primo_turno_2027.csv` (candidat_id,score).
- Correzioni sistematiche (stimate in `--taratura`, salvate in `dati/taratura.json`): ballottaggio, 2,8 punti in meno al RN (2002, 2017, 2022: sondaggi 3-4 punti troppo alti); primo turno, spinta a Melenchon e freno ai socialisti, che svanisce vicino al voto. Si reggono su tre elezioni: va detto quando si pubblica.
- Una modifica entra solo se migliora le elezioni escluse dal calcolo, mai perche' descrive meglio quelle gia' viste. Provate e scartate: correzione dell'estrema destra al primo turno, tendenza recente, ritorno verso la media, legami tra candidati della stessa area. Media piu' reattiva: provata sui sondaggi nuovi, aiuta troppo poco.
- Se Bardella torna a essere sondato o diventa il candidato, gli scenari di `media.py` vanno rivisti: oggi si ricava da Le Pen.
- `dati/storico.csv` viene da Wikipedia e non e' verificato sulle schede: serve solo alla taratura e al test retrospettivo.

## Fasi e pannello riservato
- Fase in `dati/fase.json`, la cambia Daniele: 1 = medie, sondaggi sui ballottaggi e probabilita' di passare il turno; 2 = anche la previsione del primo turno, solo quando il modello e' confermato dai sondaggi nuovi; 3 = previsione del ballottaggio, scatta da sola con `dati/primo_turno_2027.csv`.
- Scelta di Daniele (17 dicembre 2026): il codice del modello sta nel repository pubblico. Chi lo esegue puo' quindi ricavare anche la previsione riservata; segreta deve restare solo la chiave.
- In `dati/pubblico.json` entra solo cio' che la fase permette: mai mettere il resto nella pagina "nascosto". `pubblica.py` non stampa probabilita', perche' i registri di Actions sono pubblici.
- `riservato/dati.json` e' cifrato con la chiave della variabile `MODELLO_CHIAVE` (almeno 16 caratteri). La chiave la sceglie e la inserisce Daniele: mai scriverla in un file del repository o chiederla in chat. Contiene l'archivio delle previsioni: chiave persa = archivio perso. Per cambiarla: `pubblica.py --cambia`.
- `verifica.py` confronta ogni sondaggio nuovo con cio' che il modello si aspettava prima di vederlo; le righe gia' scritte non si ricalcolano. `consigli.py` propone modifiche a regole, senza applicarle.
- Il pulsante del pannello avvia il flusso `sondaggi.yml` con la fase scelta. Serve il segreto `MODELLO_TOKEN`: permesso GitHub limitato a questo repository, solo "Actions: write", con scadenza. Senza, il pannello mostra il link alla pagina di GitHub.
- Segnali di svolta (`svolta.py`): confronto tra oggi e la previsione di 30 giorni fa; sul passato 5 segnali utili su 8. Non cambiano i numeri. Il pannello prepara la richiesta per Claude, gia' compilata con i dati del giorno.
- Simulazioni: un milione per scenario (250 mila per i comandi della pagina, 200 mila per la ricostruzione), uno scenario per processo. Numeri uguali a parita' di simulazioni. Aumentarle toglie solo l'oscillazione casuale, gia' di circa 0,1 punti con 200 mila: non rende la previsione piu' precisa.
- Schede dei sondaggi in `index.html`: ogni ipotesi va nello scenario che la descrive (Attal o Retailleau insieme a Lisnard e Philippe = offerta ampia), il resto in «Altre ipotesi»; i ballottaggi hanno la loro scheda.
- Comandi «Metti alla prova la previsione» (pubblici, come nel modello Israele): scenari gia' calcolati da `simula.alla_prova`, un candidato alla volta piu' l'ampiezza dell'errore. Partono da zero e non cambiano mai la previsione. In fase 1 e 2 il file pubblico contiene solo le probabilita' di passare; `vince` solo nel pannello. In fase 3 si sposta la quota del ballottaggio.
- Istogrammi: in fase 1 solo i punti dalla soglia per il ballottaggio, mai le percentuali di voto; le quote del ballottaggio solo in fase 3.
- Al 17 dicembre 2026: 88% dei valori nei margini al 90%, errore 1,66 punti contro 1,79 di una media semplice. Lisnard pero' esce in media 2,3 punti sopra l'attesa negli ultimi 8 sondaggi: da sistemare prima della fase 2.

## Prove
Su Windows: `python` al posto di `python3`, e serve il `pdftotext` di Poppler (quello incluso in Git e' Xpdf: lo script lo rifiuta).
`python3 scripts/aggiorna.py --da-zero` ricalcola tutto da capo (qualche minuto). Al 16 dicembre 2026: 67 sondaggi, 427 ipotesi, 402 verificate da un ambiente senza accesso a odoxa.fr (su GitHub di piu').
Dati derivati da Sondax/Wikipedia: CC BY-SA 4.0, citare "Sondax, d'apres Wikipedia".
