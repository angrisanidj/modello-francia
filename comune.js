// funzioni comuni alla pagina pubblica e al pannello
// sempre l'ultima versione: GitHub Pages lascia l'HTML dieci minuti nella memoria del browser. Si chiede la pagina al server
// (convalidando la copia in memoria) e, se il suo numero di versione (scripts/versioni.py) e' diverso, si ricarica una volta sola
(()=>{const m=document.querySelector('meta[name=versione]'),u=location.href.split('#')[0];if(!m||!/^https?:$/.test(location.protocol))return;
  fetch(u,{cache:'no-cache'}).then(r=>r.ok?r.text():'').then(t=>{const v=t.match(/<meta name="versione" content="(\w+)">/)?.[1];if(!v||v==m.content)return;
    try{const k='versione:'+location.pathname;if(sessionStorage[k]==v)return;sessionStorage[k]=v}catch{return}location.reload()}).catch(()=>{})})();
const COL={'le-pen':'--s1','bardella':'--s1','melenchon':'--s2','lisnard':'--s3','glucksmann':'--s4','philippe':'--s5'};
const colore=c=>`var(${COL[c]||'--alt'})`;                                     // chi non ha un colore suo e' grigio, sempre con il nome accanto
const TRATTO={philippe:'8 4',attal:'3 4'};                                       // linee tratteggiate: verde e rosa sono uguali per chi non distingue il rosso dal verde, e i grigi tra loro
const $=i=>document.getElementById(i),el=(t,x,c)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;if(c)e.className=c;return e};
const sv=(t,a,x)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',t);for(const k in a)e.setAttribute(k,a[k]);if(x!=null)e.textContent=x;return e};
const num=(x,d=1)=>Number(x).toLocaleString('it-IT',{minimumFractionDigits:d,maximumFractionDigits:d,useGrouping:'always'});const mil=x=>Number(x).toLocaleString('it-IT',{useGrouping:'always'});   // 'always': in italiano Intl non mette il punto nei numeri di quattro cifre (1414)
const gm=(d,o={day:'numeric',month:'short'})=>new Date(d+'T12:00').toLocaleDateString('it-IT',o).replace(/^1 /,'1º '),lungo=d=>gm(d,{day:'numeric',month:'long',year:'numeric'});
const pre=(p,d)=>/^(8|11) /.test(d)?({al:"all’",dal:"dall’",Dal:"Dall’",del:"dell’",il:"l’"})[p]+d:p+' '+d;        // al 7, all'8
const pct=x=>x<1?'<1%':x>99?'>99%':Math.round(x)+'%';
// le date del voto stanno in dati/calendario.json: qui si riscrivono quelle dei testi, con l'articolo che le precede (il 25, l'11)
const dateVoto=c=>c&&document.querySelectorAll('[data-cal]').forEach(e=>{
  const d=e.textContent=gm(c[e.dataset.cal],e.dataset.cal=='primo'?{day:'numeric',month:'long',year:'numeric'}:{day:'numeric',month:'long'}),p=e.previousSibling;
  if(p?.nodeType==3)p.data=p.data.replace(/(del |dell’|il |l’)$/,x=>pre(x[0]=='d'?'del':'il',d).slice(0,-d.length))});
const larga=box=>Math.max(260,Math.min(1080,box.clientWidth||880));
function tabella(box,testa,righe,classe){
  const t=el('table',null,classe),h=el('tr');testa.forEach(x=>h.append(el('th',x)));const a=el('thead');a.append(h);
  const b=el('tbody');righe.forEach(r=>{const tr=el('tr');r.forEach(x=>{const q=el('td');q.append(x??'');tr.append(q)});b.append(tr)});
  t.append(a,b);const w=el('div',null,'w');w.append(t);box.append(w)}
function scelta(s,voci,v){s.replaceChildren(...voci.map(([k,n])=>{const o=el('option',n);o.value=k;return o}));s.value=v}
function barre(box,righe){
  const b=el('div',null,'b');
  righe.forEach(([n,v])=>{const t=el('div',null,'t'),i=el('i');i.style.width=v+'%';t.append(i);b.append(el('span',n),t,el('b',pct(v)))});
  box.replaceChildren(b)}
function fumetto(g,e,righe,alto=0){
  let t=g.querySelector('.tip');if(!t){t=el('div',null,'tip');g.append(t)}
  t.hidden=false;t.replaceChildren(...righe.map((x,i)=>{const d=el('div',x);if(!i)d.style.fontWeight=600;return d}));
  const r=g.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
  t.style.top=(alto===null?y+14:alto)+'px';t.style.left=Math.max(0,Math.min(r.width-t.offsetWidth,x>r.width/2?x-t.offsetWidth-14:x+14))+'px'}
const via=g=>{const t=g.querySelector('.tip');if(t)t.hidden=true};
// fumetti: col mouse seguono il puntatore, col dito restano fino al tocco successivo
const tocca=(e,mostra,chiudi)=>{['pointermove','pointerdown'].forEach(k=>e.addEventListener(k,mostra));e.addEventListener('pointerleave',o=>{if(o.pointerType!='touch')chiudi()})};
document.addEventListener('pointerdown',()=>document.querySelectorAll('.tip').forEach(t=>t.hidden=true),true);
// ridisegna senza richiudere «Mostra i dati in tabella»
const ridisegna=(box,...n)=>{const a=[...box.querySelectorAll('details')].map(d=>d.open);box.replaceChildren(...n);box.querySelectorAll('details').forEach((d,i)=>{if(a[i])d.open=true})};

