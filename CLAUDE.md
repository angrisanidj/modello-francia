# modello-francia
Modello previsionale per le elezioni francesi 2027. Autore: Daniele Angrisani. Testi e commenti in italiano.

## Stato
- Pronto: raccolta e verifica dei sondaggi (`scripts/`, `.github/workflows/sondaggi.yml`), controllo incrociato con Wikipedia (punto 1: in `aggiorna.py`, differenze in `dati/wikipedia.csv`), media del primo turno con effetto istituto (punto 2: `scripts/media.py`, 4 scenari con Le Pen o Bardella; riferimento: `ampia`), simulazione del primo turno e coppie al ballottaggio (punto 3: `scripts/simula.py`, tarata sugli errori delle presidenziali 2002-2022 raccolti da `scripts/storico.py`), secondo turno (punto 4: `scripts/secondo.py`, usato da `simula.py`), test retrospettivo delle presidenziali (punto 5: `simula.py --taratura`), pagina pubblica a fasi (`index.html`, `pagina.js`, `pagina.css`; parti comuni al pannello in `comune.js` e `comune.css`) e pannello riservato cifrato (`riservato/`), entrambi alimentati da `scripts/pubblica.py`.
- Sospeso (scelta di Daniele, 17 dicembre 2026): 7) modulo legislative (577 collegi), con il suo test sul 2024. Non c'e' una data: l'Assemblea scade nel 2029 e si voterebbe prima solo con uno scioglimento, 20-40 giorni dopo il decreto. Riprenderlo quando c'e' una data.
- Prossimo, gia' deciso da Daniele (17 dicembre 2026), da fare prima del 18 aprile 2027: recupero automatico del risultato del primo turno e seconda pagina sui risultati, sul modello di quella della Spagna.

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
- Correzioni sistematiche (stimate in `--taratura`, salvate in `dati/taratura.json`): ballottaggio, 2,8 punti in meno al RN (2002, 2017, 2022: sondaggi 3-4 punti troppo alti); primo turno, spinta a Melenchon e freno ai socialisti, che svanisce vicino al voto. Si reggono su tre elezioni: va detto quando si pubblica. La spinta a Melenchon decide quasi da sola il secondo posto (senza, al 17 dicembre 2026, 49 invece di 69): `pubblico.json` contiene i valori senza correzione (`senza`); la pagina li mostra con l'interruttore «Con la correzione / Senza», che cambia solo il grafico delle probabilita' e mai la previsione.
- Una modifica entra solo se migliora le elezioni escluse dal calcolo, mai perche' descrive meglio quelle gia' viste. Provate e scartate: correzione dell'estrema destra al primo turno, tendenza recente, ritorno verso la media, legami tra candidati della stessa area. Media piu' reattiva: provata sui sondaggi nuovi, aiuta troppo poco. Media che segue il ritmo di crescita (caso Lisnard, 17 dicembre 2026): prevede meglio il sondaggio successivo in tutte e cinque le elezioni (errore 1,31 -> 1,29; Lisnard 2,39 -> 2,23), ma non il voto (coppia -1,18 -> -1,20, errore 4,15 -> 4,17). Piu' incertezza sulla spinta a Melenchon, o spinta ridotta: nessun guadagno.
- Se Bardella torna a essere sondato o diventa il candidato, gli scenari di `media.py` vanno rivisti: oggi si ricava da Le Pen.
- `dati/storico.csv` viene da Wikipedia e non e' verificato sulle schede: serve solo alla taratura e al test retrospettivo.

