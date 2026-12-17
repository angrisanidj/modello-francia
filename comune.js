// funzioni comuni alla pagina pubblica e al pannello
const COL={'le-pen':'--s1','bardella':'--s1','melenchon':'--s2','lisnard':'--s3','glucksmann':'--s4','philippe':'--s5'};
const colore=c=>`var(${COL[c]||'--alt'})`;                                     // chi non ha un colore suo e' grigio, sempre con il nome accanto
const $=i=>document.getElementById(i),el=(t,x,c)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;if(c)e.className=c;return e};
const sv=(t,a,x)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',t);for(const k in a)e.setAttribute(k,a[k]);if(x!=null)e.textContent=x;return e};
const num=(x,d=1)=>Number(x).toLocaleString('it-IT',{minimumFractionDigits:d,maximumFractionDigits:d});
const gm=(d,o={day:'numeric',month:'short'})=>new Date(d+'T12:00').toLocaleDateString('it-IT',o),lungo=d=>gm(d,{day:'numeric',month:'long',year:'numeric'});
const pct=x=>x<1?'<1%':x>99?'>99%':Math.round(x)+'%';
const larga=box=>Math.max(260,Math.min(1080,box.clientWidth||880));
function tabella(box,testa,righe,classe){
  const t=el('table',null,classe),h=el('tr');testa.forEach(x=>h.append(el('th',x)));const a=el('thead');a.append(h);
  const b=el('tbody');righe.forEach(r=>{const tr=el('tr');r.forEach(x=>tr.append(el('td',x)));b.append(tr)});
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
// ridisegna senza richiudere «Mostra i numeri»
const ridisegna=(box,...n)=>{const a=[...box.querySelectorAll('details')].map(d=>d.open);box.replaceChildren(...n);box.querySelectorAll('details').forEach((d,i)=>{if(a[i])d.open=true})};

// istogramma delle simulazioni. v: percentuali per barra, meta' per lato; la riga sta al centro.
// sx e dx: {nome,n,sotto,colore}; tacca(i): etichetta del bordo i; dice(i): descrizione della barra i
function istogramma(v,sx,dx,{tacca,dice,centro,ogni=5,W=340,titolo,alto=96}){
  const B=24,T=8,k=v.length,c=k/2,a=Math.max(...v),w=W/k,x=i=>i*w,s=sv('svg',{viewBox:`0 0 ${W} ${alto+T+B}`,role:'img','aria-label':[sx,dx].map(q=>`${q.nome}: ${q.n} simulazioni su 100`).join('; ')}),g=el('div',null,'g'),d=el('div'),e=el('div',null,'esiti');
  [sx,dx].forEach(q=>{const b=el('div'),h=el('span',q.nome,'ch'),n=el('strong',q.n),r=el('small','su 100');h.style.setProperty('--c',q.colore);n.append(r);b.append(h,el('br'),n,el('span',q.sotto,'m'));e.append(b)});
  v.forEach((p,i)=>{const h=p/a*alto;if(p>0)s.append(sv('rect',{x:x(i)+.75,y:T+alto-Math.max(h,1),width:w-1.5,height:Math.max(h,1),fill:(i<c?sx:dx).colore}))});
  s.append(sv('line',{x1:0,x2:W,y1:T+alto,y2:T+alto,stroke:'var(--line)'}),sv('line',{x1:W/2,x2:W/2,y1:0,y2:T+alto+5,stroke:'var(--fg)','stroke-width':1.5}));
  for(let i=0;i<=k;i+=ogni){const t=tacca(i);if(t!=null)s.append(sv('text',{x:x(i),y:T+alto+18,'text-anchor':i==0?'start':i==k?'end':'middle',class:i==c?'n':''},i==c?centro:t))}
  v.forEach((p,i)=>{const z=sv('rect',{x:x(i),y:0,width:w,height:alto+T,fill:'transparent'});tocca(z,o=>fumetto(g,o,[dice(i),`${num(p)} simulazioni su 100`],null),()=>via(g));s.append(z)});
  g.append(s);if(titolo)d.append(titolo.nodeType?titolo:el('h3',titolo));d.append(e,g);return d}
// candidati: partito e logo; le foto stanno in immagini/<candidato>.webp, con i crediti in fondo alla pagina pubblica
const PARTITI={'le-pen':['Rassemblement national','rn'],bardella:['Rassemblement national','rn'],melenchon:['La France insoumise','lfi'],lisnard:['Nouvelle Énergie','ne'],glucksmann:['Place publique','pp'],philippe:['Horizons','horizons'],retailleau:['Les Républicains','lr'],attal:['Renaissance','renaissance'],villepin:['La France humaniste'],zemmour:['Reconquête','reconquete'],roussel:['Parti communiste','pcf'],'dupont-aignan':['Debout la France','dlf'],arthaud:['Lutte ouvrière','lo']};
const IMG=location.pathname.includes('/riservato')?'../immagini/':'immagini/';
function chi(id,nome,solo){
  const d=el('div',null,'chi'),p=PARTITI[id],t=el('div'),iniz=()=>el('span',nome.split(/[ -]/).map(x=>x[0]).join('').slice(0,2),'foto');d.style.setProperty('--c',`var(${COL[id]||'--line2'})`);
  if(p){const i=el('img',null,'foto');i.src=IMG+id+'.webp';i.alt='';i.width=i.height=44;i.loading='lazy';i.onerror=()=>i.replaceWith(iniz());d.append(i)}else d.append(iniz());
  t.append(el('span',nome,'n'));if(p&&!solo)t.append(el('span',p[0],'p'));d.append(t);return d}
function logo(id){const p=PARTITI[id];if(!p||!p[1])return el('span');const i=el('img',null,'logo');i.src=IMG+'logo-'+p[1]+'.webp';i.alt='';i.loading='lazy';return i}
// probabilita' con foto, partito e logo: righe [id, nome, valore]
function volti(box,righe){const b=el('div',null,'b volti');righe.forEach(([id,n,v])=>{const t=el('div',null,'t'),i=el('i');i.style.width=v+'%';i.style.setProperty('--c',`var(${COL[id]||'--alt'})`);t.append(i);b.append(chi(id,n),logo(id),el('b',pct(v)),t)});box.replaceChildren(b)}
const su100=x=>x<1?'<1':x>99?'>99':String(Math.round(x));
// un candidato: di quanto supera, o manca, la soglia per il ballottaggio
function isMargine(nome,id,passa,v){const p=Math.round(passa);return istogramma(v,{nome:'Fuori',n:passa<1?'>99':passa>99?'<1':String(100-p),sotto:'simulazioni',colore:'var(--no)'},{nome:'Passa',n:su100(passa),sotto:'simulazioni',colore:`var(${COL[id]||'--alt'})`},{titolo:chi(id,nome),ogni:4,centro:'soglia',tacca:i=>(i>16?'+':'')+(i-16)*2.5,dice:i=>{const d=i<16?15-i:i-16;return(i<16?'sotto la soglia':'sopra la soglia')+(d==15?' di oltre 37,5 punti':` di ${num(d*2.5)}-${num(d*2.5+2.5)} punti`)}})}
// ballottaggio: quota di a; a sinistra le simulazioni vinte da a, come in una sfida a due
function isSfida(a,b,ca,cb,vinceA,v,W=340){const r=[...v].reverse(),q=i=>80-i*2;return istogramma(r,{nome:a,n:su100(vinceA),sotto:'simulazioni vinte',colore:`var(${ca})`},{nome:b,n:vinceA<1?'>99':vinceA>99?'<1':String(100-Math.round(vinceA)),sotto:'simulazioni vinte',colore:`var(${cb})`},{W,centro:'50',tacca:i=>i<15?q(i):100-q(i),dice:i=>i<15?`${a} tra ${q(i)-2} e ${q(i)}%${i==0?' o più':''}`:`${b} tra ${100-q(i)} e ${102-q(i)}%${i==29?' o più':''}`})}

// linee nel tempo: serie {id:[valori]}; nomi in fondo alle linee, legenda e tabella
function linee(box,date,serie,nomi,{max,min=0,dec=1,punti,scelti,cambia}={}){
  const W=larga(box),H=300,L=34,R=112,T=10,B=26,tutti=Object.keys(serie),ids=tutti.filter(c=>!scelti||scelti.has(c)),t=date.map(d=>+new Date(d+'T12:00'));
  punti=(punti||[]).filter(q=>ids.includes(q.c)&&+new Date(q.d+'T12:00')>=t[0]);max??=Math.ceil(Math.max(10,...ids.flatMap(c=>serie[c].filter(v=>v!=null)),...punti.map(q=>q.v))/10)*10;
  const x=v=>L+(v-t[0])/Math.max(1,t.at(-1)-t[0])*(W-L-R),y=v=>T+(1-(v-min)/(max-min))*(H-T-B);
  const s=sv('svg',{viewBox:`0 0 ${W} ${H}`,role:'img','aria-label':'Andamento nel tempo. I valori sono nella tabella.'});
  const passo=max-min>50?20:10;
  for(let v=min;v<=max;v+=passo)s.append(sv('line',{x1:L,x2:W-R,y1:y(v),y2:y(v),stroke:'var(--line)'}),sv('text',{x:L-6,y:y(v)+4,'text-anchor':'end'},v));
  const n=Math.min(date.length,W<500?3:6);
  for(let i=0;i<n;i++){const k=n>1?Math.round(i*(date.length-1)/(n-1)):0;s.append(sv('text',{x:x(t[k]),y:H-6,'text-anchor':i?'middle':'start'},gm(date[k])))}
  punti.forEach(q=>s.append(sv('circle',{cx:x(+new Date(q.d+'T12:00')),cy:y(q.v),r:2.6,fill:colore(q.c),opacity:.5})));
  const capi=[];
  ids.forEach(c=>{
    let d='',p=false;serie[c].forEach((v,i)=>{if(v==null){p=false;return}d+=(p?'L':'M')+x(t[i]).toFixed(1)+' '+y(v).toFixed(1);p=true});
    s.append(sv('path',{d,fill:'none',stroke:colore(c),'stroke-width':2,'stroke-linejoin':'round','stroke-linecap':'round'}));
    const v=serie[c].at(-1);if(v!=null){s.append(sv('circle',{cx:x(t.at(-1)),cy:y(v),r:4,fill:colore(c),stroke:'var(--bg)','stroke-width':2}));capi.push({c,v,y:y(v)})}});
  capi.sort((a,b)=>a.y-b.y);for(let i=1;i<capi.length;i++)capi[i].y=Math.max(capi[i].y,capi[i-1].y+15);
  for(let i=capi.length-1,lim=H-B;i>=0;i--){capi[i].y=Math.min(capi[i].y,lim);lim=capi[i].y-15}
  capi.forEach(k=>s.append(sv('text',{x:W-R+10,y:k.y+4,class:'n'},`${nomi[k.c]} ${num(k.v,dec)}`)));
  const cur=sv('line',{y1:T,y2:H-B,stroke:'var(--mut)',visibility:'hidden'});s.append(cur);const g=el('div',null,'g');g.append(s);
  tocca(s,e=>{
    const r=s.getBoundingClientRect(),v=(e.clientX-r.left)/r.width*W;let k=0;t.forEach((q,i)=>{if(Math.abs(x(q)-v)<Math.abs(x(t[k])-v))k=i});
    cur.setAttribute('x1',x(t[k]));cur.setAttribute('x2',x(t[k]));cur.setAttribute('visibility','visible');
    fumetto(g,e,[lungo(date[k]),...ids.filter(c=>serie[c][k]!=null).sort((a,b)=>serie[b][k]-serie[a][k]).map(c=>`${nomi[c]}: ${num(serie[c][k],dec)}%`)])},()=>{via(g);cur.setAttribute('visibility','hidden')});
  const l=el('div',null,'l');tutti.forEach(c=>{const q=el(cambia?'label':'span',nomi[c]);q.style.setProperty('--c',colore(c));if(cambia){const i=el('input');i.type='checkbox';i.checked=ids.includes(c);i.disabled=i.checked&&ids.length==1;i.onchange=()=>{cambia(c,i.checked);box.querySelectorAll('.l input')[tutti.indexOf(c)]?.focus()};q.prepend(i)}l.append(q)});
  const d=el('details');d.append(el('summary','Mostra i numeri'));
  tabella(d,['Data',...ids.map(c=>nomi[c])],date.map((q,i)=>[gm(q),...ids.map(c=>serie[c][i]==null?'–':num(serie[c][i],dec))]).reverse());
  ridisegna(box,l,g,d)}

// forchette: righe {nome,min90,min50,mediana,max50,max90,nota}
function forchette(box,righe,{min=0,max,riga,passo=10,segno}={}){
  const W=larga(box),L=112,R=16,P=34,H=righe.length*P+26;max??=Math.ceil(Math.max(...righe.map(r=>r.max90))/10)*10;
  const x=v=>L+(v-min)/(max-min)*(W-L-R),s=sv('svg',{viewBox:`0 0 ${W} ${H}`,role:'img','aria-label':'Forchette di previsione. I valori sono nella tabella.'}),g=el('div',null,'g');
  for(let v=min;v<=max;v+=passo)s.append(sv('line',{x1:x(v),x2:x(v),y1:0,y2:H-22,stroke:'var(--line)'}),sv('text',{x:x(v),y:H-6,'text-anchor':'middle'},(segno&&v>0?'+':'')+v));
  if(riga!=null)s.append(sv('line',{x1:x(riga),x2:x(riga),y1:0,y2:H-22,stroke:'var(--mut)','stroke-width':1.5,'stroke-dasharray':'6 4'}));
  righe.forEach((r,i)=>{
    const y=i*P+P/2;s.append(sv('text',{x:0,y:y+4,class:'n'},r.nome),sv('line',{x1:x(r.min90),x2:x(r.max90),y1:y,y2:y,stroke:'var(--bar)','stroke-width':3,'stroke-linecap':'round',opacity:.7}));
    if(r.min50!=null)s.append(sv('line',{x1:x(r.min50),x2:x(r.max50),y1:y,y2:y,stroke:'var(--bar)','stroke-width':10,'stroke-linecap':'round'}));
    s.append(sv('circle',{cx:x(r.mediana),cy:y,r:5,fill:'var(--fg)',stroke:'var(--bg)','stroke-width':2}));
    const z=sv('rect',{x:0,y:i*P,width:W,height:P,fill:'transparent'});
    tocca(z,e=>fumetto(g,e,r.fumetto||[r.nome,`centrale ${num(r.mediana)}`,`90%: da ${num(r.min90)} a ${num(r.max90)}`,...(r.min50!=null?[`50%: da ${num(r.min50)} a ${num(r.max50)}`]:[]),...(r.nota?[r.nota]:[])],null),()=>via(g));s.append(z)});
  g.append(s);box.replaceChildren(g)}

// comandi per mettere alla prova la previsione: si sposta un candidato e si legge lo scenario gia' calcolato.
// P: J.prova; k: scenario; misure: [[campo, titolo]]. Lo stato resta quando cambia lo scenario.
const STATO={};
function allaProva(box,P,k,n,misure){
  const G=P.griglia[k];box.hidden=!G;if(!G)return;if(STATO.k===k)return;STATO.k=k;   // un ridimensionamento non deve rifare i cursori mentre si trascinano
  const zero=P.passi.indexOf(0),cento=P.larghezze.indexOf(100),duello=!G.chi,S=STATO;
  S.p??=zero;S.l??=cento;
  if(!duello&&!G.chi.includes(S.c)){                                             // il candidato non c'e' in questo scenario: si riparte da zero, salvo Le Pen e Bardella
    const rn=['le-pen','bardella'],x=rn.includes(S.c)&&G.chi.find(c=>rn.includes(c));if(!x)S.p=zero;S.c=x||(G.chi.includes('lisnard')?'lisnard':G.chi[0])}
  const segno=d=>d?`${d>0?'+':'−'}${num(Math.abs(d),Number.isInteger(d)?0:1)} ${Math.abs(d)==1?'punto':'punti'}`:'nessuno spostamento';
  const corpo=el('div'),cmd=el('div',null,'cmd'),es=el('div',null,'es'),frase=el('p'),ris=el('div');frase.setAttribute('role','status');
  const cursore=(id,testo,max,v,sotto,cambia)=>{const d=el('div'),l=el('label',testo),b=el('b'),i=el('input'),s=el('div',null,'sc');l.htmlFor=i.id=box.id+id;l.append(b);Object.assign(i,{type:'range',min:0,max,step:1});i.value=v;sotto.forEach(x=>s.append(el('span',x)));i.oninput=()=>{cambia(+i.value);disegna()};d.append(l,i,s);cmd.append(d);return{i,b}};
  let sel;if(!duello){const d=el('div'),l=el('label','Candidato');l.style.display='block';sel=el('select');scelta(sel,G.chi.map(c=>[c,n[c]]),S.c);sel.onchange=()=>{S.c=sel.value;disegna()};l.append(sel);d.append(l);cmd.append(d)}
  const m=P.passi.at(-1),A=cursore('p',duello?`Voti di ${n[G.a]}`:'Rispetto alla previsione',P.passi.length-1,S.p,[`−${m} punti`,'0',`+${m} punti`],v=>S.p=v);
  const B=cursore('l','Ampiezza dell\'errore',P.larghezze.length-1,S.l,['più fiducia','più cautela'],v=>S.l=v);
  const bot=P.esempi.map(([te,d])=>{const b=el('button',`Come ${te} (${d>0?'+':'−'}${Math.abs(d)})`);b.onclick=()=>{S.p=P.passi.indexOf(d);disegna()};es.append(b);return[b,d]});
  const az=el('button','Azzera');az.onclick=()=>{S.p=zero;S.l=cento;disegna()};es.append(az);
  const disegna=()=>{
    const d=P.passi[S.p],mosso=S.p!=zero||S.l!=cento;A.i.value=S.p;B.i.value=S.l;A.b.textContent=segno(d);B.b.textContent=P.larghezze[S.l]+'%';az.disabled=!mosso;
    A.i.setAttribute('aria-valuetext',segno(d));B.i.setAttribute('aria-valuetext',P.larghezze[S.l]+'%');bot.forEach(([b,x])=>b.setAttribute('aria-pressed',x==d));
    const barra=righe=>{const b=el('div',null,'b lungo');righe.forEach(([c,v,o,id])=>{const t=el('div',null,'t'),i=el('i'),u=el('u'),q=el('b',pct(v));i.style.width=v+'%';i.style.setProperty('--c',colore(id));u.style.left=o+'%';t.append(i,u);if(Math.round(v)!=Math.round(o))q.append(el('small',` (${pct(o)})`));b.append(el('span',c),t,q)});return b};
    if(duello){const v=G.vince[S.l][S.p],o=G.vince[cento][zero];ris.replaceChildren(barra([[n[G.a],Math.round(v),Math.round(o),G.a],[n[G.b],100-Math.round(v),100-Math.round(o),G.b]]));
      frase.textContent=mosso?`${n[G.a]} vince ${su100(v)} volte su 100; nella previsione ${su100(o)}.`:'Questa è la previsione del modello.'}
    else{const j=G.chi.indexOf(S.c),v=G.passa[S.l][j][S.p][j],o=G.passa[cento][j][zero][j];
      ris.replaceChildren(...misure.flatMap(([q,te])=>{const a=G[q][S.l][j][S.p],z=G[q][cento][j][zero];return[...(te?[el('h3',te)]:[]),barra(G.chi.map((c,i)=>[n[c],a[i],z[i],c]))]}));
      frase.textContent=mosso?`${n[S.c]} passa ${su100(v)} volte su 100; nella previsione ${su100(o)}.`:'Questa è la previsione del modello.'}};
  corpo.append(cmd,es,frase,ris,el('p','La tacca segna la previsione del modello, tra parentesi quando è diversa.','m'));box.querySelector('.qui').replaceChildren(corpo);disegna()}

// ---------- immagini da salvare ----------
// blocchi: [[titolo o '', svg]]; il colore e i caratteri si copiano dentro l'immagine, che fuori dalla pagina non li troverebbe
async function salvaImmagine(nome,titolo,sotto,blocchi,fonte){
  await document.fonts?.ready;const W=1600,M=70,C=getComputedStyle(document.documentElement),v=k=>C.getPropertyValue(k).trim(),cv=el('canvas'),x=cv.getContext('2d'),n=blocchi.length,col=n>4?3:n>1?2:1,w=(W-2*M-(col-1)*50)/col;
  const im=await Promise.all(blocchi.map(([,s])=>new Promise((ok,no)=>{const k=s.cloneNode(true),a=[s,...s.querySelectorAll('*')],b=[k,...k.querySelectorAll('*')];a.forEach((e,i)=>{const c=getComputedStyle(e);['fill','stroke','stroke-width','stroke-dasharray','opacity','font','text-anchor','visibility'].forEach(p=>b[i].style.setProperty(p,c.getPropertyValue(p)))});
    const [,,lw,lh]=s.getAttribute('viewBox').split(' ').map(Number),h=w*lh/lw;k.setAttribute('width',w);k.setAttribute('height',h);k.setAttribute('xmlns','http://www.w3.org/2000/svg');const i=new Image;i.onload=()=>ok({i,h});i.onerror=no;i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(k))})));
  const alt=[];for(let r=0;r<Math.ceil(n/col);r++)alt.push(Math.max(...im.slice(r*col,r*col+col).map(q=>q.h))+(blocchi[r*col][0]?44:0)+36);
  const righe=[];x.font=`400 27px ${v('--sans')}`;sotto.split(' ').forEach(p=>{const u=righe.at(-1);if(u!=null&&x.measureText(u+' '+p).width<W-2*M)righe[righe.length-1]=u+' '+p;else righe.push(p)});
  const su=150+righe.length*36;cv.width=W;cv.height=su+alt.reduce((a,b)=>a+b,0)+70;x.fillStyle=v('--bg');x.fillRect(0,0,W,cv.height);['#3558d4','#fff','#e1000f'].forEach((c,i)=>{x.fillStyle=c;x.fillRect(i*W/3,0,W/3+1,12)});
  x.fillStyle=v('--fg');x.font=`600 50px ${v('--serif')}`;x.fillText(titolo,M,96);x.fillStyle=v('--mut');x.font=`400 27px ${v('--sans')}`;righe.forEach((r,i)=>x.fillText(r,M,142+i*36));
  let y=su;alt.forEach((h,r)=>{for(let k=0;k<col;k++){const j=r*col+k;if(!im[j])break;const X=M+k*(w+50),d=blocchi[j][0]?44:0;if(d){x.fillStyle=v('--fg');x.font=`600 28px ${v('--sans')}`;x.fillText(blocchi[j][0],X,y+26)}x.drawImage(im[j].i,X,y+d,w,im[j].h)}y+=h});
  x.fillStyle=v('--mut');x.font=`400 23px ${v('--sans')}`;x.fillText(fonte,M,cv.height-32);
  const blob=await new Promise(ok=>cv.toBlob(ok,'image/png')),f=new File([blob],nome+'.png',{type:'image/png'});
  if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f],title:titolo});return}catch(e){if(e.name=='AbortError')return}}
  const a=el('a');a.href=URL.createObjectURL(blob);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
