"""Consigli sul modello, a regole: ognuno dice cosa si vede, perche' conta e che cosa farei. Non cambiano nulla da soli. Lo usa pubblica.py.

livello: intervento (da sistemare prima di mostrare altro), attenzione (da tenere d'occhio), bene."""
import collections as C,csv,datetime as dt
import numpy as np,media as M,simula as S,verifica as V
NOMI={'le-pen':'Le Pen','bardella':'Bardella','melenchon':'Mélenchon','lisnard':'Lisnard','glucksmann':'Glucksmann','philippe':'Philippe','zemmour':'Zemmour','retailleau':'Retailleau','attal':'Attal','roussel':'Roussel','dupont-aignan':'Dupont-Aignan','arthaud':'Arthaud','villepin':'Villepin','riner':'Riner','tondelier':'Tondelier','hollande':'Hollande','faure':'Faure','knafo':'Knafo','lagarde':'Lagarde','darmanin':'Darmanin','lecornu':'Lecornu','royal':'Royal','bertrand':'Bertrand','guedj':'Guedj','maurel':'Maurel','le-maire':'Le Maire','rn-generico':'Candidato RN','ruffin':'Ruffin'}
SCENARI={'ampia':'Candidature multiple','lisnard-philippe':'Lisnard e Philippe','solo-lisnard':'Solo Lisnard','solo-philippe':'Solo Philippe'}
def nome(c):return NOMI.get(c,c.replace('-',' ').title())
def it(x,d=1):return f'{x:.{d}f}'.replace('.',',')
def quota(n):return ("l'" if n in(8,11) or 80<=n<90 else 'il ')+f'{n}%'
def giorno(d):return f"{d.day} {'gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre'.split()[d.month-1]}"
def con(p,d):return ({'al':"all'",'del':"dell'",'il':"l'"}[p] if d.day in(8,11) else p+' ')+giorno(d)   # il 25 aprile, l'11 aprile

