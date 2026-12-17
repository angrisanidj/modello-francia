# modello-francia
Sondaggi verificati per le presidenziali francesi del 18 aprile e 2 maggio 2027.

- `scripts/aggiorna.py`: scarica i dati da Sondax e li confronta con le schede della Commission des sondages o con il rapporto dell'istituto
- `scripts/avviso.py`: prepara l'avviso con i casi aperti e il testo da incollare in Claude
- `scripts/applica.py`: registra le risposte date nei commenti all'avviso
- `dati/sondaggi.csv`: dati finali (usare solo `stato = verificato`); `dati/registro.csv`: correzioni automatiche; `dati/correzioni.csv`: decisioni manuali
- `dati/wikipedia.csv`: differenze tra i dati finali e la pagina di Wikipedia in francese; segnala soltanto, non cambia lo stato dei sondaggi
- `scripts/media.py` (richiede numpy): media del primo turno per scenario in `dati/medie.csv` ed effetti istituto in `dati/effetti_istituto.csv`; i margini riguardano la media dei sondaggi, non il risultato del voto

Fonte: [Sondax](https://sondax.fr), d'après Wikipédia, con correzioni dalle schede ufficiali. Dati in CC BY-SA 4.0.