// istogramma delle simulazioni. v: percentuali per barra, meta' per lato; la riga sta al centro.
// sx e dx: {nome,n,sotto,colore}; tacca(i): etichetta del bordo i; dice(i): descrizione della barra i
function istogramma(v,sx,dx,{tacca,dice,centro,sotto,ogni=5,W=340,titolo,alto=96}){
  const B=sotto?42:24,T=8,k=v.length,c=k/2,a=Math.max(...v),w=W/k,x=i=>i*w,s=sv('svg',{viewBox:`0 0 ${W} ${alto+T+B}`,role:'img','aria-label':[sx,dx].map(q=>`${q.nome}: ${quanti(q.n,'simulazione','simulazioni')} su 100`).join('; ')}),g=el('div',null,'g'),d=el('div'),e=el('div',null,'esiti');
  [sx,dx].forEach(q=>{const b=el('div'),h=el('span',q.nome,'ch'),n=el('strong',q.n),r=el('small','su 100');h.style.setProperty('--c',q.colore);n.append(r);b.append(h,el('br'),n,el('span',q.sotto,'m'));e.append(b)});
  v.forEach((p,i)=>{const h=p/a*alto;if(p>0)s.append(sv('rect',{x:x(i)+.75,y:T+alto-Math.max(h,1),width:w-1.5,height:Math.max(h,1),fill:(i<c?sx:dx).colore}))});
  s.append(sv('line',{x1:0,x2:W,y1:T+alto,y2:T+alto,stroke:'var(--line)'}),sv('line',{x1:W/2,x2:W/2,y1:0,y2:T+alto+5,stroke:'var(--fg)','stroke-width':1.5}));
  for(let i=0;i<=k;i+=ogni){const t=tacca(i);if(t!=null)s.append(sv('text',{x:x(i),y:T+alto+18,'text-anchor':i==0?'start':i==k?'end':'middle',class:i==c?'n':''},i==c?centro:t))}if(sotto)s.append(sv('text',{x:W/2,y:T+alto+37,'text-anchor':'middle',class:'n'},sotto));
  v.forEach((p,i)=>{const z=sv('rect',{x:x(i),y:0,width:w,height:alto+T,fill:'transparent'});tocca(z,o=>fumetto(g,o,[dice(i),quanti(num(p),'simulazione','simulazioni')+' su 100'],null),()=>via(g));s.append(z)});
  g.append(s);if(titolo)d.append(titolo.nodeType?titolo:el('h3',titolo));d.append(e,g);return d}
// candidati: partito e logo; le foto stanno in immagini/<candidato>.webp, con i crediti in fondo alla pagina pubblica
const PARTITI={'le-pen':['Rassemblement National','rn'],bardella:['Rassemblement National','rn'],melenchon:['La France insoumise','lfi'],lisnard:['Nouvelle Énergie','ne'],glucksmann:['Place publique','pp'],philippe:['Horizons','horizons'],retailleau:['Les Républicains','lr'],attal:['Renaissance','renaissance'],villepin:['La France humaniste'],zemmour:['Reconquête','reconquete'],roussel:['Parti communiste','pcf'],'dupont-aignan':['Debout la France','dlf'],arthaud:['Lutte ouvrière','lo']};
const IMG=location.pathname.includes('/riservato')?'../immagini/':'immagini/';
function chi(id,nome,solo){
  const d=el('div',null,'chi'),p=PARTITI[id],t=el('div'),iniz=()=>el('span',nome.split(/[ -]/).map(x=>x[0]).join('').slice(0,2),'foto');d.style.setProperty('--c',`var(${COL[id]||'--line2'})`);
  if(p){const i=el('img',null,'foto');i.src=IMG+id+'.webp';i.alt='';i.width=i.height=44;i.loading='lazy';i.onerror=()=>i.replaceWith(iniz());d.append(i)}else d.append(iniz());
  t.append(el('span',nome,'n'));if(p&&!solo)t.append(el('span',p[0],'p'));d.append(t);return d}
