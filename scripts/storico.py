#!/usr/bin/env python3
"""Sondaggi del primo e del secondo turno delle presidenziali 2002-2022 e risultati, da Wikipedia in francese -> dati/storico.csv.

Servono a misurare quanto sbagliano i sondaggi francesi a una certa distanza dal voto, e al test retrospettivo.
Non sono verificati sulle schede della Commission des sondages: e' un dato statistico d'insieme, non una fonte per il singolo sondaggio.
Si lancia a mano: le pagine non cambiano quasi piu'. Le ipotesi che non sommano a circa 100 si scartano e si elencano.
Correzioni del 18 dicembre 2026 (controllo riga per riga con le pagine in inglese):
- la pagina francese del 2012 si ferma al 17 aprile; i sondaggi mancanti degli ultimi dieci giorni (9 nel 2012, 4 nel 2007, 2 nel 2017,
  piu' 6 ballottaggi) stanno in dati/storico_aggiunte.csv, presi dalle pagine inglesi «Opinion polling for the ANNO French presidential
  election»; non si aggiunge un'onda a rotazione che condivide il campione con un sondaggio gia' presente.
- le date non hanno lo stesso significato in tutti gli anni: 2002, 2017, 2022 (e 1981-1995) sono le date di rilevazione, 2007 e 2012 quasi
  sempre quelle di pubblicazione. Un sondaggio si conta noto dal giorno dopo la fine della rilevazione (RITARDO, mediana misurata nel
  2007 e nel 2012), cosi' il test non usa sondaggi prima che fossero pubblicati.
- fino al 2002 (legge del 19 luglio 1977) era vietato pubblicare sondaggi nella settimana prima del voto: per 1981-1995 simula.carica
  ignora quelli che sarebbero usciti dopo il sabato di otto giorni prima (5 sondaggi di storico_vecchie.csv); dal 2002 il divieto
  riguarda solo la vigilia e il giorno del voto, gia' fuori dal test (che arriva a 2 giorni).
Fonte: Wikipedia, CC BY-SA 4.0."""
import collections as C,csv,datetime as dt,json,re,sys
from urllib.parse import quote
from aggiorna import D,K,MESI,Tabelle,curl,griglia,na
VOTO={2002:dt.date(2002,4,21),2007:dt.date(2007,4,22),2012:dt.date(2012,4,22),2017:dt.date(2017,4,23),2022:dt.date(2022,4,10)}
RITARDO={2002:1,2017:1,2022:1,1981:1,1988:1,1995:1}                      # giorni tra fine rilevazione e pubblicazione (vedi sopra)
VOTO2={2002:dt.date(2002,5,5),2007:dt.date(2007,5,6),2012:dt.date(2012,5,6),2017:dt.date(2017,5,7),2022:dt.date(2022,4,24)}
URL="https://fr.wikipedia.org/w/api.php?action=parse&prop=text%7Crevid&redirects=1&format=json&formatversion=2&page="
ISTITUTI=[('ifop','Ifop'),('ipsos','Ipsos'),('sofres','Sofres'),('kantar','Sofres'),('harris','Harris'),('opinion ?way','OpinionWay'),('bva','BVA'),('csa','CSA'),('elabe','Elabe'),('odoxa','Odoxa'),('lh2','LH2'),('cluster','Cluster17')]
MM='|'.join(MESI)

class Pagina(Tabelle):
    """come Tabelle, con la didascalia: nel 2017 il mese sta solo li'"""
    def __init__(s):super().__init__();s.did=None;s.didascalie={}
    def handle_starttag(s,t,a):
        super().handle_starttag(t,a)
        if t=='caption' and s.tab:s.did=len(s.tab)-1;s.didascalie[s.did]=''
    def handle_endtag(s,t):
        super().handle_endtag(t)
        if t=='caption':s.did=None
    def handle_data(s,d):
        if s.did is not None:s.didascalie[s.did]+=d
        else:super().handle_data(d)
def cognome(x):
    """'Jean-Luc Melenchon (LFI)' -> melenchon; 'M. Le Pen' -> le-pen"""
    p=[w for w in re.sub(r'\([^)]*\)?',' ',na(x).replace('|',' ')).split() if '.' not in w]
    if len(p)>1 and p[0] not in('le','de','du'):p=p[1:]
    return re.sub('[^a-z]+','-',' '.join(p)).strip('-')
def periodo(x,anno,mese):
    """tutte le forme usate: '30 mars', '17 et 18 avril', 'du 28 fevrier au 2 mars', 'du 17 au 19' (mese dalla didascalia)"""
    x=re.sub(r'\b1er\b','1',na(x).replace('|',' '));x=re.sub(r'\bavr\.','avril',x);a=re.findall(r'\b(20\d\d|1999)\b',x);x=re.sub(r'\b(20\d\d|1999)\b',' ',x)
    g=[(int(n),MESI[m] if m else None) for n,m in re.findall(rf'\b(\d{{1,2}})\b(?:\s*({MM}))?',x)]
    if not g:return None
    g=[g[0],g[-1]];fine=g[1][1] or mese;inizio=g[0][1] or (fine if g[0][0]<=g[1][0] or not fine else (fine-2)%12+1)
    y=int(a[-1]) if a else anno
    if not(fine and inizio and y):return None
    try:return dt.date(y-(inizio>fine),inizio,g[0][0]),dt.date(y,fine,g[1][0])
    except ValueError:return None
