#!/usr/bin/env python3
"""Avvisi di svolta: i sondaggi si stanno allontanando da cio' che il modello prevedeva? E il prompt per chiedere un'analisi a Claude.
Lo usa pubblica.py; `python scripts/svolta.py` ripete la prova sulle elezioni passate (dati/errori_storici.csv).

Tre avvisi, sempre confrontando oggi con circa 30 giorni fa (cio' che si sapeva allora, non la media ricalcolata dopo):
  rincorsa    chi e' fuori dal ballottaggio ha recuperato almeno RECUPERO punti sulla soglia e ne dista al massimo DISTANZA
  forchetta   la media si e' mossa in un mese piu' di quanto il modello, una volta su due, si aspettava da allora fino al voto
  ribaltone   in un ballottaggio i sondaggi dell'ultimo mese danno avanti l'altro candidato
Un avviso non cambia i numeri: dice dove guardare. Prolungare la tendenza in automatico non migliora le previsioni passate."""
import collections as C,csv,datetime as dt
import numpy as np,media as M,simula as SI
RECUPERO,DISTANZA,MINIMO=3.,10.,8.
PRECEDENTI="""Precedenti (distanza dalla soglia del ballottaggio, stessa regola applicata alle presidenziali 2002-2022):
- segnali utili, cioè candidati poi qualificati o arrivati entro 3 punti: Le Pen 2002 (solo negli ultimi 15 giorni), Macron 2017 (da 95 giorni prima), Mélenchon 2017 e 2022, Fillon 2017 alla vigilia;
- falsi allarmi: Bayrou 2007 (arrivato a 7 punti dalla soglia), Hamon 2017 (a 15 punti, dopo la spinta delle primarie), Zemmour 2022 (a 16 punti).
Circa due segnali di rincorsa su cinque erano quindi falsi allarmi.
Per i candidati che si muovono più del previsto: in 13 casi su 16 al voto il movimento è stato confermato nella direzione; è rientrato per Laguiller 2002, Hamon 2017 e Pécresse 2022."""

def soglia(m,c):
    """punti che mancano a c per raggiungere il secondo posto tra gli altri (negativo: e' qualificato)"""
    return sorted((v for k,v in m.items() if k!=c),reverse=True)[1]-m[c]
def rincorse(ora,prima):
    """[(candidato, distanza di allora, distanza di oggi)]"""
    z=[(c,soglia(prima,c),soglia(ora,c)) for c in ora if c in prima and ora[c]>=MINIMO and len(ora)>2 and len(prima)>2]
    return [(c,a,b) for c,a,b in z if 0<b<=DISTANZA and a-b>=RECUPERO]

def fa_un_mese(evo,rif,oggi):
    """righe dell'archivio piu' vicine a 30 giorni fa, tra 23 e 37"""
    d=[x for x in {r[2] for r in evo if r[0]==rif and r[1]==M.CANDIDATO_RN} if 23<=(oggi-dt.date.fromisoformat(x)).days<=37]
    if not d:return None,[]
    g=min(d,key=lambda x:abs((oggi-dt.date.fromisoformat(x)).days-30));return g,[r for r in evo if r[0]==rif and r[1]==M.CANDIDATO_RN and r[2]==g]
def svolte(oggi,F1,evo,ball,rif,nome,it,giorno):
    """[dict(tipo, chi, titolo, testo)]"""
    out=[];g,v=fa_un_mese(evo,rif,oggi);qui=[r for r in F1 if r[0]==rif and r[1]==M.CANDIDATO_RN]
    if v:
        quando=giorno(dt.date.fromisoformat(g));ora={r[4]:float(r[5]) for r in qui};prima={r[4]:float(r[5]) for r in v}
        for c,a,b in rincorse(ora,prima):
            out.append(dict(tipo='rincorsa',chi=c,titolo=f'{nome(c)} si avvicina al ballottaggio',testo=f"Nella media dei sondaggi era a {it(a)} punti dalla soglia il {quando}, oggi è a {it(b)}."))
        for r in v:
            c=r[4];sp=float(r[5])-float(r[8]);lo,hi=max(0.,float(r[7])+sp),float(r[9])+sp   # la previsione contiene le correzioni: si riporta sulla media di allora
            if c in ora and max(ora[c],prima[c])>=5 and not lo<=ora[c]<=hi:
                su=ora[c]>hi;out.append(dict(tipo='forchetta',chi=c,titolo=f"{nome(c)} si muove più del previsto",testo=f"Il {quando} era al {it(prima[c])}% nella media dei sondaggi, oggi è al {it(ora[c])}%. Il modello si aspettava di restare tra {it(lo)} e {it(hi)} fino al voto, una volta su due."))
    for b in ball:
        z=lambda da,a:[q for d,_,q in b['sondaggi'] if da<=(oggi-dt.date.fromisoformat(d)).days<a];n,p=z(0,30),z(30,90)
        if len(n)>=2 and len(p)>=2 and (np.mean(n)-50)*(np.mean(p)-50)<0:
            w,x=(b['a'],b['b']) if np.mean(n)>50 else (b['b'],b['a']);q=lambda s:float(np.mean(s)) if w==b['a'] else 100-float(np.mean(s))
            out.append(dict(tipo='ribaltone',chi=w,titolo=f'Nei sondaggi sul ballottaggio {nome(w)} è passato avanti a {nome(x)}' if w not in('le-pen',) else f'Nei sondaggi sul ballottaggio {nome(w)} è di nuovo avanti a {nome(x)}',testo=f'Media dell\'ultimo mese {it(q(n))}%, nei due mesi prima {it(q(p))}%. Sono i sondaggi così come sono usciti, senza correzioni.'))
    return out