function logo(id){const p=PARTITI[id];if(!p||!p[1])return el('span');const i=el('img',null,'logo');i.src=IMG+'logo-'+p[1]+'.webp';i.alt='';i.loading='lazy';return i}
// probabilita' con foto, partito e logo: righe [id, nome, valore]
function volti(box,righe){const b=el('div',null,'b volti');righe.forEach(([id,n,v])=>{const t=el('div',null,'t'),i=el('i');i.style.width=v+'%';i.style.setProperty('--c',`var(${COL[id]||'--alt'})`);t.append(i);b.append(chi(id,n),logo(id),el('b',pct(v)),t)});box.replaceChildren(b)}
const quanti=(n,uno,molti)=>`${n} ${n=='1'?uno:molti}`;                              // anche '1' scritto come testo
const su100=x=>x<1?'<1':x>99?'>99':String(Math.round(x));
// un candidato: di quanto supera, o manca, la soglia per il ballottaggio
function isMargine(nome,id,passa,v){const p=Math.round(passa);return istogramma(v,{nome:'Resta fuori',n:passa<1?'>99':passa>99?'<1':String(100-p),sotto:'simulazioni',colore:'var(--no)'},{nome:'Al ballottaggio',n:su100(passa),sotto:'simulazioni',colore:`var(${COL[id]||'--alt'})`},{titolo:chi(id,nome),ogni:4,centro:'0',sotto:'Soglia di qualificazione',tacca:i=>i%32?`${i>16?'+':'−'}${Math.abs(i-16)*2.5}`:'oltre',dice:i=>{const d=i<16?15-i:i-16;return(d==15?'oltre 37,5':`${num(d*2.5)}–${num(d*2.5+2.5)}`)+` punti ${i<16?'sotto':'sopra'} la soglia per il ballottaggio`}})}
// ballottaggio: quota di a; a sinistra le simulazioni vinte da a, come in una sfida a due
function isSfida(a,b,ca,cb,vinceA,v,W=340){const r=[...v].reverse(),q=i=>80-i*2;return istogramma(r,{nome:a,n:su100(vinceA),sotto:'simulazioni vinte',colore:`var(${ca})`},{nome:b,n:vinceA<1?'>99':vinceA>99?'<1':String(100-Math.round(vinceA)),sotto:'simulazioni vinte',colore:`var(${cb})`},{W,centro:'50',tacca:i=>i<15?q(i):100-q(i),dice:i=>i<15?i==0?`${a} con almeno il ${q(i)-2}%`:`${a} tra ${q(i)-2} e ${q(i)}%`:i==29?`${b} con almeno il ${100-q(i)}%`:`${b} tra ${100-q(i)} e ${102-q(i)}%`})}

// linee nel tempo: serie {id:[valori]}; nomi in fondo alle linee, legenda e tabella
function linee(box,date,serie,nomi,{max,min=0,dec=1,punti,scelti,cambia}={}){
  const W=larga(box),H=W<500?360:300,L=W<500?30:34,R=W<500?100:112,T=10,B=26,tutti=Object.keys(serie),ids=tutti.filter(c=>!scelti||scelti.has(c)),t=date.map(d=>+new Date(d+'T12:00'));
  punti=(punti||[]).filter(q=>ids.includes(q.c)&&+new Date(q.d+'T12:00')>=t[0]);max??=Math.ceil(Math.max(10,...ids.flatMap(c=>serie[c].filter(v=>v!=null)),...punti.map(q=>q.v))/10)*10;
  const x=v=>L+(v-t[0])/Math.max(1,t.at(-1)-t[0])*(W-L-R),y=v=>T+(1-(v-min)/(max-min))*(H-T-B);
  const s=sv('svg',{viewBox:`0 0 ${W} ${H}`,role:'img','aria-label':'Andamento nel tempo. I valori sono nella tabella.'});
  const passo=max-min>50?20:10;
  for(let v=min;v<=max;v+=passo)s.append(sv('line',{x1:L,x2:W-R,y1:y(v),y2:y(v),stroke:'var(--line)'}),sv('text',{x:L-6,y:y(v)+4,'text-anchor':'end'},v+(v+passo>max?'%':'')));
  const n=Math.min(date.length,W<500?3:6);
  // le date sull'asse sono equidistanti nel tempo, non nell'elenco: l'andamento e' rado all'inizio e quotidiano alla fine
  for(let i=0;i<n;i++){const v=n>1?t[0]+Math.round(i*(t.at(-1)-t[0])/(n-1)/864e5)*864e5:t[0];s.append(sv('text',{x:x(v),y:H-6,'text-anchor':i?'middle':'start'},gm(new Date(v).toISOString().slice(0,10))))}
  // i punti dei sondaggi schiariscono quando sono piu' fitti di oggi sul telefono (1,75 per pixel): ad aprile, con quattro sondaggi al giorno, coprirebbero le linee
  const fitto=Math.min(1,Math.sqrt(1.75*Math.max(1,W-L-R)/Math.max(1,punti.length)));
  punti.forEach(q=>s.append(sv('circle',{cx:x(+new Date(q.d+'T12:00')),cy:y(q.v),r:(W<500?2.1:2.6)*(fitto<.6?.8:1),fill:colore(q.c),opacity:(W<500?.4:.5)*fitto})));
  const capi=[];
  ids.forEach(c=>{
    let d='',p=false;serie[c].forEach((v,i)=>{if(v==null){p=false;return}d+=(p?'L':'M')+x(t[i]).toFixed(1)+' '+y(v).toFixed(1);p=true});
    if(punti.length)s.append(sv('path',{d,fill:'none',stroke:'var(--card)','stroke-width':5,opacity:.6,'stroke-linejoin':'round','stroke-linecap':'round'}));   // un bordo scuro stacca la linea dai punti
    s.append(sv('path',{d,fill:'none',stroke:colore(c),'stroke-width':2,'stroke-dasharray':TRATTO[c]||'none','stroke-linejoin':'round','stroke-linecap':'round'}));
    const v=serie[c].at(-1);if(v!=null){s.append(sv('circle',{cx:x(t.at(-1)),cy:y(v),r:4,fill:colore(c),stroke:'var(--bg)','stroke-width':2}));capi.push({c,v,y:y(v)})}});
  capi.sort((a,b)=>a.y-b.y);for(let i=1;i<capi.length;i++)capi[i].y=Math.max(capi[i].y,capi[i-1].y+15);
  for(let i=capi.length-1,lim=H-B;i>=0;i--){capi[i].y=Math.min(capi[i].y,lim);lim=capi[i].y-15}
  capi.forEach(k=>s.append(sv('text',{x:W-R+10,y:k.y+4,class:'n'},`${nomi[k.c]} ${num(k.v,dec)}`)));
  const cur=sv('line',{y1:T,y2:H-B,stroke:'var(--mut)',visibility:'hidden'});s.append(cur);const g=el('div',null,'g');g.append(s);
  tocca(s,e=>{
    const r=s.getBoundingClientRect(),v=(e.clientX-r.left)/r.width*W;let k=0;t.forEach((q,i)=>{if(Math.abs(x(q)-v)<Math.abs(x(t[k])-v))k=i});
    cur.setAttribute('x1',x(t[k]));cur.setAttribute('x2',x(t[k]));cur.setAttribute('visibility','visible');
    fumetto(g,e,[lungo(date[k]),...ids.filter(c=>serie[c][k]!=null).sort((a,b)=>serie[b][k]-serie[a][k]).map(c=>`${nomi[c]}: ${num(serie[c][k],dec)}%`)])},()=>{via(g);cur.setAttribute('visibility','hidden')});
  const l=el('div',null,'l');tutti.forEach(c=>{const q=el(cambia?'label':'span',nomi[c]);q.style.setProperty('--c',colore(c));if(TRATTO[c])q.className='tr';if(cambia){const i=el('input');i.type='checkbox';i.checked=ids.includes(c);i.disabled=i.checked&&ids.length==1;i.onchange=()=>{cambia(c,i.checked);box.querySelectorAll('.l input')[tutti.indexOf(c)]?.focus()};q.prepend(i)}l.append(q)});
  const d=el('details');d.append(el('summary','Mostra i dati in tabella'));
  tabella(d,['Data',...ids.map(c=>nomi[c])],date.map((q,i)=>[gm(q),...ids.map(c=>serie[c][i]==null?'–':num(serie[c][i],dec))]).reverse());
  ridisegna(box,...(cambia?[l]:[]),g,d)}