## Fasi e pannello riservato
- Fase in `dati/fase.json`, la cambia Daniele: 1 = medie, sondaggi sui ballottaggi e probabilita' di passare il turno; 2 = anche la previsione del primo turno, solo quando il modello e' confermato dai sondaggi nuovi; 3 = previsione del ballottaggio, scatta da sola con `dati/primo_turno_2027.csv`.
- Scelta di Daniele (17 dicembre 2026): il codice del modello sta nel repository pubblico. Chi lo esegue puo' quindi ricavare anche la previsione riservata; segreta deve restare solo la chiave.
- In `dati/pubblico.json` entra solo cio' che la fase permette: mai mettere il resto nella pagina "nascosto". `pubblica.py` non stampa probabilita', perche' i registri di Actions sono pubblici.
- `riservato/dati.json` e' cifrato con la chiave della variabile `MODELLO_CHIAVE` (almeno 16 caratteri). La chiave la sceglie e la inserisce Daniele: mai scriverla in un file del repository o chiederla in chat. Contiene l'archivio delle previsioni: chiave persa = archivio perso. Per cambiarla: `pubblica.py --cambia`.
- `verifica.py` confronta ogni sondaggio nuovo con cio' che il modello si aspettava prima di vederlo; le righe gia' scritte non si ricalcolano. `consigli.py` propone modifiche a regole, senza applicarle.
- Il pannello ricorda la chiave nel browser (scelta di Daniele, 17 dicembre 2026): in IndexedDB resta un oggetto non estraibile, mai il testo della chiave. Si cancella con i dati del sito o con il pulsante nel pannello.
- Il pulsante del pannello avvia il flusso `sondaggi.yml` con la fase scelta. Serve il segreto `MODELLO_TOKEN`: permesso GitHub limitato a questo repository, solo "Actions: write", con scadenza. Senza, il pannello mostra il link alla pagina di GitHub.
- Segnali di svolta (`svolta.py`): confronto tra oggi e la previsione di 30 giorni fa; sul passato 5 segnali utili su 8. Non cambiano i numeri. Il pannello prepara la richiesta per Claude, gia' compilata con i dati del giorno.
- Simulazioni: un milione per scenario (250 mila per i comandi della pagina, 200 mila per la ricostruzione), uno scenario per processo. Numeri uguali a parita' di simulazioni. Aumentarle toglie solo l'oscillazione casuale, gia' di circa 0,1 punti con 200 mila: non rende la previsione piu' precisa.
- Schede dei sondaggi in `index.html`: ogni ipotesi va nello scenario che la descrive (Attal o Retailleau insieme a Lisnard e Philippe = offerta ampia), il resto in «Altre ipotesi»; i ballottaggi hanno la loro scheda.
- Comandi «Metti alla prova la previsione» (pubblici, come nel modello Israele): scenari gia' calcolati da `simula.alla_prova`, un candidato alla volta piu' l'ampiezza dell'errore. Partono da zero e non cambiano mai la previsione. In fase 1 e 2 il file pubblico contiene solo le probabilita' di passare; `vince` solo nel pannello. In fase 3 si sposta la quota del ballottaggio.
- Istogrammi: in fase 1 solo i punti dalla soglia per il ballottaggio, mai le percentuali di voto; le quote del ballottaggio solo in fase 3.
- Lisnard: lo scarto (+2,3 punti in media su 8 sondaggi) era il ritardo normale di una media dietro a chi sale in fretta, e si sta chiudendo. Il consiglio e' «da sistemare» solo se il ritardo c'e' ancora oggi (ultimi 5 sondaggi contro media attuale).
- Il test sul passato e' una prova debole, e va detto: cinque elezioni, forchette al 90% giuste in media nell'86% dei casi ma nel 2022 nel 60%; senza il 2002 il vantaggio sul vincitore scende da 0,43 a 0,12. Non restringere le forchette del secondo turno: quattro elezioni non bastano.
- Elezioni vecchie (`scripts/prova_lunga.py`, `dati/storico_vecchie.csv`: 1981, 1988, 1995, quasi solo Sofres, solo primo turno): esame su elezioni mai viste, non entrano nella taratura. Forchette al 90% giuste nel 98% dei casi. Ritarare su otto elezioni non cambia le cinque recenti (coppia -1,18).
- Che cosa aiuta a indovinare la coppia (prove del 17 dicembre 2026 su otto elezioni, punteggio piu' alto = meglio): conta soprattutto il tempo, i primi due della media erano quelli giusti in 3 elezioni su 7 a 120 giorni e in 7 su 8 a 30. Provate: voto utile (-1,06 -> -1,09), ritorno verso la media, freno al favorito (nessun guadagno), tendenza recente (-1,06 -> -1,02, meglio in 5 elezioni su 8 ma in 1 o 2 delle cinque recenti: dentro il rumore, non adottata). La correzione sulla sinistra riduce l'errore sulle percentuali (4,20 -> 4,04) ma non aiuta sulla coppia (-1,03 -> -1,06), e nel 1981 e 1995 i socialisti erano sottostimati, non sopravvalutati.
- Fase 0, automatica: si e' votato e manca `dati/primo_turno_2027.csv`, oppure il ballottaggio c'e' gia' stato. Nessuna previsione pubblica. Il file del risultato viene controllato (nomi, somma, colonne): un errore ferma tutto con un messaggio.
- Segnali e confronti nel tempo valgono solo tra previsioni con la stessa lista di candidati (`offerte` nell'archivio). `storia` in `pubblico.json` si ricostruisce da sola se cambiano gli scenari.

## Pagina e immagini
- Stile della stessa famiglia del modello Germania: solo tema scuro, striscia tricolore, Newsreader e Source Sans 3. Il pannello non carica nulla da altri siti, nemmeno i caratteri.
- Sfondo blu notte (scelta di Daniele, 17 dicembre 2026). I colori stanno nelle variabili di `comune.css`; fuori dalle variabili restano solo `.card`, `.rimando`, la sfumatura di `body` e `theme-color`: cambiarli insieme. Gli effetti al passaggio del mouse vanno dentro `@media(hover:hover)`, altrimenti sul telefono restano accesi dopo il tocco.
- Pagina `candidati.html` (`candidati.js`, `candidati.css`, dati in `dati/candidati.json`): data e video dell'annuncio, programma su quattro temi uguali per tutti, ritirati, non dichiarati. Ogni frase ha una fonte aperta e controllata; senza fonte resta vuoto, mai riempire. Dopo aver riletto una scheda aggiornare il suo `rivisto`. Frasi descrittive, senza giudizi.
- Aggiornamento dei candidati: `scripts/candidati.py`, ogni giorno da `.github/workflows/candidati.yml`. Confronta l'elenco aperto di 2027etmoi (data.gouv.fr) e Wikipedia: lo stato di un candidato cambia da solo solo se concordano, con un testo fisso. I programmi non si riscrivono mai in automatico: proposte cambiate, riletture oltre 45 giorni e link rotti (lunedi') aprono un avviso `candidati` con il testo da dare a Claude; la risposta incollata come commento da Daniele aggiorna la pagina. Una fonte che cambia forma ferma lo script e lascia la pagina com'era.
- Cinque candidati hanno un colore fisso (`COL` in `comune.js`), gli altri sono grigi e sempre con il nome accanto.
- `immagini/`: foto e loghi da Wikimedia Commons, solo con licenza libera o pubblico dominio. Autori e licenze in fondo a `index.html`: ogni immagine nuova va aggiunta li' e in `PARTITI`. Villepin senza logo (autore ignoto). Chi non ha la foto ha le iniziali. `anteprima.png` (social) non contiene numeri, cosi' non invecchia.
- Filtri dei sondaggi (istituto, candidato, periodo): valgono in tutte le schede, e il numero accanto a ogni scheda conta le ipotesi rimaste.
- Salva immagine: il PNG nasce nel browser dai grafici della pagina. «Chiedi un secondo parere» manda solo numeri gia' pubblici.

## Flusso su GitHub
- `salva.sh` fa commit e push riprovando se il ramo e' cambiato. Correzioni e cambio di fase si salvano subito, prima della raccolta. Se la raccolta fallisce la pagina si aggiorna con i dati gia' verificati e il giro risulta fallito alla fine.
- Azioni fissate al commit, pacchetti in `requirements.txt`. `aggiorna.py` scarica solo da indirizzi https.

## Prove
Su Windows: `python` al posto di `python3`, e serve il `pdftotext` di Poppler (quello incluso in Git e' Xpdf: lo script lo rifiuta).
`python3 scripts/aggiorna.py --da-zero` ricalcola tutto da capo (qualche minuto). Al 16 dicembre 2026: 67 sondaggi, 427 ipotesi, 402 verificate da un ambiente senza accesso a odoxa.fr (su GitHub di piu').
Dati derivati da Sondax/Wikipedia: CC BY-SA 4.0, citare "Sondax, d'apres Wikipedia".
