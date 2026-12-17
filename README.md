# modello-francia
Sondaggi verificati per le presidenziali francesi del 18 aprile e 2 maggio 2027.

- `scripts/aggiorna.py`: scarica i dati da Sondax e li confronta con le schede della Commission des sondages o con il rapporto dell'istituto
- `scripts/avviso.py`: prepara l'avviso con i casi aperti e il testo da incollare in Claude
- `scripts/applica.py`: registra le risposte date nei commenti all'avviso
- `dati/sondaggi.csv`: dati finali (usare solo `stato = verificato`); `dati/registro.csv`: correzioni automatiche; `dati/correzioni.csv`: decisioni manuali
- `dati/wikipedia.csv`: differenze tra i dati finali e la pagina di Wikipedia in francese; segnala soltanto, non cambia lo stato dei sondaggi
- `scripts/media.py` (richiede numpy): media del primo turno per scenario in `dati/medie.csv` ed effetti istituto in `dati/effetti_istituto.csv`; i margini riguardano la media dei sondaggi, non il risultato del voto
- `scripts/storico.py`: sondaggi dei due turni e risultati delle presidenziali 2002-2022 da Wikipedia, in `dati/storico.csv` (si lancia a mano).
- `scripts/simula.py` (con `secondo.py`): simulazione dei due turni con i sondaggi noti oggi. `--oggi AAAA-MM-GG` per una data passata, `--storia` per l'evoluzione. Con `--taratura` rimisura gli errori storici (`dati/errori_storici.csv`, `dati/taratura.json`) e rifa' la prova retrospettiva. Le uscite complete restano in `cache/`.
- `scripts/pubblica.py` (con `verifica.py` e `consigli.py`): prepara `dati/pubblico.json` per la pagina, con i soli dati previsti dalla fase in `dati/fase.json`, e il pannello cifrato in `riservato/`

Fonte: [Sondax](https://sondax.fr), d'après Wikipédia, con correzioni dalle schede ufficiali. Dati in CC BY-SA 4.0.