// forchette: righe {nome,min90,min50,mediana,max50,max90,nota}
function forchette(box,righe,{min=0,max,riga,passo=10,segno}={}){
  const W=larga(box),L=112,R=16,P=34,H=righe.length*P+26;max??=Math.ceil(Math.max(...righe.map(r=>r.max90))/10)*10;
  const x=v=>L+(v-min)/(max-min)*(W-L-R),s=sv('svg',{viewBox:`0 0 ${W} ${H}`,role:'img','aria-label':'Intervalli di incertezza. I valori sono nella tabella.'}),g=el('div',null,'g');
  for(let v=min;v<=max;v+=passo)s.append(sv('line',{x1:x(v),x2:x(v),y1:0,y2:H-22,stroke:'var(--line)'}),sv('text',{x:x(v),y:H-6,'text-anchor':'middle'},(segno&&v>0?'+':v<0?'−':'')+Math.abs(v)));
  if(riga!=null)s.append(sv('line',{x1:x(riga),x2:x(riga),y1:0,y2:H-22,stroke:'var(--mut)','stroke-width':1.5,'stroke-dasharray':'6 4'}));
  righe.forEach((r,i)=>{
    const y=i*P+P/2;s.append(sv('text',{x:0,y:y+4,class:'n'},r.nome),sv('line',{x1:x(r.min90),x2:x(r.max90),y1:y,y2:y,stroke:'var(--bar)','stroke-width':3,'stroke-linecap':'round',opacity:r.spento?.45:.9}));
    if(r.min50!=null)s.append(sv('line',{x1:x(r.min50),x2:x(r.max50),y1:y,y2:y,stroke:'var(--bar)','stroke-width':10,'stroke-linecap':'round'}));
    s.append(sv('circle',{cx:x(r.mediana),cy:y,r:5,fill:r.spento?'var(--card)':'var(--fg)',stroke:r.spento?'var(--mut)':'var(--bg)','stroke-width':2}));
    const z=sv('rect',{x:0,y:i*P,width:W,height:P,fill:'transparent'});
    tocca(z,e=>fumetto(g,e,r.fumetto||[r.nome,`centrale ${num(r.mediana)}`,`90%: da ${num(r.min90)} a ${num(r.max90)}`,...(r.min50!=null?[`50%: da ${num(r.min50)} a ${num(r.max50)}`]:[]),...(r.nota?[r.nota]:[])],null),()=>via(g));s.append(z)});
  g.append(s);box.replaceChildren(g)}