def prompt(oggi,giorni,F1,F2,evo,ver,ball,avvisi,cons,tar,test,rif,scenario,nome,it,giorno,sondaggi):
    """testo completo da incollare in Claude, con i dati del giorno"""
    tab=lambda testa,righe:'\n'.join([' | '.join(testa),' | '.join('---' for _ in testa),*(' | '.join(map(str,r)) for r in righe)])
    qui=[r for r in F1 if r[0]==rif and r[1]==M.CANDIDATO_RN and float(r[5])>=2];ids=[r[4] for r in qui][:7]
    date=sorted({r[2] for r in evo if r[0]==rif and r[1]==M.CANDIDATO_RN and dt.date.fromisoformat(r[2])<=oggi});date=date[-28:] if len(date)<=10 else [d for i,d in enumerate(date[::-1]) if i%max(1,len(date)//10)==0][:10][::-1]
    st={(r[2],r[4]):r for r in evo if r[0]==rif and r[1]==M.CANDIDATO_RN};S=C.defaultdict(list)
    for r in ver:
        if r[3]==1 and r[6]>=5:S[r[4]].append(r)
    av='\n'.join(f"- {a['titolo']}. {a['testo']}" for a in avvisi) or '- Nessun segnale attivo: dimmi comunque se nei dati vedi qualcosa che il modello non sta cogliendo.'
    return f"""Sei un analista elettorale esperto di sondaggi francesi e di modelli previsionali. Devi dirmi se sta succedendo qualcosa che il mio modello non coglie, e proporre una soluzione. Rispondi in italiano, in modo chiaro e senza gergo.

# Situazione, {giorno(oggi)} {oggi.year}
Presidenziali francesi: primo turno {giorno(SI.VOTO27)} {SI.VOTO27.year} (mancano {giorni} giorni), ballottaggio {giorno(SI.BALL27)}.
Scenario di riferimento: «{scenario}», con {nome(M.CANDIDATO_RN)} per il Rassemblement National.

# Segnali di svolta
{av}

# Come funziona il modello
- Media dei sondaggi verificati, più peso ai recenti, corretta per l'effetto istituto.
- Simulazione del voto con errori grandi quanto quelli dei sondaggi alla stessa distanza dal voto nelle presidenziali 2002-2022.
- Correzioni GIÀ comprese nella previsione, da non applicare due volte: al primo turno una spinta a Mélenchon e un freno a Glucksmann, che svaniscono vicino al voto; al ballottaggio {it(-tar['rn'])} punti in meno al candidato RN.
- Errore tipico al primo turno nelle elezioni passate: {it(test['errore'][1],2)} punti. Le forchette al 90% hanno contenuto il risultato {test['copertura']['1']['90']} volte su cento.
- Già provate e scartate, perché peggiorano o non migliorano le elezioni escluse dal calcolo: prolungare la tendenza recente, ritorno verso la media, correzione dell'estrema destra al primo turno, media delle due versioni con e senza la spinta a Mélenchon, errore più ampio tra l'8 e il 20%, popolarità dei candidati (cote d'avenir Sofres). Una media più reattiva aiuta pochissimo.

# Previsione di oggi (primo turno, %)
{tab(['Candidato','Media sondaggi','Previsione','Forchetta 50%','Forchetta 90%','Passa il turno','Vince'],[[nome(r[4]),r[5],r[8],f'{r[7]}-{r[9]}',f'{r[6]}-{r[10]}',f'{float(r[11]):.0f}%',f'{float(r[13]):.0f}%'] for r in qui])}

# Come si è mossa la media dei sondaggi (tra parentesi la probabilità di passare il turno stimata quel giorno)
{tab(['Data',*map(nome,ids)],[[d,*[f"{st[d,c][5]} ({float(st[d,c][11]):.0f}%)" if (d,c) in st else '-' for c in ids]] for d in date])}

# Ultimi sondaggi del primo turno (%, ipotesi principale; base = intervistati su cui sono calcolate)
{tab(['Istituto','Fine rilevazione','Base',*map(nome,ids)],[[p['ist'],p['al'],p['base'],*[p['y'].get(c,'-') for c in ids]] for p in sondaggi])}

# Sondaggi nuovi contro previsione (scarto = uscito meno atteso, in punti)
{tab(['Candidato','Sondaggi','Scarto medio','Scarto negli ultimi 8','Nei margini al 90%'],[[nome(c),len(v),it(float(np.mean([r[5]-r[6] for r in v]))),it(float(np.mean([r[5]-r[6] for r in v[-8:]]))),f"{100*np.mean([r[7]<=r[5]<=r[8] for r in v]):.0f}%"] for c,v in sorted(S.items(),key=lambda x:-len(x[1])) if len(v)>=5])}

# Ballottaggi
{tab(['Sfida','Ultimi sondaggi (% del primo nome, dal più vecchio)'],[[f"{nome(b['a'])} - {nome(b['b'])}",', '.join(f"{q:g} ({i}, {d[5:]})" for d,i,q in b['sondaggi'][-6:])] for b in ball])}

Probabilità stimate dal modello:
{tab(['Sfida','Si verifica','Vince il primo nome, se si verifica'],[[f'{nome(r[3])} - {nome(r[4])}',f'{float(r[5]):.0f}%',f'{r[10]}%'] for r in F2 if r[0]==rif and r[1]==M.CANDIDATO_RN and float(r[5])>=3])}

# {PRECEDENTI}

# Cosa ti chiedo
1. Diagnosi. Per ogni segnale dimmi quale spiegazione regge meglio, con gli indizi nei dati: movimento vero dell'opinione; rumore o un solo istituto; offerta politica cambiata (ritiri, candidature, sentenze, accordi); effetto temporaneo (primarie, congresso, dibattito). Controlla se il movimento c'è in almeno tre istituti diversi e se regge confrontando ogni istituto con se stesso.
2. Notizie. Se puoi cercare sul web, verifica che cosa è successo nelle ultime settimane e cita fonte e data. Se non puoi, dillo. Non inventare fatti, sondaggi o citazioni.
3. Confronto con il passato. A quale precedente somiglia di più, e in cosa è diverso? Considera anche i falsi allarmi.
4. Proposta. Scegline una e spiega perché scarti le altre:
   A. non toccare nulla e aspettare, dicendo quali sondaggi servono per decidere;
   B. correzione a mano, solo se c'è un fatto che i sondaggi non possono ancora misurare: punti da aggiungere o togliere a ogni candidato (somma zero), forchetta di incertezza, data di scadenza;
   C. modifica al modello: quale regola cambia, quale errore passato risolve, come provarla sulle cinque elezioni escludendone una alla volta, quale risultato la boccerebbe.
5. Che cosa ti farebbe cambiare idea nelle prossime due settimane.

# Regole
- Distingui sempre fatti, stime e opinioni tue.
- Nel dubbio scegli A: sul passato circa due segnali di rincorsa su cinque erano falsi allarmi.
- Nessuna correzione oltre 3 punti per candidato senza un fatto preciso che la giustifichi.
- Non adattare la proposta a una singola elezione passata: cinque casi sono pochi.

Chiudi con questo riepilogo:
Scelta: A, B o C
Correzioni: candidato e punti, oppure nessuna
Incertezza: uguale, più larga o più stretta, e di quanto
Motivo: una frase
Scadenza o prossimo controllo: data
Fiducia nella proposta: bassa, media o alta
"""

def prova():
    """regola della rincorsa sulle elezioni passate, alle distanze di errori_storici.csv. La griglia e' larga: controllando
    ogni 5 giorni, come fatto il 17 dicembre 2026, si aggiungono Macron 2017, Melenchon 2022 e il falso allarme Zemmour 2022"""
    m=C.defaultdict(dict);R=C.defaultdict(dict);T=C.defaultdict(list)
    from secondo import D
    for r in csv.DictReader((D/'errori_storici.csv').open(encoding='utf-8')):
        a=int(r['anno']);R[a][r['candidat_id']]=float(r['risultato'])
        if r['media']:m[a,int(r['giorni'])][r['candidat_id']]=float(r['media'])
    for a in R:
        for h,p in((90,120),(75,105),(60,90),(45,75),(30,60),(15,45),(2,30)):
            for c,x,y in rincorse(m[a,h],m[a,p]):T[a,c].append((h,round(x,1),round(y,1)))
    for (a,c),v in sorted(T.items()):print(a,c,'avvisi a giorni dal voto (distanza prima, dopo):',v,'| al voto mancavano',round(soglia(R[a],c),1),'punti')
if __name__=='__main__':prova()