def consiglia(oggi,ver,F1,F2,evo,test,fase,tar=None):
    """[dict(livello, titolo, perche, proposta)]"""
    out=[];ag=lambda l,t,p,q='':out.append(dict(livello=l,titolo=t,perche=p,proposta=q));s1,s2=V.sintesi(ver,1),V.sintesi(ver,2)
    P=[p for p in M.carica(M.D/'sondaggi.csv') if p['al']<=oggi];rec=[p for p in P if (oggi-p['al']).days<=30]
    # 1. i sondaggi nuovi cadono nei margini?
    for s,n in((s1,'primo turno'),(s2,'ballottaggi')):
        if not s or s['valori']<20:continue
        x=f"Su {s['valori']} valori in {s['sondaggi']} sondaggi nuovi, {quota(s['copertura'])} è caduto nei margini al 90%. Errore tipico {it(s['errore'],2)} punti, contro {it(s['errore_media5'],2)} della media degli ultimi cinque sondaggi."
        if s['copertura']<80:ag('intervento',f'Margini troppo stretti ({n})',x,'Allargare l\'errore residuo della media (EXT in media.py) e rifare il test retrospettivo.')
        elif s['errore']>s['errore_media5']*1.03:ag('attenzione',f'Una media semplice fa meglio ({n})',x,'Provare un effetto istituto più debole (TIPICI in media.py).')
        else:ag('bene',f'I sondaggi nuovi confermano il modello ({n})',x)
    # 2. un candidato e' sempre sopra o sotto l'attesa
    per=C.defaultdict(list)
    for r in ver:
        if r[3]==1 and r[6]>=5 and (oggi-dt.date.fromisoformat(r[2])).days<=45:per[r[4]].append(r)
    for c,v in per.items():
        v=v[-8:]
        if len(v)<5:continue
        d=float(np.mean([r[5]-r[6] for r in v]));z=float(np.mean([(r[5]-r[6])/((r[8]-r[7])/3.29) for r in v]))*len(v)**.5
        if abs(d)>=1 and abs(z)>=2.5:
            x=f"Negli ultimi {len(v)} sondaggi è uscito in media {it(abs(d))} punti {'sopra' if d>0 else 'sotto'} l'attesa: la media {'insegue la salita' if d>0 else 'scende in ritardo'}. Nei margini {sum(r[7]<=r[5]<=r[8] for r in v)} su {len(v)}."
            # conta se il ritardo c'e' ancora oggi: la media, vista la salita, di solito l'ha gia' recuperato
            u=float(np.mean([r[5] for r in v[-5:]]));ora=next((float(r[5]) for r in F1 if r[0]==fase.get('riferimento','ampia') and r[1]==M.CANDIDATO_RN and r[4]==c),u);resta=abs(u-ora)>=1.5 and (u>ora)==(d>0)
            ag('intervento' if abs(d)>=2 and resta else 'attenzione',f"{nome(c)} {'sottostimato' if d>0 else 'sopravvalutato'} dalla media" if resta else f"{nome(c)}: la media ha inseguito i sondaggi",x+f" Oggi la media è a {it(ora)}, gli ultimi cinque sondaggi stanno in media a {it(u)}: il ritardo {'resta' if resta else 'è recuperato'}.",('Guardare i sondaggi uno per uno prima di mostrare altro. ' if resta else '')+'Nei calcoli non cambierei nulla: una media che segue il ritmo di crescita prevede meglio il sondaggio successivo, ma non il voto (provata il 17 dicembre 2026 sulle cinque elezioni passate).')
    if s1 and s1['errore_reattivo'] and s1['errore_reattivo']<.95*s1['errore']:ag('attenzione','La media più reattiva sta andando meglio',f"Errore {it(s1['errore_reattivo'],2)} contro {it(s1['errore'],2)} su tutti i candidati.",'Adottarla (TIPICI in media.py) se il test retrospettivo non peggiora.')
    # 3. offerta: chi manca, chi e' sparito, quale scenario e' il piu' sondato
    sond=C.defaultdict(list)
    for p in rec:
        for c in {c for h in p['ip'] for c in h['y']}:sond[c].append(float(np.mean([h['y'][c] for h in p['ip'] if c in h['y']])))
    tutti={c for s in M.SCENARI.values() for c in s}
    for c,v in sond.items():
        if c not in tutti and c not in('bardella','le-pen','rn-generico') and len(v)>=2 and np.mean(v)>=2:ag('intervento' if np.mean(v)>=5 else 'attenzione',f'{nome(c)} è sondato ma non è negli scenari',f"Compare in {len(v)} sondaggi degli ultimi 30 giorni, in media al {it(np.mean(v))}%.",'Decidere se aggiungerlo a uno scenario in testa a media.py.')
    if len(rec)>=5:
        for c in sorted(tutti-set(sond)-{'bardella'}):ag('attenzione',f'{nome(c)} non è più sondato',f'Nessuno dei {len(rec)} sondaggi degli ultimi 30 giorni lo comprende.','Se si è ritirato, toglierlo dagli scenari.')
        q=C.Counter()
        for p in rec:
            for h in p['ip']:
                cd={c for c in('lisnard','philippe','retailleau','attal') if c in h['y']};q['solo-lisnard' if cd=={'lisnard'} else 'solo-philippe' if cd=={'philippe'} else 'lisnard-philippe' if cd=={'lisnard','philippe'} else 'ampia' if len(cd)>=3 else 'altre offerte']+=1
        k,n=q.most_common(1)[0];tot=sum(q.values());rif=fase.get('riferimento','ampia')
        if k!=rif and k in SCENARI and n>=.4*tot:ag('attenzione',f'Lo scenario più sondato è ora «{SCENARI[k]}»',f'{n} ipotesi su {tot} negli ultimi 30 giorni; il riferimento attuale è «{SCENARI[rif]}».','Valutare se cambiare lo scenario mostrato per primo (riferimento in dati/fase.json).')
    # 4. Bardella
    b=[p['al'] for p in P if any('bardella' in h['y'] for h in p['ip'])];nb=sum((oggi-x).days<=30 for x in b)
    if M.CANDIDATO_RN=='bardella':
        if M.rn_misurato(P,oggi)!='bardella':ag('attenzione','Bardella è ancora ricavato da Le Pen',f'Servono {M.DIRETTI} sondaggi su di lui negli ultimi 60 giorni, ora sono {sum((oggi-x).days<=60 for x in b)}.','Nessuna modifica: il passaggio ai sondaggi diretti è automatico.')
    elif nb>=2:ag('attenzione','Bardella è di nuovo sondato',f'{nb} sondaggi negli ultimi 30 giorni.',"Se Le Pen è esclusa o si ritira, scrivere \"candidato_rn\": \"bardella\" in dati/fase.json: il modello passa a lui, e ai sondaggi diretti appena sono abbastanza.")
    elif b and (oggi-max(b)).days>60:ag('attenzione','Bardella è ricavato, non misurato',f"L'ultimo sondaggio con Bardella al primo turno è {con('del',max(b))}: i suoi numeri vengono da Le Pen più una differenza misurata allora.",'Nessuna modifica possibile senza sondaggi nuovi. Va scritto accanto ai suoi numeri.')
    # 4b. scenari che i sondaggi nuovi non provano piu'
    f=M.fermi(P,oggi)
    if f:ag('intervento','Scenari fermi: '+', '.join(SCENARI.get(k,k) for k in f),'I sondaggi nuovi non provano più queste liste di candidati, quindi i loro numeri non si aggiornano. '+'; '.join(f"{SCENARI.get(k,k)}: ultimo sondaggio usato {con('del',dt.date.fromisoformat(u))}" if u else SCENARI.get(k,k)+': nessun sondaggio' for k,u in f.items())+'.','Togliere chi si è ritirato dagli scenari in testa a media.py. La pagina intanto lo segnala.')
    # 5. coppie importanti senza sondaggi recenti
    cop=C.defaultdict(set);al={}
    for r in csv.DictReader((M.D/'sondaggi.csv').open(encoding='utf-8')):
        if r['tour']=='2' and r['stato']=='verificato' and dt.date.fromisoformat(r['terrain_fin'])<=oggi:cop[r['sondage_id'],r['configuration']].add(r['candidat_id']);al[r['sondage_id'],r['configuration']]=dt.date.fromisoformat(r['terrain_fin'])
    vis={frozenset(v):max(al[q] for q in cop if cop[q]==v) for v in cop.values()}
    for r in F2:
        if r[0]==fase.get('riferimento','ampia') and r[1]==M.CANDIDATO_RN and float(r[5])>=4:
            u=vis.get(frozenset(r[3:5]))
            if not u or (oggi-u).days>45:ag('attenzione',f'Ballottaggio {nome(r[3])}-{nome(r[4])} poco coperto',f"Ha il {float(r[5]):.0f}% di probabilità, ma "+(f"l'ultimo sondaggio è {con('del',u)}." if u else 'nessun istituto lo ha mai sondato.'),'Margini già allargati: basta aspettare sondaggi nuovi.')
    # 6. salti improvvisi
    k=fase.get('riferimento','ampia');date=sorted({r[2] for r in evo if r[0]==k});prima=[d for d in date if 5<=(oggi-dt.date.fromisoformat(d)).days<=10]
    if prima:
        a={r[4]:float(r[11]) for r in evo if r[0]==k and r[1]==M.CANDIDATO_RN and r[2]==prima[-1]}
        for r in F1:
            if r[0]==k and r[1]==M.CANDIDATO_RN and abs(float(r[11])-a.get(r[4],0))>=8:ag('attenzione',f"{nome(r[4])}: probabilità di passare {'salita' if float(r[11])>a.get(r[4],0) else 'scesa'} in una settimana",f"Da {a.get(r[4],0):.0f}% a {float(r[11]):.0f}%.",'Controllare i sondaggi della settimana prima di commentarla.')
    # 7. dati
    att={r['sondage_id']:r for r in csv.DictReader((M.D/'sondaggi.csv').open(encoding='utf-8')) if r['stato'] not in('verificato','esclusa') and (oggi-dt.date.fromisoformat(r['terrain_fin'])).days>14}
    if att:ag('attenzione',('Un sondaggio aspetta' if len(att)==1 else f'{len(att)} sondaggi aspettano')+' una verifica da più di due settimane',', '.join(sorted(att)),'Guardare il messaggio dei casi aperti su GitHub: finché la verifica manca, il modello non li usa.')
    if P and (oggi-P[-1]['al']).days>14:ag('intervento','Nessun sondaggio verificato da più di due settimane',f"L'ultimo è {con('del',P[-1]['al'])}.",'Controllare che la raccolta su GitHub funzioni.')
    # 8. calendario
    g=(S.VOTO27-oggi).days
    if 0<g<=45 and not fase.get('lista_ufficiale'):ag('intervento','Serve la lista ufficiale dei candidati',f'Mancano {g} giorni al voto.','Appena il Consiglio costituzionale la pubblica: lasciare un solo scenario in media.py e mettere lista_ufficiale a true in dati/fase.json.')
    if g<0 and not (M.D/'primo_turno_2027.csv').exists():ag('intervento','Inserire il risultato del primo turno','Il voto c\'è stato, ma il modello sta ancora simulando il primo turno.','Scrivere dati/primo_turno_2027.csv (candidat_id,score).')
    # 9. limiti noti
    if test:
        if test['copertura']['1']['90']<85 or test['punteggi']['cm']<=test['punteggi']['cs'] or test['punteggi']['vm']<=test['punteggi']['vs']:ag('intervento','Il test retrospettivo non è superato',f"Forchette al 90%: {test['copertura']['1']['90']}%.",'Non pubblicare altre previsioni finché non si corregge.')
        u=test.get('ultimi');F=test.get('fasce')
        if u:ag('attenzione' if u['pari'] else 'intervento',f"Una media degli ultimi {u['sondaggi']} sondaggi {'fa quasi lo stesso' if u['pari'] else 'fa meglio'}",f"Con la stessa stima dell'errore, sulla coppia ottiene {it(u['coppia'],2)} contro {it(test['punteggi']['cm'],2)} del modello; sul vincitore {it(u['vincitore'],2)} contro {it(test['punteggi']['vm'],2)}; errore tipico {it(u['errore'],2)} punti contro {it(test['errore'][1],2)}.",'Differenze dentro il rumore: non sostenere che la media del modello indovina meglio i finalisti.' if u['pari'] else 'Rivedere la media del modello prima di pubblicare altre previsioni.')
        if F and F['8-20']<85:ag('attenzione',"Forchette strette tra l'8 e il 20%",f"Sul passato quelle al 90% hanno contenuto il risultato {F['8-20']} volte su cento tra l'8 e il 20% nei sondaggi, {F['20+']} sopra il 20%.",'Dichiararlo prima di attivare la fase 2. Allargarle in quella fascia è stato provato sulle elezioni straniere e non aiuta.')
        if test['copertura']['2']['90']>=98:ag('attenzione','Secondo turno: forchette forse larghe',f"Nel test quelle al 90% hanno contenuto il risultato nel {test['copertura']['2']['90']}% dei casi, ma le elezioni sono solo quattro: può essere un caso.",'Non le restringerei: quattro elezioni non bastano a dirlo.')
        e=test.get('per_elezione')
        if e:
            a=min(e,key=lambda x:e[x]['copertura']);v=[x for x in e.values()];s=lambda k,z:sum(x[k] for x in z)/len(z);z=[x for q,x in e.items() if q!='2002']
            ag('attenzione','Il test sul passato è una prova debole',f"Sono cinque elezioni. Le forchette al 90% hanno contenuto il risultato {test['copertura']['1']['90']} volte su cento, ma nel {a} solo {e[a]['copertura']}. Sul vincitore il vantaggio sulla previsione semplice si riduce molto senza il 2002: {it(s('vm',z),2)} contro {it(s('vs',z),2)}, invece di {it(test['punteggi']['vm'],2)} contro {it(test['punteggi']['vs'],2)}.",'Nessuna modifica: va detto quando si pubblica.')
    if tar:
        ag('attenzione','Correzione sul RN al ballottaggio: si regge su tre casi',f"Nel 2002, 2017 e 2022 i sondaggi lo davano in media 3-4 punti troppo alto. Il modello gliene toglie {it(-tar['rn'])}.",'Se i sondaggi dopo il primo turno mostrano un quadro diverso, va ridiscussa.')
        h=tar['giorni'];g=min(h,key=lambda x:abs(x-(S.VOTO27-oggi).days));s=tar['sinistra']['radicale'][h.index(g)]
        if s>=.02:ag('attenzione','La spinta a Mélenchon pesa molto',f"Nel 2012, 2017 e 2022 a mesi dal voto i sondaggi lo sottovalutavano. Il modello gli aggiunge circa {it(100*((.18**.5+s)**2-.18))} punti, partendo dal 18%.",'Sono tre campagne dello stesso candidato, e questa volta parte più in alto: da dichiarare quando si pubblica.')
    return sorted(out,key=lambda x:('intervento','attenzione','bene').index(x['livello']))