// comandi per mettere alla prova la previsione: si sposta un candidato e si legge lo scenario gia' calcolato.
// P: J.prova; k: scenario; misure: [[campo, titolo]]. Lo stato resta quando cambia lo scenario.
const STATO={};
// senza: i numeri vengono dalla simulazione senza correzione, e i testi non devono chiamarla previsione
function allaProva(box,P,k,n,misure,senza=false){
  const G=P.griglia[k];box.hidden=!G;if(!G)return;const ks=k+(senza?' senza':''),PR=senza?'nella simulazione senza correzione':'nella previsione del modello';if(STATO.k===ks)return;STATO.k=ks;   // un ridimensionamento non deve rifare i cursori mentre si trascinano
  const zero=P.passi.indexOf(0),cento=P.larghezze.indexOf(100),duello=!G.chi,S=STATO;
  S.p??=zero;S.l??=cento;
  if(!duello&&!G.chi.includes(S.c)){                                             // il candidato non c'e' in questo scenario: si riparte da zero, salvo Le Pen e Bardella
    const rn=['le-pen','bardella'],x=rn.includes(S.c)&&G.chi.find(c=>rn.includes(c));if(!x)S.p=zero;S.c=x||(G.chi.includes('lisnard')?'lisnard':G.chi[0])}
  const segno=d=>d?`${d>0?'+':'−'}${num(Math.abs(d),Number.isInteger(d)?0:1)} ${Math.abs(d)==1?'punto':'punti'}`:'Nessuna variazione';
  const corpo=el('div'),cmd=el('div',null,'cmd'),es=el('div',null,'es'),frase=el('p'),ris=el('div');frase.setAttribute('role','status');
  const cursore=(id,testo,max,v,sotto,cambia)=>{const d=el('div'),l=el('label',testo),b=el('b'),i=el('input'),s=el('div',null,'sc');l.htmlFor=i.id=box.id+id;l.append(b);Object.assign(i,{type:'range',min:0,max,step:1});i.value=v;i.style.setProperty('--z',(id=='p'?zero:cento)/max);sotto.forEach(x=>s.append(el('span',x)));i.oninput=()=>{cambia(+i.value);disegna()};d.append(l,i,s);cmd.append(d);return{i,b}};
  let sel;if(!duello){const d=el('div'),l=el('label','Candidato');l.style.display='block';sel=el('select');scelta(sel,G.chi.map(c=>[c,n[c]]),S.c);sel.onchange=()=>{S.c=sel.value;disegna()};l.append(sel);d.append(l);cmd.append(d)}
  const m=P.passi.at(-1),A=cursore('p',duello?`Voti di ${n[G.a]}`:senza?'Variazione rispetto alla simulazione':'Variazione rispetto alla previsione',P.passi.length-1,S.p,[`−${m} punti`,'0',`+${m} punti`],v=>S.p=v);
  const B=cursore('l','Ampiezza dei possibili errori',P.larghezze.length-1,S.l,['Minore incertezza','Maggiore incertezza'],v=>S.l=v);
  const bot=P.esempi.map(([te,d])=>{const b=el('button',`Come ${te} (${d>0?'+':'−'}${Math.abs(d)})`);b.onclick=()=>{S.p=P.passi.indexOf(d);disegna()};es.append(b);return[b,d]});
  const az=el('button','Ripristina');az.onclick=()=>{S.p=zero;S.l=cento;disegna()};es.append(az);const ord=G.chi?.map((c,i)=>i).sort((a,b)=>G.passa[cento][0][zero][b]-G.passa[cento][0][zero][a]);
  const disegna=()=>{
    const d=P.passi[S.p],mosso=S.p!=zero||S.l!=cento;A.i.value=S.p;B.i.value=S.l;A.b.textContent=segno(d);B.b.textContent=P.larghezze[S.l]+'%';az.disabled=!mosso;
    A.i.setAttribute('aria-valuetext',segno(d));B.i.setAttribute('aria-valuetext',P.larghezze[S.l]+'%');bot.forEach(([b,x])=>b.setAttribute('aria-pressed',x==d));
    const barra=righe=>{const b=el('div',null,'b lungo');righe.forEach(([c,v,o,id])=>{const t=el('div',null,'t'),i=el('i'),u=el('u'),q=el('b',pct(v));i.style.width=v+'%';i.style.setProperty('--c',colore(id));u.style.left=o+'%';t.append(i,u);if(Math.round(v)!=Math.round(o))q.append(el('small',` (${pct(o)})`));b.append(el('span',c),t,q)});return b};
    if(duello){const v=G.vince[S.l][S.p],o=G.vince[cento][zero];ris.replaceChildren(barra([[n[G.a],Math.round(v),Math.round(o),G.a],[n[G.b],100-Math.round(v),100-Math.round(o),G.b]]));
      frase.textContent=mosso?`${n[G.a]} vince in ${quanti(su100(v),'simulazione','simulazioni')} su 100, contro ${su100(o)} nella previsione del modello.`:'Questi sono i risultati della previsione del modello, senza modifiche.'}
    else{const j=G.chi.indexOf(S.c),v=G.passa[S.l][j][S.p][j],o=G.passa[cento][j][zero][j];
      ris.replaceChildren(...misure.flatMap(([q,te])=>{const a=G[q][S.l][j][S.p],z=G[q][cento][j][zero];return[...(te?[el('h3',te)]:[]),barra(ord.map(i=>[n[G.chi[i]],a[i],z[i],G.chi[i]]))]}));
      frase.textContent=mosso?`${n[S.c]} si qualifica in ${quanti(su100(v),'simulazione','simulazioni')} su 100, contro ${su100(o)} ${PR}.`:senza?'Questi sono i risultati della simulazione senza correzione. Non hai ancora modificato nulla.':'Questi sono i risultati della previsione del modello, senza modifiche.'}};
  corpo.append(cmd,es,frase,ris,el('p',`La tacca indica ${senza?'la simulazione senza correzione':'la previsione ufficiale del modello'}, il cui valore è riportato tra parentesi quando differisce da quello dello scenario modificato.`,'m'));box.querySelector('.qui').replaceChildren(corpo);disegna()}