def punteggi(x,colonna):
    """una cella puo' dire chi e' il candidato ('24 %|Aubry') o contenerne due ('1,5 %|Joly|6,5 %|Hulot')"""
    out={}
    for m,v,nome in re.findall(r'(<|‹|&lt;)?\s*(\d{1,2}(?:[.,]\d+)?)\s*%?([^\d<%]*)',x.replace('\xa0',' ')):
        n=cognome(nome.replace('|',' ')) if re.search('[A-Za-z]{3}',nome) else colonna
        if n:out[n]=float(v.replace(',','.'))/(2 if m else 1)                     # "<0,5" vale 0,25
    return out
def leggi(anno):
    f=K/f'storico-{anno}.json';K.mkdir(exist_ok=True)
    if not f.exists() or '"error"' in f.read_text(encoding='utf-8')[:200]:curl(URL+quote(f"Liste de sondages sur l'élection présidentielle française de {anno}"),f)
    p=Pagina();j=json.loads(f.read_text(encoding='utf-8'))['parse'];p.feed(j['text']);R={1:{},2:{}};out=[];scarti=[]
    for n,(titoli,righe) in enumerate(p.tab):
        tour=1 if titoli and 'remier tour' in titoli[0] else 2 if titoli and 'econd tour' in titoli[0] and 'Reports' not in titoli[-1] else 0
        if not tour:continue
        G=griglia(righe);cima=next((i for i,g in enumerate(G) if any(c and c['th'] and re.search('sondeur|institut',na(c['x'])) for c in g)),None)
        if cima is None:continue
        did=na(p.didascalie.get(n,''));contesto=[did]+[na(t) for t in titoli[::-1]]
        y=next((int(re.findall(r'\b(?:20\d\d|1999)\b',t)[-1]) for t in contesto if re.search(r'\b(?:20\d\d|1999)\b',t)),anno)
        mm=re.findall(MM,did);mese=MESI[mm[0]] if len(mm)==1 else None
        capi=G[cima];sotto=G[cima+1];col={};ix={}
        for i,c in enumerate(capi):
            t=na(c['x']) if c else ''
            for k,rx in(('ist','sondeur|institut'),('data','^dates?'),('n','echantillon')):
                if re.search(rx,t):ix.setdefault(k,i)                             # 'Indecis (echantillon)' viene dopo il campione
        for i,c in enumerate(sotto):
            if not c or not c['th'] or i in ix.values() or re.search('abstention|indecis',na(c['x'])):continue
            col[i]='' if re.search(r'candidat|^autres?',na(c['x'])) else cognome(c['x'])
        for g in G[cima+2:]:
            g=g+[None]*(max(list(col)+list(ix.values()))+1-len(g))
            ist=g[ix['ist']];d=g[ix['data']]
            if not ist or not d or ist is d or not ist['x'].strip():continue
            y_={}
            for i,nome in col.items():
                if g[i] and g[i] is not ist:y_.update({k:v for k,v in punteggi(g[i]['x'],nome).items() if k not in y_ or v})
            if (len(y_)<5 if tour==1 else len(y_)!=2) or re.match(r'1 ?(er)? ?tour',na(ist['x']).strip()):continue
            if re.search('resultat',na(ist['x'])):R[tour]=y_;continue
            pr=periodo(d['x'],y,mese);i=next((b for a,b in ISTITUTI if re.search(a,na(ist['x']))),re.sub(r'\s*\|.*','',ist['x']).strip())
            nn=re.sub(r'\D','',(g[ix['n']]['x'] if 'n' in ix and g[ix['n']] else ''));tot=sum(y_.values());riga=(f'{tour} turno',i,d['x'].strip(),y,round(tot,1))
            if not pr or not 96<=tot<=104 or pr[1]>=(VOTO,VOTO2)[tour-1][anno] or pr[0]>pr[1] or (pr[1]-pr[0]).days>25:scarti.append(riga);continue
            out.append((tour,i,*pr,nn,y_))
    return R,out,scarti,j['revid']

def main():
    righe=[]
    for anno in VOTO:
        R,out,scarti,rev=leggi(anno);ids=C.OrderedDict();conta=C.Counter()
        for k in(1,2):
            for c,x in R[k].items():righe.append([anno,k,f'risultato-{anno}','Risultato',(VOTO,VOTO2)[k-1][anno],(VOTO,VOTO2)[k-1][anno],'',1,c,f'{x:g}'])
        for tour,i,a,b,n,y in out:
            k=(tour,i,a,b,n)
            if k not in ids:
                s=f'{i.lower()}-{b}'+('-t2' if tour==2 else '');conta[s]+=1;ids[k]=[s+(f'-{conta[s]}' if conta[s]>1 else ''),[]]
            if y in ids[k][1]:continue
            ids[k][1].append(y)
            for c,x in y.items():righe.append([anno,tour,ids[k][0],i,a,b,n,len(ids[k][1]),c,f'{x:g}'])
        for k in(1,2):
            z=[v for q,v in ids.items() if q[0]==k];print(f"{anno}, turno {k} (revisione {rev}): {len(z)} sondaggi, {sum(len(v[1]) for v in z)} ipotesi; risultato {' '.join(f'{c} {x:g}' for c,x in sorted(R[k].items(),key=lambda x:-x[1])[:4])}, somma {sum(R[k].values()):.2f}")
        for s in scarti:print('   scartata:',*s)
    with (D/'storico_aggiunte.csv').open(encoding='utf-8') as f:agg=list(csv.reader(f))[1:]
    print(f'aggiunti dalle pagine inglesi: {len({r[2] for r in agg})} sondaggi')
    righe+=agg
    with (D/'storico.csv').open('w',newline='',encoding='utf-8') as f:
        w=csv.writer(f);w.writerow('anno,tour,sondage_id,institut,terrain_debut,terrain_fin,echantillon,configuration,candidat_id,score'.split(','));w.writerows(righe)
if __name__=='__main__':main()