def pronti(ver,cons,test,fase):
    """condizioni per passare dalla fase 1 (solo chi passa il turno) alla fase 2 (previsione del primo turno)"""
    s=V.sintesi(ver,1) or dict(sondaggi=0,copertura=0,errore=9,errore_media5=0);t=test or dict(copertura={'1':{'90':0}},punteggi=dict(cm=0,cs=0))
    x=[(t['copertura']['1']['90']>=85 and t['punteggi']['cm']>t['punteggi']['cs'],f"Test sulle elezioni passate superato (forchette al 90%: {t['copertura']['1']['90']}%, minimo 85%)"),
       (bool(t.get('ultimi',{}).get('pari')),f"Non peggio di una media degli ultimi {t.get('ultimi',{}).get('sondaggi',5)} sondaggi, entro il margine del caso"),
       (s['sondaggi']>=40,f"Almeno 40 sondaggi nuovi confrontati (ora {s['sondaggi']})"),(85<=s['copertura']<=98,f"Sondaggi nuovi nei margini al 90% tra l'85 e il 98% dei casi (ora {s['copertura']}%)"),
       (s['errore']<s['errore_media5'],f"Errore minore di una media semplice ({it(s['errore'],2)} contro {it(s['errore_media5'],2)})"),
       (not any(c['livello']=='intervento' for c in cons),'Nessun intervento aperto tra i consigli')]
    return [dict(ok=bool(a),testo=b) for a,b in x]