// ---------- immagini da salvare ----------
// blocchi: [[titolo o '', svg]]; il colore e i caratteri si copiano dentro l'immagine, che fuori dalla pagina non li troverebbe
async function immagine(titolo,sotto,blocchi,fonte){
  await document.fonts?.ready;const W=1600,M=70,C=getComputedStyle(document.documentElement),v=k=>C.getPropertyValue(k).trim(),cv=el('canvas'),x=cv.getContext('2d'),n=blocchi.length,col=n>4?3:n>1?2:1,w=(W-2*M-(col-1)*50)/col;
  const im=await Promise.all(blocchi.map(([,s])=>new Promise((ok,no)=>{const k=s.cloneNode(true),a=[s,...s.querySelectorAll('*')],b=[k,...k.querySelectorAll('*')];a.forEach((e,i)=>{const c=getComputedStyle(e);['fill','stroke','stroke-width','stroke-dasharray','opacity','font','text-anchor','visibility'].forEach(p=>b[i].style.setProperty(p,c.getPropertyValue(p)))});
    const te=a.flatMap((e,i)=>{if(e.tagName!='text')return[];b[i].remove();const c=getComputedStyle(e);return[{t:e.textContent,x:+e.getAttribute('x'),y:+e.getAttribute('y'),al:c.textAnchor,f:c.fill,p:c.fontWeight,g:parseFloat(c.fontSize),ff:c.fontFamily}]});   // le scritte si disegnano sul canvas: dentro l'SVG il carattere della pagina non c'e'
    const [,,lw,lh]=s.getAttribute('viewBox').split(' ').map(Number),h=w*lh/lw;k.setAttribute('width',w);k.setAttribute('height',h);k.setAttribute('xmlns','http://www.w3.org/2000/svg');const i=new Image;i.onload=()=>ok({i,h,te,z:w/lw});i.onerror=no;i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(k))})));
  const alt=[];for(let r=0;r<Math.ceil(n/col);r++)alt.push(Math.max(...im.slice(r*col,r*col+col).map(q=>q.h))+(blocchi[r*col][0]?44:0)+36);
  const righe=[];x.font=`400 27px ${v('--sans')}`;sotto.split(' ').forEach(p=>{const u=righe.at(-1);if(u!=null&&x.measureText(u+' '+p).width<W-2*M)righe[righe.length-1]=u+' '+p;else righe.push(p)});
  const su=150+righe.length*36;cv.width=W;cv.height=su+alt.reduce((a,b)=>a+b,0)+70;x.fillStyle=v('--bg');x.fillRect(0,0,W,cv.height);['#3558d4','#fff','#e1000f'].forEach((c,i)=>{x.fillStyle=c;x.fillRect(i*W/3,0,W/3+1,12)});
  x.fillStyle=v('--fg');x.font=`600 50px ${v('--serif')}`;x.fillText(titolo,M,96);x.fillStyle=v('--mut');x.font=`400 27px ${v('--sans')}`;righe.forEach((r,i)=>x.fillText(r,M,142+i*36));
  let y=su;alt.forEach((h,r)=>{for(let k=0;k<col;k++){const j=r*col+k;if(!im[j])break;const X=M+k*(w+50),d=blocchi[j][0]?44:0;if(d){x.fillStyle=v('--fg');x.font=`600 28px ${v('--sans')}`;x.fillText(blocchi[j][0],X,y+26)}x.drawImage(im[j].i,X,y+d,w,im[j].h);im[j].te.forEach(q=>{x.font=`${q.p} ${q.g*im[j].z}px ${q.ff}`;x.fillStyle=q.f;x.textAlign={middle:'center',end:'right'}[q.al]||'left';x.fillText(q.t,X+q.x*im[j].z,y+d+q.y*im[j].z)});x.textAlign='left'}y+=h});
  x.fillStyle=v('--mut');x.font=`400 23px ${v('--sans')}`;x.fillText(fonte,M,cv.height-32);
  return new Promise(ok=>cv.toBlob(ok,'image/png'))}
const salvaImmagine=async(nome,titolo,sotto,blocchi,fonte)=>consegna(await immagine(titolo,sotto,blocchi,fonte),nome,titolo);
// sul telefono il menu di condivisione, altrimenti lo scaricamento del file
async function consegna(blob,nome,titolo){
  const f=new File([blob],nome+'.png',{type:'image/png'});
  if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f],title:titolo});return}catch(e){if(e.name=='AbortError')return}}
  const a=el('a');a.href=URL.createObjectURL(blob);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
// «Copia immagine» accanto al pulsante che la salva: la stessa immagine va negli appunti. L'oggetto per gli appunti nasce subito,
// dentro il clic, con l'immagine ancora da disegnare: Safari rifiuta la copia se arriva dopo un'attesa. Senza appunti per immagini il pulsante non c'e'.
// sul telefono i due pulsanti diventano una pillola azzurra in due parti, icona e parole brevi («Salva immagine», «Copia»): il testo intero resta per i lettori di schermo e l'esito si legge al posto della parola
const SIMBOLI={scarica:'<path d="M12 4v10.5M7.5 10 12 14.5 16.5 10"/><path d="M5 19.5h14"/>',salva:'<path d="M12 3v12M7.5 7.5 12 3l4.5 4.5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>',copia:'<rect x="8.5" y="8.5" width="12" height="12" rx="2"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/>'};
function conIcona(b,tipo){if(b._testo)return;b._testo=b.textContent;b.innerHTML=`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${SIMBOLI[tipo]}</svg>`;const co=el('span',tipo=='copia'?'Copia':b._testo.trim().replace('l’',''),'co');co.setAttribute('aria-hidden','true');b.append(el('span',b._testo,'tx'),co);b.classList.add('icb')}
function mostraEsito(b,m){const t=b.querySelector('.tx')||b;clearTimeout(b._fine);t.textContent=m;b.classList.add('esito');b._fine=setTimeout(()=>{t.textContent=b._testo||m;b.classList.remove('esito')},2000)}
// ---------- condivisione: in fondo alla pagina (#cond, se c'e') e in una barra fissa ----------
// sul computer largo la barra sta nel margine sinistro, sempre visibile; altrove in basso, dopo la testata e finche' non si vede quella in fondo.
// Sulle pagine con il pulsante «Sondaggi e probabilità» (#indietro) la barra in basso lo contiene. Il pannello non la chiama.
const RETI={X:'M18.9 3H22l-6.8 7.7L23 21h-6.2l-4.9-6.4L6.3 21H3.2l7.3-8.3L1 3h6.4l4.4 5.9L18.9 3Zm-1.1 16h1.7L6.5 4.9H4.7L17.8 19Z',Threads:'M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098 1.677 1.29 2.858 3.13 3.509 5.467l-2.04.569c-1.104-3.96-3.898-5.984-8.304-6.015-2.91.022-5.11.936-6.54 2.717C4.307 6.504 3.616 8.914 3.589 12c.027 3.086.718 5.496 2.057 7.164 1.43 1.783 3.631 2.698 6.54 2.717 2.623-.02 4.358-.631 5.8-2.045 1.647-1.613 1.618-3.593 1.09-4.798-.31-.71-.873-1.3-1.634-1.75-.192 1.352-.622 2.446-1.284 3.272-.886 1.102-2.14 1.704-3.73 1.79-1.202.065-2.361-.218-3.259-.801-1.063-.689-1.685-1.74-1.752-2.964-.065-1.19.408-2.285 1.33-3.082.88-.76 2.119-1.207 3.583-1.291a13.853 13.853 0 0 1 3.02.142c-.126-.742-.375-1.332-.75-1.757-.513-.586-1.308-.883-2.359-.89h-.029c-.844 0-1.992.232-2.721 1.32L7.734 7.847c.98-1.454 2.568-2.256 4.478-2.256h.044c3.194.02 5.097 1.975 5.287 5.388.108.046.216.094.321.142 1.49.7 2.58 1.761 3.154 3.07.797 1.82.871 4.79-1.548 7.158-1.85 1.81-4.094 2.628-7.277 2.65Zm1.003-11.69c-.242 0-.487.007-.739.021-1.836.103-2.98.946-2.916 2.143.067 1.256 1.452 1.839 2.784 1.767 1.224-.065 2.818-.543 3.086-3.71a10.5 10.5 0 0 0-2.215-.221z',Facebook:'M13.5 21v-7h2.4l.4-3h-2.8V9.2c0-.9.3-1.5 1.6-1.5H16V5c-.4-.1-1.4-.1-2.3-.1-2.3 0-3.8 1.4-3.8 4V11H7.5v3h2.4v7h3.6z',LinkedIn:'M6.2 8.4A1.9 1.9 0 1 1 6.2 4.6a1.9 1.9 0 0 1 0 3.8zM4.8 9.8h2.9v9.4H4.8V9.8zm4.8 0h2.8v1.3h.1c.4-.7 1.4-1.6 2.9-1.6 3.1 0 3.7 2 3.7 4.7v5h-2.9v-4.4c0-1 0-2.3-1.4-2.3s-1.6 1.1-1.6 2.2v4.5H9.6V9.8z',Telegram:'M20.4 4.6 3.7 11c-1.1.4-1.1 1 .2 1.4l4.2 1.3 1.6 5.1c.2.6.4.8.9.8.4 0 .6-.2.9-.5l2.3-2.2 4.7 3.5c.9.5 1.5.2 1.7-.8l2.9-13.5c.3-1.2-.4-1.8-1.4-1.5Z',WhatsApp:'M20.5 12A8.5 8.5 0 0 1 7.7 19.4L3 20.8l1.5-4.5A8.5 8.5 0 1 1 20.5 12Zm-4.8 2.3c-.3-.1-1.6-.8-1.9-.9-.3-.1-.5-.1-.7.1l-.5.7c-.2.2-.4.2-.7.1-1.8-.9-3-2.6-3.2-2.9-.2-.3 0-.5.1-.7l.3-.4.2-.4c.1-.2 0-.5 0-.7l-.8-1.8c-.2-.5-.4-.4-.7-.4h-.6c-.2 0-.6.1-.9.4-.3.3-1.1 1.1-1.1 2.7s1.1 3.2 1.3 3.4c.2.2 2.2 3.4 5.3 4.6.7.3 1.3.5 1.8.6.8.2 1.5.2 2 .1.6-.1 1.6-.7 1.8-1.4.2-.7.2-1.3.2-1.4 0-.1-.1-.2-.4-.3Z',link:'M10 13a5 5 0 0 1 0-7l1.5-1.5a5 5 0 0 1 7 7L17 13 M14 11a5 5 0 0 1 0 7L12.5 19.5a5 5 0 0 1-7-7L7 11'};
function iconaRete(n){const s=sv('svg',{viewBox:'0 0 24 24','aria-hidden':'true'});if(n=='altro'){s.setAttribute('class','tratto');s.innerHTML=SIMBOLI.salva}else{s.append(sv('path',{d:RETI[n]}));if(n=='link')s.setAttribute('class','tratto')}return s}
function condividi(testo=document.title){
  const url=document.querySelector('link[rel=canonical]')?.href||location.href.split('#')[0],u=encodeURIComponent(url),t=encodeURIComponent(testo);
  const veste=(e,n,nome)=>{e.title=nome;e.setAttribute('aria-label',nome);e.append(iconaRete(n));e.classList.add('r-'+n.toLowerCase());return e};
  const voci=esito=>{
    const c=veste(el('button'),'link','Copia il link');c.type='button';c.onclick=async()=>{let m='Link copiato';try{await navigator.clipboard.writeText(url)}catch{m='Copia a mano: '+url}esito.textContent=m;clearTimeout(esito._f);esito._f=setTimeout(()=>esito.textContent='',m.length>20?6000:2500)};
    const r=[['X',`https://x.com/intent/post?text=${t}&url=${u}`],['Threads',`https://www.threads.net/intent/post?text=${t}%20${u}`],['Facebook',`https://www.facebook.com/sharer/sharer.php?u=${u}`],['LinkedIn',`https://www.linkedin.com/sharing/share-offsite/?url=${u}`],['Telegram',`https://t.me/share/url?url=${u}&text=${t}`],['WhatsApp',`https://api.whatsapp.com/send?text=${t}%20${u}`]]
      .map(([n,h])=>{const a=veste(el('a'),n,'Condividi su '+n);a.className+=' bot';a.href=h;a.target='_blank';a.rel='noopener noreferrer';return a});
    return [...r,c]};
  if($('cond'))$('cond').replaceChildren(...voci($('conde')));
  let f=$('condf');
  if(!f){
    f=el('aside',null,'condf');f.id='condf';f.setAttribute('aria-label','Condividi la pagina');document.body.append(f);document.body.classList.add('conbarra');
    const g=el('div',null,'condg'),e=el('p',null,'condesito');e.setAttribute('role','status');f.append(g,e);
    const ind=$('indietro');
    if(ind){const a=el('a','←','bot condind');a.href=ind.href;a.title='Sondaggi e probabilità';a.setAttribute('aria-label',a.title);a.onclick=ev=>{ev.preventDefault();ind.click()};f.prepend(a,el('i',null,'condsep'))}
    if(navigator.share)f.classList.add('nat');
    // in basso compare dopo la testata e sparisce quando si vede la condivisione in fondo alla pagina
    const testa=document.querySelector('header'),fondo=$('cond'),stato={testa:!!testa,fondo:false};
    const aggiorna=()=>{const v=!stato.testa&&!stato.fondo;f.classList.toggle('vis',v);document.body.classList.toggle('condsu',v)};
    if('IntersectionObserver' in window){
      if(testa)new IntersectionObserver(([x])=>{stato.testa=x.isIntersecting;aggiorna()}).observe(testa);
      if(fondo)new IntersectionObserver(([x])=>{stato.fondo=x.isIntersecting;aggiorna()}).observe(fondo)}
    else{stato.testa=false;aggiorna()}}
  const g=f.querySelector('.condg'),e=f.querySelector('.condesito'),v=voci(e);
  if(navigator.share){const n=veste(el('button'),'altro','Condividi con…');n.type='button';n.onclick=()=>navigator.share({title:testo,text:testo,url}).catch(()=>{});v.unshift(n)}
  g.replaceChildren(...v)}
const puoCopiare=!!(window.ClipboardItem&&navigator.clipboard?.write&&isSecureContext);
function pulsanteCopia(b,testo,fare){
  if(!puoCopiare)return;let c=b._copia;
  if(!c){c=el('button',testo);c.type='button';c.className=b.className;conIcona(c,'copia');const w=el('span',null,'azioni');b.before(w);w.append(b,c);b._copia=c}
  c.onclick=async()=>{c.disabled=true;let m='Copiata';try{await navigator.clipboard.write([new ClipboardItem({'image/png':fare()})])}catch(e){console.error(e);m='Non riuscita'}
    mostraEsito(c,m);c.disabled=false}}

// Ritorno alla pagina principale: un pulsante fisso compare quando il link in alto esce dallo schermo. Se si arriva
// dalla pagina principale si torna indietro nella cronologia, cosi' si ritrova il punto da cui si era partiti.
(()=>{const b=$('indietro'),h=$('testa');if(!b||!h)return;b.hidden=false;
  const dalla=document.referrer&&new URL(document.referrer,location.href).origin==location.origin&&/\/(index\.html)?$/.test(new URL(document.referrer).pathname);
  [b,h].forEach(a=>a.addEventListener('click',e=>{if(dalla&&history.length>1){e.preventDefault();history.back()}}));
  if('IntersectionObserver' in window)new IntersectionObserver(([v])=>b.classList.toggle('vis',!v.isIntersecting)).observe(h);else b.classList.add('vis')})();
