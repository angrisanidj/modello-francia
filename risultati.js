// I risultati delle presidenziali dal 1965 (dati/risultati/, scritti da scripts/storia.py e scripts/storia_mappe.py).
// Righe numeriche: [iscritti, votanti, bianche, nulle, espressi, voti dei candidati del turno]; bianche null = contate con le nulle.
// Un dipartimento puo' avere solo le percentuali ({p: affluenza, q: quote}), quando le fonti con i voti non tornano (1974).
'use strict';
const FC={cen:'#cc8f27',exd:'#3a63d6',sin:'#e0564e',eco:'#3e9f63',des:'#5c9fe6',soc:'#d2689f',esd:'#9b1c31',sov:'#9479d6',alt:'#8a93a8'};   // famiglie politiche: l'estrema destra e la destra blu, la sinistra in rossi e rosa; ogni colore ha il nome accanto
const FONDO='#121b36',VUOTO='#1c2747',AFF='#a9c1ff';
const CITTA=[['75056','Parigi'],['13055','Marsiglia'],['69123','Lione'],['31555','Tolosa'],['06088','Nizza'],['44109','Nantes'],['34172','Montpellier'],['67482','Strasburgo'],['33063','Bordeaux'],['59350','Lilla']];
const PLM={'75056':'751','69123':'6938','13055':'132'},BASE={'751':75100,'6938':69380,'132':13200},CITTA_DI={'751':'75056','6938':'69123','132':'13055'};
const ARR=/^(751\d\d|6938\d|132\d\d)$/,pre_=c=>c.startsWith('6938')?'6938':c.slice(0,3),narr=c=>+c-BASE[pre_(c)];   // arrondissement: 75101-75120, 69381-69389, 13201-13216
let S,M,E,T=0,MODO='primo',CAND=0;               // dati, mappa, elezione scelta, turno, modo delle mappe
const R={com:null,geo:null,cache:{},seggi:{}};

// ---------- colori ----------
const hex=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),rgb=a=>'#'+a.map(x=>Math.round(Math.max(0,Math.min(255,x))).toString(16).padStart(2,'0')).join('');
const mescola=(a,b,t)=>{const x=hex(a),y=hex(b);return rgb(x.map((v,i)=>v*t+y[i]*(1-t)))};    // t=1: tutto a
function colori(el){   // un colore per candidato: la famiglia, piu' chiaro o piu' scuro per il secondo e il terzo della stessa famiglia
  const n={},voti=el.turni[0].ufficiale.riga.slice(5),ord=el.candidati.map((c,i)=>i).sort((a,b)=>voti[b]-voti[a]),out=[];
  ord.forEach(i=>{const f=el.candidati[i].famiglia,k=n[f]=(n[f]||0)+1,b=FC[f];out[i]=k==1?b:k==2?mescola(b,'#ffffff',.6):mescola(b,'#000000',.62)});return out}
const cognome=c=>c.nome.replace(/^\S+\s/,'');                                  // senza il nome di battesimo: de Gaulle, Le Pen, Giscard d'Estaing

// ---------- numeri ----------
const quota=(r,i)=>!r?null:r.q?r.q[i]:r[4]?100*r[5+i]/r[4]:null;
const affl=r=>!r?null:r.q?r.p:r[0]?100*r[1]/r[0]:null;
const nv=r=>r&&!r.q?r.length-5:r?.q?.length||0;
const primo=r=>{let b=-1,v=-1;for(let i=0;i<nv(r);i++){const q=quota(r,i);if(q>v){v=q;b=i}}return b};
const secondo=(r,p)=>{let b=-1,v=-1;for(let i=0;i<nv(r);i++){if(i==p)continue;const q=quota(r,i);if(q>v){v=q;b=i}}return b};
const tur=()=>E.turni[T],ci=i=>tur().cand[i],cc=i=>E.candidati[ci(i)],col=i=>E.col[ci(i)];
const p1=x=>x==null?'–':num(x,1)+'%';

// ---------- avvio ----------
(async()=>{
  try{
    const [s,m]=await Promise.all(['dati/risultati/storia.json','dati/risultati/mappa-dip.json'].map(u=>fetch(u,{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error(u);return r.json()})));
    S=s;M=m;M.riq.forEach(q=>M.p[q.c].n=q.n);M.p['75'].n='Parigi';[...Object.values(M.p).map(p=>[p,'n']),...S.elezioni.flatMap(e=>e.candidati.map(c=>[c,'nome']))].forEach(([o,k])=>o[k]=o[k].replace(/'/g,'’'));S.elezioni.forEach(e=>e.col=colori(e));
  }catch(e){console.error(e);$('stato').textContent='Non è stato possibile caricare i dati. Riprova tra qualche minuto.';return}
  $('stato').hidden=true;$('tutto').hidden=false;
  $('anni').replaceChildren(...S.elezioni.map(e=>{const b=el('button',String(e.anno));b.type='button';b.dataset.a=e.anno;b.onclick=()=>scegli(e.anno,T);return b}));
  $('turni').querySelectorAll('button').forEach(b=>b.onclick=()=>scegli(E.anno,+b.dataset.t));
  const h=location.hash.match(/^#(\d{4})(?:-([12]))?/),a=h&&S.elezioni.find(e=>e.anno==h[1])?+h[1]:S.elezioni.at(-1).anno;
  tutte();tempo();
  $('bapri').onclick=apriComuni;
  scegli(a,h?.[2]?h[2]-1:1,true);
  condividi('Come ha votato la Francia: le presidenziali dal 1965, comune per comune');
})();

function scegli(anno,t,prima){
  E=S.elezioni.find(e=>e.anno==anno);T=t;
  if(CAND>=tur().cand.length)CAND=0;
  $('anni').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.a==anno));
  {const g=$('anni'),b=g.querySelector('[aria-pressed=true]');g.scrollLeft=b.offsetLeft-g.offsetLeft-(g.clientWidth-b.offsetWidth)/2;requestAnimationFrame(()=>$('undici').scrollLeft=g.scrollLeft)}   // sul telefono gli anni scorrono: quello scelto resta in vista
  $('turni').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.t==t));
  if(!prima)history.replaceState(null,'','#'+anno+'-'+(t+1));
  undici();kpi();nazionale();modi();mappaDip();oltre();
  if(R.geo)caricaAnno().then(()=>{disegnaComuni(true);dettaglioComune(R.sel)});
  citta();
  document.querySelectorAll('#btutte tr[data-a]').forEach(r=>r.classList.toggle('sel',r.dataset.a==anno));
}
const giorno=d=>lungo(d);

// ---------- undici mappe in apertura ----------
// una per elezione, allineate ai pulsanti degli anni: il colore e' la famiglia del piu' votato in ogni dipartimento. Canvas e non SVG: sono quasi mille contorni
// la Corsica sta un po' piu' vicina alla costa, cosi' la mappa e' piu' grande
const MINI={x:4,y:1,w:592,h:590,cx:-40,cy:-20},LATO=200;let FORME;
function undici(){
  const box=$('undici');FORME??=Object.entries(M.p).filter(([c])=>c.length<3).map(([c,p])=>[c,new Path2D(p.d)]);
  if(!box.children.length){box.append(...S.elezioni.map(e=>{const b=el('button'),c=el('canvas');b.type='button';b.dataset.a=e.anno;c.width=LATO;c.height=Math.round(LATO*MINI.h/MINI.w);b.append(c);b.onclick=()=>scegli(e.anno,T);return b}));
    const a=$('anni');let chi;[[box,a],[a,box]].forEach(([x,y])=>{x.addEventListener('pointerdown',()=>chi=x);x.addEventListener('scroll',()=>{if(chi&&chi!=x)return;y.scrollLeft=x.scrollLeft},{passive:true})})}   // sul telefono mappe e anni scorrono insieme
  const viste=new Set(),tutte_=new Set(S.elezioni.flatMap(e=>e.turni.flatMap(t=>Object.values(t.dip).map(r=>e.candidati[t.cand[primo(r)]]?.famiglia))));   // la legenda ha le stesse voci nei due turni: se cambiasse altezza, i pulsanti scapperebbero da sotto il dito
  S.elezioni.forEach((e,i)=>{const b=box.children[i],t=e.turni[T],x=b.firstChild.getContext('2d'),k=LATO/MINI.w,inv={},vinti={};b.setAttribute('aria-pressed',e==E);
    for(const u in t.dip)(e.unita?.[u]||[u]).forEach(c=>inv[c]=u);
    x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,LATO,LATO);x.setTransform(k,0,0,k,-MINI.x*k,-MINI.y*k);x.lineWidth=1.5;x.lineJoin='round';
    FORME.forEach(([c,p])=>{const u=inv[c],r=u&&t.dip[u],q=r?primo(r):-1,f=q<0?null:e.candidati[t.cand[q]];if(f){viste.add(f.famiglia);if((e.unita?.[u]||[u])[0]==c)vinti[cognome(f)]=(vinti[cognome(f)]||0)+1}
      const cor=c=='2A'||c=='2B';if(cor)x.translate(MINI.cx,MINI.cy);x.fillStyle=x.strokeStyle=f?FC[f.famiglia]:VUOTO;x.fill(p);x.stroke(p);if(cor)x.translate(-MINI.cx,-MINI.cy)});
    const testo=`${e.anno}, ${T?'ballottaggio':'primo turno'}: `+Object.entries(vinti).sort((a,b)=>b[1]-a[1]).map(([n,v])=>`${n} in testa in ${quanti(v,'dipartimento','dipartimenti')}`).join(', ');b.setAttribute('aria-label',testo);b.title=testo});
  $('legu').replaceChildren(...ORDINE.filter(o=>tutte_.has(o)).map(o=>{const d=el('span',S.famiglie[o]);d.style.setProperty('--c',FC[o]);d.classList.toggle('spenta',!viste.has(o));return d}));
}

// ---------- riepilogo ----------
function kpi(){
  const t1=E.turni[0].ufficiale,t2=E.turni[1].ufficiale,v=t2.riga,w=v[5]>v[6]?0:1,c=E.candidati[t2.cand[w]],l=E.candidati[t2.cand[1-w]];
  const r=tur().ufficiale.riga,a=affl(r),p=primo(r),pc=cc(p);
  const box=(t,b,s)=>{const d=el('div');d.append(el('span',t),el('b',b),el('span',s));return d};
  $('kpi').replaceChildren(
    box('Eletto',cognome(c),`${num(100*v[5+w]/v[4],1)}% al ballottaggio contro ${cognome(l)}`),
    box(T?'Ballottaggio':'Primo turno',giorno(E.date[T]),T?'Due settimane dopo il primo turno':'Due settimane prima del ballottaggio'),
    box('Affluenza',num(a,1)+'%',`${mil(r[1])} votanti su ${mil(r[0])} iscritti`),
    box(T?'Distacco':'In testa al primo turno',T?num(Math.abs(100*(v[5]-v[6])/v[4]),1)+' punti':cognome(pc)+' '+num(quota(r,p),1)+'%',T?`${mil(Math.abs(v[5]-v[6]))} voti`:`davanti a ${cognome(cc(secondo(r,p)))} (${num(quota(r,secondo(r,p)),1)}%)`));
}

// ---------- voto nazionale ----------
function nazionale(){
  const u=tur().ufficiale,r=u.riga,n=nv(r),ord=[...Array(n).keys()].sort((a,b)=>r[5+b]-r[5+a]);
  $('tnaz').textContent=`Il voto nazionale, ${T?'ballottaggio':'primo turno'} ${pre('del',giorno(E.date[T]))}`;
  $('snaz').textContent=T?'I due candidati più votati al primo turno si sfidano al ballottaggio, due settimane dopo.':`${quanti(n,'candidato','candidati')}. Se nessuno supera la metà dei voti validi, i primi due vanno al ballottaggio.`;
  $('t3naz').textContent='Risultato ufficiale';
  const f=$('fnaz');f.replaceChildren('Tutta la Francia, con l’oltremare e l’estero. Fonte: ',Object.assign(el('a','Consiglio costituzionale'),{href:u.url,target:'_blank',rel:'noopener'}));
  const b=el('div',null,'b naz');
  ord.forEach(i=>{const c=cc(i),q=quota(r,i),n=el('span',null,'chi');n.style.setProperty('--c',col(i));
    n.append(el('i',null,'pt'));const s=el('span');s.append(el('span',c.nome,'n'),el('span',c.partito,'p'));n.append(s);
    const t=el('div',null,'t'),x=el('i');x.style.width=Math.max(.3,q)+'%';x.style.setProperty('--c',col(i));t.append(x);
    const v=el('b',num(q,2)+'%');v.append(el('small',mil(r[5+i])));b.append(n,t,v)});
  $('bnaz').replaceChildren(b);
  const c=$('cnaz'),riga=(k,v,s)=>{const d=el('div');d.append(el('span',k),el('b',v));if(s)d.append(el('small',s));return d};
  c.replaceChildren(riga('Iscritti',mil(r[0])),riga('Votanti',mil(r[1]),num(affl(r),2)+'%'),
    r[2]==null?riga('Bianche e nulle',mil(r[3]),num(100*r[3]/r[1],2)+'% dei votanti'):riga('Bianche',mil(r[2]),num(100*r[2]/r[1],2)+'% dei votanti'),
    ...(r[2]==null?[]:[riga('Nulle',mil(r[3]),num(100*r[3]/r[1],2)+'% dei votanti')]),riga('Voti validi',mil(r[4])));
  esporta('inaz',`presidenziali-${tag()}`,`Presidenziali ${qui()}`,()=>immagineR(`Presidenziali ${qui()}`,`Risultato ufficiale ${pre('del',giorno(E.date[T]))} · affluenza ${num(affl(r),1)}%`,[['',barreSvg(ord,r)]]));
}
function barreSvg(ord,r){   // le barre nazionali in SVG, per l'immagine da salvare
  const h=34,W=900,s=sv('svg',{viewBox:`0 0 ${W} ${ord.length*h+4}`,width:W,height:ord.length*h+4});
  ord.forEach((i,k)=>{const y=k*h,q=quota(r,i);s.append(sv('text',{x:0,y:y+21,class:'n'},cc(i).nome),sv('rect',{x:300,y:y+8,width:480,height:16,fill:'#22305a',rx:2}),sv('rect',{x:300,y:y+8,width:Math.max(2,4.8*q),height:16,fill:col(i),rx:2}),sv('text',{x:W,y:y+21,'text-anchor':'end',class:'n'},num(q,1)+'%'))});
  return s}

// ---------- modi delle mappe ----------
function modi(){
  const voci=[['primo','Il più votato'],['cand','Un candidato'],['affl','Affluenza']];
  for(const [g,l,s] of [['mdip','ldip','cdip'],['mcom','lcom','ccom']]){
    $(g).replaceChildren(...voci.map(([k,n])=>{const b=el('button',n);b.type='button';b.setAttribute('aria-pressed',k==MODO);b.onclick=()=>{MODO=k;modi();mappaDip();if(R.geo)disegnaComuni(true)};return b}));
    $(l).hidden=MODO!='cand';
    const ord=[...Array(tur().cand.length).keys()].sort((a,b)=>tur().ufficiale.riga[5+b]-tur().ufficiale.riga[5+a]);
    scelta($(s),ord.map(i=>[i,cc(i).nome]),CAND);$(s).onchange=e=>{CAND=+e.target.value;modi();mappaDip();if(R.geo)disegnaComuni(true)}}
}
// classi: primo candidato per quota del vincitore; candidato e affluenza per quantili
function scala(valori){
  const v=valori.filter(x=>x!=null).sort((a,b)=>a-b);if(!v.length)return[];
  const q=[.2,.4,.6,.8].map(p=>v[Math.floor(p*(v.length-1))]),passo=v.at(-1)-v[0]>20?1:.5;
  return [...new Set(q.map(x=>Math.round(x/passo)*passo))]}
const classe=(x,s)=>{let k=0;while(k<s.length&&x>=s[k])k++;return k};
function tinta(r,s){   // colore di un'unita' (dipartimento o comune) nel modo scelto
  if(!r)return VUOTO;
  if(MODO=='primo'){const p=primo(r);if(p<0)return VUOTO;const q=quota(r,p),k=T?classe(q,[55,60,70]):classe(q,[30,40,50]);return mescola(col(p),FONDO,[.42,.62,.82,1][k])}
  const x=MODO=='cand'?quota(r,CAND):affl(r);if(x==null)return VUOTO;
  return mescola(MODO=='cand'?col(CAND):AFF,FONDO,.18+.82*classe(x,s)/Math.max(1,s.length))}
function legenda(box,s,vinti){   // la legenda della mappa; i gruppi restano in box._G per le immagini da salvare
  const pc=x=>num(x,x%1?1:0),G=[],art=(p,x)=>(/^0(,|$)/.test(x)?{del:'dello ',il:'lo '}[p]:/^(8\d?|11|1)(,|$)/.test(x)?{del:'dell’',il:'l’'}[p]:p+' ')+x;
  if(MODO=='primo'){
    G.push({v:vinti.map(i=>[col(i),cognome(cc(i))])});
    const b=T?['meno del 55%','55-60%','60-70%','oltre il 70%']:['meno del 30%','30-40%','40-50%','oltre il 50%'];
    G.push({t:'Intensità: quota del più votato',v:b.map((x,k)=>[mescola('#c8d2ea',FONDO,[.42,.62,.82,1][k]),x])});
  }else{
    const c=MODO=='cand'?col(CAND):AFF,n=s.length+1;
    G.push({t:MODO=='cand'?`${cognome(cc(CAND))}, quota dei voti validi`:'Votanti su iscritti',v:[...Array(n).keys()].map(k=>[mescola(c,FONDO,.18+.82*k/Math.max(1,s.length)),k==0?`meno ${art('del',pc(s[0]))}%`:k==n-1?`oltre ${art('il',pc(s[k-1]))}%`:`${pc(s[k-1])}-${pc(s[k])}%`]).slice(s[0]==0?1:0)})}
  box._G=G;box.classList.toggle('scala',MODO!='primo');
  box.replaceChildren(...G.flatMap(g=>{
    if(!g.t)return g.v.map(([c,x])=>{const d=el('span',x);d.style.setProperty('--c',c);return d});
    const w=el('div',null,'int');w.append(el('small',g.t),...g.v.map(([c,x])=>{const d=el('i',x);d.style.setProperty('--c',c);return d}));return [w]}))}

// ---------- immagini da salvare o copiare ----------
// i pulsanti «Salva immagine» e «Copia immagine» come nelle altre pagine; fare() disegna l'immagine (una promessa di PNG)
const FONTE_R='Elaborazione di Daniele Angrisani su dati pubblici (Consiglio costituzionale, Ministero dell’Interno, CDSP, Cagé-Piketty)';
function esporta(id,nome,titolo,fare){const b=$(id);conIcona(b,'scarica');b.setAttribute('aria-label','Salva immagine: '+titolo);
  b.onclick=async()=>{b.disabled=true;try{await consegna(await fare(),nome,titolo)}catch(e){console.error(e);mostraEsito(b,'Non riuscito')}b.disabled=false};
  pulsanteCopia(b,'Copia immagine',fare)}
const qui=()=>`${E.anno}, ${T?'ballottaggio':'primo turno'}`,tag=()=>`${E.anno}-${T?'ballottaggio':'primo-turno'}`;
// legenda disegnata dentro un SVG: in colonna da (x,y), oppure in riga fino alla larghezza w
function legendaSvg(svg,G,x,y,w){
  let cx=x,cy=y;const riga=18;
  G.forEach(g=>{
    if(g.t){if(w&&cx>x){cx=x;cy+=riga+4}svg.append(sv('text',{x:cx,y:cy+12,fill:'#9aa6c4',style:'font-size:13px'},g.t));cy+=riga+2;if(w)cx=x}
    g.v.forEach(([c,t])=>{const lw=w?34+t.length*7.2:0;if(w&&cx+lw>x+w){cx=x;cy+=riga+4}
      svg.append(sv('rect',{x:cx,y:cy+1,width:22,height:13,rx:2,fill:c}),sv('text',{x:cx+30,y:cy+12,class:'n',style:'font-size:14px'},t));
      if(w)cx+=lw+10;else cy+=riga+4});
    if(w){cx=x;cy+=riga+8}else cy+=8});
  return cy}
// la mappa dei dipartimenti con la legenda accanto
function mappaSvg(){
  const s=$('gdip').querySelector('svg').cloneNode(true),L=250;
  s.setAttribute('viewBox',`0 0 ${M.w+L} ${M.h}`);legendaSvg(s,$('legdip')._G||[],M.w+24,20);return s}
// una tabella come SVG: celle di testo o [colore, testo]; i numeri allineati a destra
function tabellaSvg(testa,righe){
  const cv=el('canvas').getContext('2d');cv.font='14px sans-serif';
  const txt=c=>Array.isArray(c)?c[1]:String(c??''),dx=c=>Array.isArray(c)?18:0,numero=c=>!Array.isArray(c)&&/^[\d.,%–+\s]+$/.test(txt(c));
  const lar=testa.map((h,j)=>Math.max(cv.measureText(h).width,...righe.map(r=>cv.measureText(txt(r[j])).width+dx(r[j])))+28);
  const W=lar.reduce((a,b)=>a+b,0),H=34*(righe.length+1),s=sv('svg',{viewBox:`0 0 ${W} ${H}`});
  const xs=lar.reduce((a,w,j)=>(a.push((a[j]??0)+w),a),[0]);
  testa.forEach((h,j)=>{const dLATO=righe.some(r=>numero(r[j]))&&j;s.append(sv('text',dLATO?{x:xs[j+1]-14,y:22,'text-anchor':'end',fill:'#9aa6c4',style:'font-size:14px;font-weight:600'}:{x:xs[j],y:22,fill:'#9aa6c4',style:'font-size:14px;font-weight:600'},h))});
  righe.forEach((r,i)=>{const y=34*(i+1);s.append(sv('rect',{x:0,y,width:W,height:1,fill:'#2b3a66'}));
    r.forEach((c,j)=>{if(Array.isArray(c))s.append(sv('rect',{x:xs[j],y:y+11,width:11,height:11,rx:2,fill:c[0]}));
      s.append(sv('text',numero(c)&&j?{x:xs[j+1]-14,y:y+22,'text-anchor':'end',class:'n',style:'font-size:14px'}:{x:xs[j]+dx(c),y:y+22,class:'n',style:'font-size:14px'},txt(c)))})});
  return s}
// gli SVG costruiti per le immagini si mettono per un momento nella pagina, fuori vista: immagine() legge i loro stili calcolati
async function immagineR(titolo,sotto,blocchi){
  const g=el('div',null,'g');g.style.cssText='position:absolute;left:-10000px;top:0;width:1000px';document.body.append(g);
  blocchi.forEach(([,s])=>g.append(s));
  try{return await immagine(titolo,sotto,blocchi,FONTE_R)}finally{g.remove()}}
// la mappa dei comuni: il canvas com'e' ora (con lo zoom scelto), con titolo, legenda e fonte
async function fotoComuni(titolo,sotto){
  await document.fonts?.ready;
  const C=getComputedStyle(document.documentElement),v=k=>C.getPropertyValue(k).trim(),tela=$('tela'),W=1600,Mg=70,L=320,mw=W-2*Mg-L-30,mh=mw*tela.height/tela.width;
  const cv=el('canvas'),x=cv.getContext('2d');cv.width=W;cv.height=Math.round(200+mh+90);
  x.fillStyle=v('--bg');x.fillRect(0,0,W,cv.height);['#3558d4','#fff','#e1000f'].forEach((c,i)=>{x.fillStyle=c;x.fillRect(i*W/3,0,W/3+1,12)});
  x.fillStyle=v('--fg');x.font=`600 50px ${v('--serif')}`;x.fillText(titolo,Mg,96);x.fillStyle=v('--mut');x.font=`400 27px ${v('--sans')}`;x.fillText(sotto,Mg,142);
  x.drawImage(tela,Mg,190,mw,mh);
  let y=200;const lx=Mg+mw+30;
  ($('legcom')._G||[]).forEach(g=>{if(g.t){x.fillStyle=v('--mut');x.font=`400 22px ${v('--sans')}`;g.t.split(', ').forEach((p,k,a)=>{x.fillText(p+(k<a.length-1?',':''),lx,y+20);y+=30});y+=4}
    g.v.forEach(([c,t])=>{x.fillStyle=c;x.beginPath();x.roundRect(lx,y,34,22,4);x.fill();x.fillStyle=v('--fg');x.font=`400 24px ${v('--sans')}`;x.fillText(t,lx+46,y+19);y+=36});y+=18});
  x.fillStyle=v('--mut');x.font=`400 23px ${v('--sans')}`;x.fillText(FONTE_R,Mg,cv.height-32);
  return new Promise(ok=>cv.toBlob(ok,'image/png'))}

// ---------- mappa dei dipartimenti ----------
function unita(){   // codice nei dati -> dipartimenti di oggi da colorare
  const u=E.unita||{},out={};for(const k in tur().dip)out[k]=u[k]||[k];return out}
function mappaDip(){
  const D=tur().dip,U=unita(),inv={};for(const k in U)U[k].forEach(c=>inv[c]=k);
  const s=MODO=='primo'?[]:scala(Object.values(D).map(r=>MODO=='cand'?quota(r,CAND):affl(r)));
  const svg=sv('svg',{viewBox:`0 0 ${M.w} ${M.h}`,role:'img','aria-label':'Mappa dei dipartimenti'}),vinti=new Set();
  const gp=sv('g');svg.append(gp);
  for(const [c,p] of Object.entries(M.p)){const k=inv[c],r=k?D[k]:null;if(r&&MODO=='primo')vinti.add(primo(r));
    // i dipartimenti di oggi che nel 1965-1974 erano uno solo (Senna, Senna e Oise, Corsica) si disegnano senza confini interni
    const unito=k&&U[k].length>1,f=tinta(r,s),e=sv('path',{d:p.d,fill:f,stroke:unito?f:'#0b1228','stroke-width':.6,'data-c':c,'data-k':k||''});unito?gp.prepend(e):gp.append(e)}
  // riquadri dell'oltremare: lo sfondo prende un velo del colore, perche' alcune isole sono troppo piccole per vedersi
  const CORTO={'975':'St-Pierre','977':'St-Barthélemy','978':'St-Martin','988':'N. Caledonia','987':'Polinesia','986':'Wallis e F.'};
  M.riq.forEach(q=>{const k=inv[q.c],r=k?D[k]:null;gp.prepend(sv('rect',{x:q.x,y:q.y,width:q.w,height:q.h,fill:r?tinta(r,s):'none','fill-opacity':.28,stroke:'#2b3a66','stroke-width':1,rx:3,'data-c':q.c,'data-k':k||''}));svg.append(sv('text',{x:q.x+q.w/2,y:q.y+q.h+13,'text-anchor':'middle',class:'pic'},CORTO[q.c]||q.n))});
  // estero: la casella libera della seconda riga
  const ul=M.riq.at(-1),ex={x:ul.x+ul.w+8,y:ul.y,w:ul.w,h:ul.h},zz=tur().fuori?.ZZ;
  svg.append(sv('rect',{x:ex.x,y:ex.y,width:ex.w,height:ex.h,fill:zz?tinta(zz,s):VUOTO,stroke:'#2b3a66',rx:3,'data-k':'ZZ','data-c':'ZZ',class:'zz'}),sv('text',{x:ex.x+ex.w/2,y:ex.y+ex.h/2+5,'text-anchor':'middle',class:'pic',style:'pointer-events:none'},'Estero'),sv('text',{x:ex.x+ex.w/2,y:ex.y+ex.h+13,'text-anchor':'middle',class:'pic'},'Estero'));
  if(zz&&MODO=='primo')vinti.add(primo(zz));
  const g=$('gdip');g.replaceChildren(svg);
  const nome=(k,c)=>k=='ZZ'?'Francesi all’estero':E.unita?.[k]?.length>1?{'75':'Senna (oggi Parigi, Hauts-de-Seine, Seine-Saint-Denis, Val-de-Marne)','78':'Senna e Oise (oggi Yvelines, Essonne, Val-d’Oise)','20':'Corsica'}[k]:M.p[c]?.n;
  const riga=k=>k=='ZZ'?zz:D[k];
  const mostra=e=>{const t=e.target.closest('[data-k]');if(!t||!t.dataset.k){via(g);return}const k=t.dataset.k,r=riga(k);if(!r){via(g);return}
    const p=primo(r),a=secondo(r,p),righe=[nome(k,t.dataset.c),`${cognome(cc(p))} ${p1(quota(r,p))} · ${cognome(cc(a))} ${p1(quota(r,a))}`];
    if(MODO=='cand')righe.push(`${cognome(cc(CAND))} ${p1(quota(r,CAND))}`);righe.push('Affluenza '+p1(affl(r)));fumetto(g,e,righe)};
  tocca(svg,mostra,()=>via(g));
  svg.onclick=e=>{const t=e.target.closest('[data-k]');if(t?.dataset.k)dettaglioDip(t.dataset.k,nome(t.dataset.k,t.dataset.c),riga(t.dataset.k))};
  legenda($('legdip'),s,[...vinti].sort((a,b)=>tur().ufficiale.riga[5+b]-tur().ufficiale.riga[5+a]));
  const n=Object.keys(D).length;
  $('t3dip').textContent=`${E.anno}, ${T?'ballottaggio':'primo turno'}`;
  $('fdip').textContent=MODO=='primo'?'Il candidato più votato in ogni dipartimento; il colore è più intenso dove ha preso una quota maggiore.':MODO=='cand'?`La quota di ${cc(CAND).nome} in ogni dipartimento, in fasce con un numero simile di dipartimenti.`:'La quota degli iscritti che hanno votato, in fasce con un numero simile di dipartimenti.';
  $('sdip').textContent=E.anno<=1988?`Solo la Francia metropolitana: per gli anni prima del 1995 non ci sono dati aperti dell’oltremare.${E.anno==1974&&!T?' In molti dipartimenti ci sono solo le percentuali: le fonti che riportano i voti non concordano.':''}`:E.anno<2012?'Il voto all’estero e quello di alcuni territori d’oltremare non sono nei file pubblicati per questa elezione.':'Tocca un dipartimento per vederne i risultati.';
  esporta('idip',`mappa-dipartimenti-${tag()}`,`Mappa dei dipartimenti, ${qui()}`,()=>immagineR(`Presidenziali ${qui()}`,$('fdip').textContent,[['',mappaSvg()]]));
  $('ddip').replaceChildren();
}
function tabellaRisultati(r,box,extra){   // candidati in ordine di voti, con barra
  const n=nv(r),ord=[...Array(n).keys()].sort((a,b)=>quota(r,b)-quota(r,a)),b=el('div',null,'b lungo');
  ord.forEach(i=>{const s=el('span',cognome(cc(i)),'nc');s.style.setProperty('--c',col(i));const t=el('div',null,'t'),x=el('i');x.style.width=Math.max(.3,quota(r,i))+'%';x.style.setProperty('--c',col(i));t.append(x);
    const v=el('b',num(quota(r,i),1)+'%');if(!r.q)v.append(el('small',mil(r[5+i])));b.append(s,t,v)});
  box.append(b);
  const p=el('p',null,'m');p.textContent=r.q?`Affluenza ${p1(r.p)}. Solo percentuali (fonte: Laurent de Boissieu): le fonti che riportano i voti non concordano.`:`Iscritti ${mil(r[0])} · votanti ${mil(r[1])} (${p1(affl(r))}) · ${r[2]==null?'bianche e nulle '+mil(r[3]):'bianche '+mil(r[2])+', nulle '+mil(r[3])} · voti validi ${mil(r[4])}`;
  box.append(p);if(extra)box.append(extra)}
function dettaglioDip(k,nome,r){
  const box=$('ddip');box.replaceChildren();if(!r)return;
  const h=el('div',null,'testa');const d=el('div');d.append(el('h3',nome),el('p',`${E.anno}, ${T?'ballottaggio':'primo turno'}`,'m'));h.append(d);
  const x=el('button','Chiudi');x.type='button';x.onclick=()=>box.replaceChildren();h.append(x);box.append(h);
  let nota=null;
  const ft=tur().fonte_dip?.[k];if(ft){nota=el('p',{cdsp:'Fonte: CDSP (somma delle circoscrizioni).',cp:'Fonte: J. Cagé e T. Piketty (somma dei comuni); il dato del CDSP non corrisponde alle percentuali di Laurent de Boissieu.',boissieu:''}[ft],'m')}
  if(tur().incompleti?.includes(k)){const s='Nella raccolta di Cagé e Piketty mancano alcuni comuni di questo dipartimento: nella mappa dei comuni restano senza colore.';if(nota?.textContent)nota.textContent+=' '+s;else nota=el('p',s,'m')}
  if(tur().dubbi?.includes(k))nota=el('p','Per questo dipartimento il CDSP e la raccolta di Cagé e Piketty danno risultati che differiscono di oltre un punto: mostriamo quelli del CDSP.','m nota');
  tabellaRisultati(r,box,nota);
  if(R.geo&&k!='ZZ'){const a=el('button','Vedi i comuni sulla mappa');a.type='button';a.onclick=()=>{zoomDip((E.unita?.[k]||[k])[0]);$('com').scrollIntoView({behavior:'smooth'})};box.append(a)}
  box.scrollIntoView({block:'nearest',behavior:'smooth'})}

// ---------- oltremare ed estero ----------
function oltre(){
  const D=tur().dip,box=$('boltre'),righe=[];
  const nomi={'971':'Guadalupa','972':'Martinica','973':'Guyana','974':'Riunione','976':'Mayotte','975':'Saint-Pierre e Miquelon','977':'Saint-Barthélemy','978':'Saint-Martin','986':'Wallis e Futuna','987':'Polinesia francese','988':'Nuova Caledonia'};
  for(const k in nomi)if(D[k])righe.push([nomi[k],D[k]]);
  if(tur().fuori?.ZZ)righe.push(['Francesi all’estero',tur().fuori.ZZ]);
  $('toltre').hidden=!righe.length;$('t3oltre').textContent=qui()[0].toUpperCase()+qui().slice(1);
  if(righe.length)esporta('ioltre',`oltremare-${tag()}`,`Oltremare ed estero, ${qui()}`,()=>immagineR(`Oltremare ed estero, ${qui()}`,'Iscritti, affluenza e i due candidati più votati',[['',tabellaSvg(['Territorio','Iscritti','Affluenza','Primo','Secondo'],righe.map(([n,r])=>{const p=primo(r),s=secondo(r,p);return [n,mil(r[0]),p1(affl(r)),[col(p),`${cognome(cc(p))} ${p1(quota(r,p))}`],[col(s),`${cognome(cc(s))} ${p1(quota(r,s))}`]]}))]]));
  if(!righe.length){box.replaceChildren(el('p',E.anno<=1988?'Per questa elezione non ci sono dati aperti dell’oltremare e dell’estero: quei voti sono compresi solo nel totale nazionale.':'Nessun dato.','m'));$('soltre').textContent='';return}
  $('soltre').textContent=E.anno<2012?'Il voto all’estero e quello degli altri territori d’oltremare non sono nei file pubblicati per questa elezione: sono compresi solo nel totale nazionale.':'';
  const t=el('table',null,'tolt'),h=el('tr');['Territorio','Iscritti','Affluenza','Primo','Secondo'].forEach(x=>h.append(el('th',x)));const th=el('thead');th.append(h);const tb=el('tbody');
  righe.forEach(([n,r])=>{const p=primo(r),s=secondo(r,p),tr=el('tr');const c=(i)=>{const d=el('td');const sp=el('span',`${cognome(cc(i))} ${p1(quota(r,i))}`,'nc');sp.style.setProperty('--c',col(i));d.append(sp);return d};
    tr.append(el('td',n),el('td',mil(r[0])),el('td',p1(affl(r))),c(p),c(s));tb.append(tr)});
  t.append(th,tb);const w=el('div',null,'w');w.append(t);box.replaceChildren(w)}

// ---------- tutte le elezioni e famiglie nel tempo ----------
function tutte(){
  const t=el('table',null,'ttutte'),h=el('tr');['Anno','Eletto','Ballottaggio','Sconfitto','Affluenza 1º turno','Affluenza ballottaggio'].forEach(x=>h.append(el('th',x)));const th=el('thead');th.append(h);const tb=el('tbody');
  S.elezioni.forEach(e=>{const u=e.turni[1].ufficiale,v=u.riga,w=v[5]>v[6]?0:1,c=e.candidati[u.cand[w]],l=e.candidati[u.cand[1-w]],tr=el('tr');tr.dataset.a=e.anno;tr.tabIndex=0;
    const nm=(x,i,q)=>{const s=el('span',x.nome,'nc');s.style.setProperty('--c',e.col[i]);const d=el('td'),n=el('span');n.append(s,el('small',' '+x.partito));d.append(n);if(q)d.append(el('b',q,'pc'));return d};   // pc: il voto dello sconfitto, solo sul telefono
    tr.append(el('td',String(e.anno)),nm(c,u.cand[w]),el('td',num(100*v[5+w]/v[4],1)+'%'),nm(l,u.cand[1-w],num(100*v[6-w]/v[4],1)+'%'),el('td',p1(affl(e.turni[0].ufficiale.riga))),el('td',p1(affl(v))));
    tr.onclick=()=>{scegli(e.anno,T);$('scelta').scrollIntoView({behavior:'smooth'})};tr.onkeydown=k=>{if(k.key=='Enter')tr.onclick()};tb.append(tr)});
  t.append(th,tb);const w=el('div',null,'w');w.append(t);$('btutte').replaceChildren(w);
  esporta('itutte','presidenziali-1965-2022','Tutte le elezioni',()=>immagineR('Le presidenziali francesi dal 1965','Chi ha vinto il ballottaggio, con quale risultato, e l’affluenza ai due turni',[['',tabellaSvg(['Anno','Eletto','Ballottaggio','Sconfitto','Affluenza 1º turno','Affluenza ballottaggio'],S.elezioni.map(e=>{const u=e.turni[1].ufficiale,v=u.riga,w=v[5]>v[6]?0:1;return [String(e.anno),[e.col[u.cand[w]],e.candidati[u.cand[w]].nome],num(100*v[5+w]/v[4],1)+'%',[e.col[u.cand[1-w]],e.candidati[u.cand[1-w]].nome],p1(affl(e.turni[0].ufficiale.riga)),p1(affl(v))]}))]]))}
const ORDINE=['esd','sin','soc','eco','cen','des','sov','exd','alt'];
function barreTempo(W){   // una barra per elezione; W e' la larghezza vera in pixel, cosi' i numeri restano leggibili anche sul telefono
  const h=W<560?24:30,g=W<560?8:10,lx=W<560?38:46,s=sv('svg',{viewBox:`0 0 ${W} ${S.elezioni.length*(h+g)}`,role:'img','aria-label':'Quote delle famiglie politiche al primo turno, dal 1965 al 2022'});
  S.elezioni.forEach((e,k)=>{const r=e.turni[0].ufficiale.riga,f={};e.candidati.forEach((c,i)=>f[c.famiglia]=(f[c.famiglia]||0)+100*r[5+i]/r[4]);
    let x=lx;const y=k*(h+g);s.append(sv('text',{x:0,y:y+h/2+5,class:'n'},String(e.anno)));
    ORDINE.forEach(o=>{if(!f[o])return;const w=(W-lx)*f[o]/100,rc=sv('rect',{x:x+1,y,width:Math.max(0,w-2),height:h,fill:FC[o],rx:2,'data-f':o,'data-a':e.anno});s.append(rc);
      if(w>(W>=560?34:f[o]<9.5?16:22))s.append(sv('text',{x:x+w/2,y:y+h/2+(W<560?4:5),'text-anchor':'middle',class:'in',style:'fill:#0b1228;font-weight:700'},Math.round(f[o])));x+=w})});
  return s}
function tempo(){
  const box=$('btempo');box.className='g';let largo=0;
  const fai=()=>{const W=Math.max(300,Math.round(box.clientWidth||900));if(Math.abs(W-largo)<8)return;largo=W;const s=barreTempo(W);box.replaceChildren(s);
    tocca(s,e=>{const t=e.target.closest('[data-f]');if(!t){via(box);return}const el_=S.elezioni.find(x=>x.anno==t.dataset.a),r=el_.turni[0].ufficiale.riga,o=t.dataset.f;
      const chi=el_.candidati.map((c,i)=>[c,100*r[5+i]/r[4]]).filter(([c])=>c.famiglia==o).sort((a,b)=>b[1]-a[1]);
      fumetto(box,e,[`${S.famiglie[o]}, ${t.dataset.a}: ${num(chi.reduce((a,b)=>a+b[1],0),1)}%`,...chi.map(([c,q])=>`${c.nome} ${num(q,1)}%`)])},()=>via(box))};
  fai();if(!box._ro){box._ro=new ResizeObserver(fai);box._ro.observe(box)}
  $('legtempo').replaceChildren(...ORDINE.map(o=>{const d=el('span',S.famiglie[o]);d.style.setProperty('--c',FC[o]);return d}));
  esporta('itempo','famiglie-politiche-1965-2022','Il voto al primo turno per famiglia politica',()=>{   // l'immagine resta larga 900, come prima
    const W=900,c=barreTempo(W),H=S.elezioni.length*40,fine=legendaSvg(c,[{v:ORDINE.map(o=>[FC[o],S.famiglie[o]])}],0,H+14,W);c.setAttribute('viewBox',`0 0 ${W} ${fine}`);
    return immagineR('Come è cambiato il voto in Francia','Quota dei voti validi per famiglia politica al primo turno delle presidenziali, 1965-2022',[['',c]])})}
// ---------- comuni ----------
async function apriComuni(){
  const b=$('bapri');b.disabled=true;b.textContent='Caricamento…';
  try{
    const [g,rg]=await Promise.all(['mappa-comuni','mappa-regioni'].map(n=>fetch(`dati/risultati/${n}.json`).then(r=>{if(!r.ok)throw 0;return r.json()})));
    const q=g.q;R.geo={w:g.w,h:g.h,c:g.c.map(([cod,n,anelli])=>{const p=new Path2D();let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
      anelli.forEach(a=>{let x=a[0],y=a[1];p.moveTo(x/q,y/q);for(let i=2;i<a.length;i+=2){x+=a[i];y+=a[i+1];p.lineTo(x/q,y/q);if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}p.closePath()});
      return {cod,n:n.replace(/'/g,'’'),p,b:[x0/q,y0/q,x1/q,y1/q],d:cod.startsWith('97')||cod.startsWith('98')?cod.slice(0,3):cod.slice(0,2),cerca:norm(n)+({'75056':' parigi','69123':' lione','13055':' marsiglia','31555':' tolosa','06088':' nizza','67482':' strasburgo','59350':' lilla'}[cod]||'')}})};
    R.per=Object.fromEntries(R.geo.c.map(c=>[c.cod,c]));
    griglia();R.par=riquadroParigi();R.reg=regioni(rg);
    await caricaAnno();
  }catch(e){console.error(e);b.disabled=false;b.textContent='Riprova';$('ncom').textContent='Non è stato possibile caricare la mappa.';return}
  $('apri').hidden=true;$('cbox').hidden=false;
  impostaTela();R.vista=null;disegnaComuni(true);citta();
  $('qcom').oninput=cerca;
  $('ztutta').onclick=()=>{chiudiRegione();vola(fissa(null));$('zpiu').focus({preventScroll:true})};   // il pulsante sparisce: chi usa la tastiera resta sui comandi della mappa
  $('zpiu').onclick=()=>zoom(1.6);$('zmeno').onclick=()=>zoom(1/1.6);
}
const norm=s=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
async function caricaAnno(){
  if(!R.cache[E.anno]){const t=$('ncom');t.textContent='Caricamento dei risultati…';R.cache[E.anno]=await fetch(`dati/risultati/comuni/${E.anno}.json`).then(r=>r.json());t.textContent=''}
  R.com=R.cache[E.anno]}
function griglia(){   // indice spaziale per trovare il comune sotto il dito
  const G=R.G={n:60,w:R.geo.w/60,h:R.geo.h/60,c:new Map()};
  R.geo.c.forEach((c,i)=>{for(let x=Math.floor(c.b[0]/G.w);x<=Math.floor(c.b[2]/G.w);x++)for(let y=Math.floor(c.b[1]/G.h);y<=Math.floor(c.b[3]/G.h);y++){const k=x*1000+y;if(!G.c.has(k))G.c.set(k,[]);G.c.get(k).push(i)}})}
function datoComune(cod){   // riga del comune nel turno scelto; null se manca. Parigi, Lione e Marsiglia: arrondissement se ci sono
  const t=R.com['t'+(T+1)],a=R.com['arr'+(T+1)];
  if(ARR.test(cod))return a?.[cod]||null;
  return t?.[cod]||null}
const usaArr=cod=>{const a=R.com['arr'+(T+1)];return a&&Object.keys(a).some(k=>k.startsWith(PLM[cod]))};
function visibile(c){   // la citta' intera o i suoi arrondissement, non entrambi
  if(PLM[c.cod])return !usaArr(c.cod);
  if(ARR.test(c.cod))return usaArr(CITTA_DI[pre_(c.cod)]);
  return true}
function impostaTela(){
  const cv=$('tela'),box=cv.parentElement;
  const ridim=()=>{const w=box.clientWidth,h=Math.round(w*R.geo.h/R.geo.w);if(w==R.css&&R.dp)return;R.dp=Math.min(devicePixelRatio||1,2);cv.style.height=h+'px';cv.width=Math.round(w*R.dp);cv.height=Math.round(h*R.dp);R.css=w;R.vista=fissa(R.vista);R.base=R.foto=null;disegnaComuni(true)};
  new ResizeObserver(ridim).observe(box);
  // trascinamento, pizzico e rotella (con Ctrl o Cmd, per non bloccare lo scorrimento della pagina).
  // Sul telefono, con la mappa intera, un dito scorre la pagina e due dita ingrandiscono; ingrandita, un dito la sposta
  cv.addEventListener('touchstart',e=>{if(e.touches.length>1)e.preventDefault()},{passive:false});
  cv.addEventListener('touchmove',e=>{if(e.touches.length>1||!intera())e.preventDefault()},{passive:false});
  // «Torna alla mappa intera» puo' comparire sotto il dito appena si apre una regione: senza questo, il clic che il browser manda dopo il tocco lo premerebbe
  cv.addEventListener('touchend',e=>{if(e.cancelable)e.preventDefault()},{passive:false});
  const pt=new Map();let mosso=0,ini=null;
  cv.addEventListener('pointerdown',e=>{if(R.volo){R.volo=0;disegnaComuni(true)}cv.setPointerCapture(e.pointerId);pt.set(e.pointerId,[e.offsetX,e.offsetY]);mosso=0;ini=vista().slice()});
  cv.addEventListener('pointermove',e=>{
    if(!pt.has(e.pointerId)){if(e.pointerType=='mouse')tip(e);return}
    const prima=pt.get(e.pointerId);pt.set(e.pointerId,[e.offsetX,e.offsetY]);
    if(pt.size==1){const dx=e.offsetX-prima[0],dy=e.offsetY-prima[1];mosso+=Math.abs(dx)+Math.abs(dy);if(mosso>4){const v=vista(),k=v[2];R.vista=fissa([v[0]-dx/k,v[1]-dy/k,k]);disegnaComuni(false)}}
    else if(pt.size==2){const [a,b]=[...pt.values()],o=[[a,b]].map(([p,q])=>Math.hypot(p[0]-q[0],p[1]-q[1]))[0];
      const pa=[...pt.entries()].map(([id,p])=>id==e.pointerId?prima:p),od=Math.hypot(pa[0][0]-pa[1][0],pa[0][1]-pa[1][1]);
      if(od>0){zoom(o/od,(a[0]+b[0])/2,(a[1]+b[1])/2,false);mosso=99}}});
  const fine=e=>{const era=pt.has(e.pointerId);pt.delete(e.pointerId);if(!era)return;if(mosso<5&&e.type=='pointerup'){const v=vista(),gx=v[0]+e.offsetX/v[2],gy=v[1]+e.offsetY/v[2];tocco(e,gx,gy)}else disegnaComuni(true)};
  cv.addEventListener('pointerup',fine);cv.addEventListener('pointercancel',fine);
  cv.addEventListener('pointerleave',e=>{if(e.pointerType=='mouse')$('tcom').hidden=true});
  cv.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey)return;e.preventDefault();zoom(e.deltaY<0?1.25:.8,e.offsetX,e.offsetY)},{passive:false});
}
function vista(){if(!R.vista)R.vista=fissa(null);return R.vista}
const kmin=()=>R.css/R.geo.w,intera=()=>!R.vista||R.vista[2]<=kmin()*1.001;
function fissa(v){   // ingrandimento tra la Francia intera e 80 volte, senza uscire dai bordi della mappa
  const k0=kmin();if(!v)return [0,0,k0];const k=Math.max(k0,Math.min(v[2],k0*80)),gw=R.css/k,gh=gw*R.geo.h/R.geo.w;
  return [Math.max(0,Math.min(v[0],R.geo.w-gw)),Math.max(0,Math.min(v[1],R.geo.h-gh)),k]}
function zoom(f,cx,cy,fine=true){R.volo=0;const v=vista(),W=R.css,H=W*R.geo.h/R.geo.w;cx??=W/2;cy??=H/2;const k=Math.max(kmin(),Math.min(v[2]*f,kmin()*80));
  const gx=v[0]+cx/v[2],gy=v[1]+cy/v[2];R.vista=fissa([gx-cx/k,gy-cy/k,k]);if(intera())chiudiRegione();disegnaComuni(fine)}
function vistaDip(d){
  const cs=R.geo.c.filter(c=>c.d==d);if(!cs.length)return null;
  const b=confini(cs),W=R.css,H=W*R.geo.h/R.geo.w,k=Math.min(W/(b[2]-b[0]),H/(b[3]-b[1]))*.92;
  return fissa([(b[0]+b[2])/2-W/2/k,(b[1]+b[3])/2-H/2/k,k])}
function zoomDip(d){const v=vistaDip(d);if(!v)return;R.volo=0;R.vista=v;R.regione=null;disegnaComuni(true)}
function riquadroParigi(){   // Parigi ingrandita, per arrondissement, nella Manica in alto a sinistra: la' la mappa e' vuota (coordinate della mappa)
  const cs=R.geo.c.filter(c=>c.cod=='75056'||c.cod.startsWith('751'));if(!cs.length)return null;
  const b=cs.reduce((a,c)=>[Math.min(a[0],c.b[0]),Math.min(a[1],c.b[1]),Math.max(a[2],c.b[2]),Math.max(a[3],c.b[3])],[1e9,1e9,-1e9,-1e9]),
    Q={x:6,y:6,w:136,h:76},s=Math.min((Q.w-8)/(b[2]-b[0]),(Q.h-8)/(b[3]-b[1]));
  return {Q,cs,s,ox:Q.x+(Q.w-(b[2]-b[0])*s)/2-b[0]*s,oy:Q.y+(Q.h-(b[3]-b[1])*s)/2-b[1]*s}}
function zoomParigi(){const Q=R.par.Q;chiudiRegione();vola(fissa([Q.x-6,Q.y-6,R.css/(Q.w+12)]))}   // se il riquadro e' piccolo (telefono), il tocco lo ingrandisce
const confini=cs=>cs.reduce((a,c)=>[Math.min(a[0],c.b[0]),Math.min(a[1],c.b[1]),Math.max(a[2],c.b[2]),Math.max(a[3],c.b[3])],[1e9,1e9,-1e9,-1e9]);
function territorio(gx,gy){   // un riquadro dell'oltremare con dei dati, o la Corsica, finche' sono troppo piccoli per scegliere un comune
  const dentro=b=>gx>=b[0]&&gx<=b[2]&&gy>=b[1]&&gy<=b[3],piccolo=b=>Math.max(b[2]-b[0],b[3]-b[1])*vista()[2]<200;
  const q=M.riq.find(q=>dentro([q.x,q.y,q.x+q.w,q.y+q.h]));
  const cs=R.geo.c.filter(q?c=>c.d==q.c:c=>c.d=='2A'||c.d=='2B'),b=q?[q.x,q.y,q.x+q.w,q.y+q.h]:confini(cs);
  return dentro(b)&&piccolo(b)&&cs.some(c=>datoComune(c.cod))?{b,cs,rg:R.reg[cs[0].d]}:null}
function inquadra(b,min){   // la vista che mette il rettangolo b al centro della parte di mappa visibile sullo schermo, sotto i pulsanti
  const W=R.css,H=W*R.geo.h/R.geo.w,r=$('tela').getBoundingClientRect();let su=Math.max(0,document.querySelector('.scelta').getBoundingClientRect().bottom-r.top)+62,
    giu=Math.min(H,innerHeight-r.top-(innerWidth<=1270?70:0))-28;if(giu-su<H*.4){su=62;giu=H-28}   // se della mappa si vede solo una striscia, conta la mappa intera
  const k=Math.max(kmin()*min,Math.min((W-16)/(b[2]-b[0]),(giu-su)/(b[3]-b[1])));
  return fissa([(b[0]+b[2])/2-W/2/k,(b[1]+b[3])/2-(su+giu)/2/k,k])}

// ---------- la regione aperta ----------
// Come nella mappa dell'Italia (richiesta di Daniele, 24 dicembre 2026): i comuni sono troppo piccoli, quindi il primo tocco apre la regione e il secondo
// sceglie il comune. Con il mouse, che e' preciso, il primo clic fa le due cose insieme. L'oltremare: ogni riquadro e' una regione a parte
function regioni(g){   // dipartimento -> regione, con il contorno per spegnere le altre
  const linea=(p,a)=>{let x=a[0],y=a[1];p.moveTo(x/g.q,y/g.q);for(let i=2;i<a.length;i+=2){x+=a[i];y+=a[i+1];p.lineTo(x/g.q,y/g.q)}},out={};
  R.bordi=new Path2D();g.l.forEach(a=>linea(R.bordi,a));
  Object.values(g.r).forEach(x=>{const o={n:x.n,d:x.d,p:new Path2D(),b:confini(R.geo.c.filter(c=>x.d.includes(c.d)))};x.a.forEach(a=>{linea(o.p,a);o.p.closePath()});x.d.forEach(d=>out[d]=o)});
  M.riq.forEach(q=>{const p=new Path2D();p.rect(q.x,q.y,q.w,q.h);out[q.c]={n:q.n,d:[q.c],p,b:[q.x,q.y,q.x+q.w,q.y+q.h],riq:true}});
  Object.values(out).forEach(o=>{if(o.ombra)return;o.ombra=new Path2D();o.ombra.rect(-50,-50,R.geo.w+100,R.geo.h+100);o.ombra.addPath(o.p)});
  return out}
const vistaRegione=rg=>inquadra(rg.b,rg.riq||rg.d[0]=='2A'?2.4:1.2);
function daAprire(rg){   // da aprire se e' ancora piccola, o se se ne tocca un'altra dopo averne aperta una; chi ha ingrandito da solo sceglie subito
  const k=vista()[2];if(rg.riq)return false;
  return R.regione==rg?k<R.aperta*.8:k<vistaRegione(rg)[2]*.8||!!R.regione&&k<=R.aperta*1.3}
function apriRegione(rg,cod=null){const v=vistaRegione(rg);R.regione=rg;R.aperta=v[2];R.sel=cod;dettaglioComune(cod);vola(v)}
function chiudiRegione(){if(!R.regione)return;R.regione=null;if(!R.sel)$('dcom').replaceChildren()}
function tocco(e,gx,gy){
  if(R.par&&inParigi(gx,gy)){if(R.par.Q.w*vista()[2]<200){zoomParigi();return}const c=sotto(e.offsetX,e.offsetY);if(c)seleziona(c.cod,false);return}
  const z=territorio(gx,gy);if(z){apriRegione(z.rg,z.cs.length==1?z.cs[0].cod:null);return}   // Saint-Barthélemy e Saint-Martin sono un comune solo: si apre subito
  const c=sotto(e.offsetX,e.offsetY),rg=c&&R.reg[c.d],dito=e.pointerType!='mouse';if(!c)return;
  if(rg&&daAprire(rg)){apriRegione(rg,dito?null:c.cod);return}
  if(R.regione&&rg)R.regione=rg;
  const v=dito&&vistaDip(c.d);   // con il dito i comuni di una regione restano piccoli: la mappa si avvicina al dipartimento, cosi' si puo' correggere la scelta
  if(v&&vista()[2]<v[2]*.6){R.sel=c.cod;dettaglioComune(c.cod);vola(v)}else seleziona(c.cod,false)}
function vola(a){   // dalla vista di adesso alla vista a, tenendo il movimento regolare
  const da=vista().slice(),io=R.volo=Math.random()+1,t0=performance.now(),ms=matchMedia('(prefers-reduced-motion:reduce)').matches?0:380,W=R.css,H=W*R.geo.h/R.geo.w,
    cen=v=>[v[0]+W/2/v[2],v[1]+H/2/v[2]],[ax,ay]=cen(da),[bx,by]=cen(a);
  const passo=()=>{if(R.volo!=io)return;const t=ms?Math.min(1,(performance.now()-t0)/ms):1;
    if(t==1){R.volo=0;R.vista=a;disegnaComuni(true);return}
    const q=t*t*(3-2*t),k=da[2]*(a[2]/da[2])**q,z=a[2]==da[2]?q:(1/da[2]-1/k)/(1/da[2]-1/a[2]);R.vista=fissa([ax+(bx-ax)*z-W/2/k,ay+(by-ay)*z-H/2/k,k]);disegnaComuni(false);requestAnimationFrame(passo)};passo()}
function sommaRegione(rg){   // dai totali dei dipartimenti; null se per qualcuno ci sono solo le percentuali
  const U=unita(),D=tur().dip,ks=Object.keys(U).filter(k=>U[k].some(d=>rg.d.includes(d))),righe=ks.map(k=>D[k]),solo=righe.filter(r=>r.q).length;
  if(!righe.length||solo)return {n:ks.length,solo,r:null};
  const bianche=righe.every(r=>r[2]!=null),r=righe[0].map((_,i)=>righe.reduce((a,x)=>a+(x[i]||0),0));if(!bianche){r[3]+=r[2];r[2]=null}
  return {n:ks.length,solo,r}}
function schedaRegione(rg){
  const box=$('dcom'),{n,solo,r}=sommaRegione(rg),h=el('div',null,'testa'),d=el('div');
  d.append(el('h3',rg.n),el('p',`${E.anno}, ${T?'ballottaggio':'primo turno'}${!rg.riq&&r?`. Somma ${n==1?'di un dipartimento':`di ${n} dipartimenti`}`:''}`,'m'));h.append(d);box.append(h);
  if(r)tabellaRisultati(r,box);else box.append(el('p',solo?`${solo==1?'Per uno dei dipartimenti':`Per ${solo} dipartimenti su ${n}`} abbiamo solo le percentuali, non i voti: il risultato di tutta la regione non si può calcolare. Tocca un comune per vederne i risultati.`:'Dato non disponibile.','m'))}

function tornaIntera(){   // visibile solo con la mappa ingrandita; se coprirebbe il riquadro di Parigi scende sotto
  const b=$('ztutta'),v=vista(),Q=R.par?.Q;b.hidden=intera();b.style.cssText='';if(b.hidden||!Q)return;
  const x=q=>(q-v[0])*v[2],y=q=>(q-v[1])*v[2],fondo=y(Q.y+Q.h),W=R.css;
  if(x(Q.x+Q.w)>W-280&&x(Q.x)<W-96&&y(Q.y)<54&&fondo>10&&fondo+80<W*R.geo.h/R.geo.w)b.style.cssText=`position:absolute;right:0;white-space:nowrap;top:${Math.round(fondo+18-b.parentElement.offsetTop)}px`}
const inParigi=(gx,gy)=>{const P=R.par;return P&&gx>=P.Q.x&&gx<=P.Q.x+P.Q.w&&gy>=P.Q.y&&gy<=P.Q.y+P.Q.h};
function sotto(x,y){
  const v=vista(),gx=v[0]+x/v[2],gy=v[1]+y/v[2],G=R.G,l=G.c.get(Math.floor(gx/G.w)*1000+Math.floor(gy/G.h))||[],ctx=$('tela').getContext('2d');
  ctx.save();ctx.setTransform(1,0,0,1,0,0);
  if(inParigi(gx,gy)){const P=R.par,px=(gx-P.ox)/P.s,py=(gy-P.oy)/P.s,c=P.cs.find(c=>visibile(c)&&ctx.isPointInPath(c.p,px,py));ctx.restore();return c||null}
  for(const i of l){const c=R.geo.c[i];if(!visibile(c)||gx<c.b[0]||gx>c.b[2]||gy<c.b[1]||gy>c.b[3])continue;if(ctx.isPointInPath(c.p,gx,gy)){ctx.restore();return c}}
  ctx.restore();return null}
function tip(e){
  const c=sotto(e.offsetX,e.offsetY),t=$('tcom');if(!c){t.hidden=true;return}
  const r=datoComune(c.cod),righe=[nomeComune(c)];
  if(r){const p=primo(r),s=secondo(r,p);righe.push(`${cognome(cc(p))} ${p1(quota(r,p))}`+(s>=0?` · ${cognome(cc(s))} ${p1(quota(r,s))}`:''));if(MODO=='cand')righe.push(`${cognome(cc(CAND))} ${p1(quota(r,CAND))}`);righe.push('Affluenza '+p1(affl(r)))}else righe.push('Dato non disponibile');
  t.replaceChildren(...righe.map((x,i)=>{const d=el('div',x);if(!i)d.style.fontWeight=600;return d}));t.hidden=false;
  const W=$('tela').clientWidth;t.style.left=Math.max(0,Math.min(W-t.offsetWidth,e.offsetX>W/2?e.offsetX-t.offsetWidth-14:e.offsetX+14))+'px';t.style.top=(e.offsetY+14)+'px'}
const nomeDip=d=>M.p[d]?.n||d;
const nomeComune=c=>{if(ARR.test(c.cod))return `${{'751':'Parigi','6938':'Lione','132':'Marsiglia'}[pre_(c.cod)]}, ${narr(c.cod)}º arrondissement`;return PLM[c.cod]?{'75056':'Parigi','69123':'Lione','13055':'Marsiglia'}[c.cod]+' (tutta la città)':c.n+(c.n==nomeDip(c.d)?'':` (${nomeDip(c.d)})`)};
// Il disegno di tutti i comuni e' lento (sul telefono anche mezzo secondo): si fa solo a fine gesto, e la Francia intera
// resta in memoria (R.base) finche' non cambiano anno, turno o modo. Durante il gesto si sposta l'ultima immagine (R.foto).
function stato(){   // scala, colori e conteggi: dipendono solo da anno, turno e modo
  const k=[MODO,CAND,E.anno,T].join();if(R.st?.k==k)return R.st;
  const vis=R.geo.c.filter(visibile),dati=vis.map(c=>datoComune(c.cod)),vinti=new Set();
  dati.forEach(r=>{if(r&&MODO=='primo')vinti.add(primo(r))});
  const s=MODO=='primo'?[]:scala(dati.map(r=>r?MODO=='cand'?quota(r,CAND):affl(r):null));
  return R.st={k,vis,s,vinti,con:dati.filter(Boolean).length,col:dati.map(r=>tinta(r,s))}}
function tavola(c0){const c=c0||el('canvas'),cv=$('tela');if(c.width!=cv.width||c.height!=cv.height){c.width=cv.width;c.height=cv.height}return c}
function dipingi(c,v,st){   // tutti i comuni visibili nella vista v, sulla tela c (fuori pagina)
  const ctx=c.getContext('2d'),dp=R.dp;ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#0b1228';ctx.fillRect(0,0,c.width,c.height);
  ctx.setTransform(dp*v[2],0,0,dp*v[2],-v[0]*v[2]*dp,-v[1]*v[2]*dp);
  const W=c.width/dp/v[2],H=c.height/dp/v[2],x1=v[0]+W,y1=v[1]+H,fuori=b=>b[2]<v[0]||b[0]>x1||b[3]<v[1]||b[1]>y1;
  st.vis.forEach((m,i)=>{if(fuori(m.b))return;ctx.fillStyle=st.col[i];ctx.fill(m.p)});
  if(v[2]>kmin()*3){ctx.lineWidth=.6/v[2];ctx.strokeStyle='#0b1228';st.vis.forEach(m=>{if(!fuori(m.b))ctx.stroke(m.p)})}
  const P=R.par;if(P&&!fuori([P.Q.x,P.Q.y,P.Q.x+P.Q.w,P.Q.y+P.Q.h])){   // il riquadro di Parigi
    ctx.fillStyle='#0b1228';ctx.fillRect(P.Q.x,P.Q.y,P.Q.w,P.Q.h);ctx.save();ctx.transform(P.s,0,0,P.s,P.ox,P.oy);
    const vp=P.cs.filter(visibile);vp.forEach(c=>{ctx.fillStyle=tinta(datoComune(c.cod),st.s);ctx.fill(c.p)});
    ctx.lineWidth=.8/(v[2]*P.s);ctx.strokeStyle='#0b1228';vp.forEach(c=>ctx.stroke(c.p));ctx.restore()}
  c.v=v.slice();c.k=st.k;return c}
function sopra(ctx,v){   // comune scelto, riquadri dell'oltremare e loro nomi
  const dp=R.dp;ctx.setTransform(dp*v[2],0,0,dp*v[2],-v[0]*v[2]*dp,-v[1]*v[2]*dp);
  ctx.lineJoin='round';if(R.regione){ctx.fillStyle='#0b1228b8';ctx.fill(R.regione.ombra,'evenodd')}
  ctx.lineWidth=1.1/v[2];ctx.strokeStyle='#f2f5ffb0';ctx.stroke(R.regione&&!R.regione.riq?R.regione.p:R.bordi);
  if(R.sel&&R.per[R.sel]){ctx.lineWidth=2.2/v[2];ctx.strokeStyle='#ffffff';ctx.stroke(R.per[R.sel].p)}
  const P=R.par;
  if(P&&R.sel&&P.cs.includes(R.per[R.sel])){ctx.save();ctx.transform(P.s,0,0,P.s,P.ox,P.oy);ctx.lineWidth=2.2/(v[2]*P.s);ctx.strokeStyle='#ffffff';ctx.stroke(R.per[R.sel].p);ctx.restore()}
  ctx.lineWidth=1/v[2];ctx.strokeStyle='#2b3a66';M.riq.forEach(q=>ctx.strokeRect(q.x,q.y,q.w,q.h));if(P)ctx.strokeRect(P.Q.x,P.Q.y,P.Q.w,P.Q.h);
  const k0=v[2],CORTO={'975':'St-Pierre','977':'St-Barthélemy','978':'St-Martin','988':'N. Caledonia','987':'Polinesia','986':'Wallis e F.'};   // nomi dei riquadri, come nella mappa dei dipartimenti
  ctx.fillStyle='#9aa6c4';ctx.textAlign='center';ctx.font=`${11/k0}px ${getComputedStyle(document.documentElement).getPropertyValue('--sans')}`;if(P)ctx.fillText('Parigi',P.Q.x+P.Q.w/2,P.Q.y+P.Q.h+13/k0);const nomi=M.riq.map(q=>CORTO[q.c]||q.n);   // sul telefono i riquadri sono troppo stretti per i nomi: allora nessun nome
  if(M.riq.every((q,i)=>ctx.measureText(nomi[i]).width<=q.w))M.riq.forEach((q,i)=>ctx.fillText(nomi[i],q.x+q.w/2,q.y+q.h+13/k0));ctx.textAlign='left'}
function incolla(ctx,c,v){   // l'immagine c (disegnata con la vista c.v) nella vista v
  const s=v[2]/c.v[2],dp=R.dp;ctx.drawImage(c,(c.v[0]-v[0])*v[2]*dp,(c.v[1]-v[1])*v[2]*dp,c.width*s,c.height*s)}
let quadro=0,attesa=0;
function veloce(){   // durante il gesto: si spostano le immagini gia' pronte, senza ridisegnare i comuni
  quadro=0;const cv=$('tela'),ctx=cv.getContext('2d'),v=vista(),st=stato();
  ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#0b1228';ctx.fillRect(0,0,cv.width,cv.height);
  if(R.base?.k==st.k)incolla(ctx,R.base,v);if(R.foto?.k==st.k&&R.foto!=R.base)incolla(ctx,R.foto,v);
  sopra(ctx,v)}
function disegnaComuni(fine){
  if(!R.geo||!R.css)return;
  const cv=$('tela');cv.style.touchAction=intera()?'pan-y':'none';if(fine||intera())tornaIntera();else $('ztutta').hidden=false;
  if(!fine){if(!quadro)quadro=requestAnimationFrame(veloce);return}
  if(quadro){cancelAnimationFrame(quadro);quadro=0}
  const ctx=cv.getContext('2d'),v=vista(),st=stato(),s=st.s,vinti=st.vinti,con=st.con,n=st.vis.length;
  const uguale=c=>c?.k==st.k&&c.v.join()==v.join()&&c.width==cv.width;
  if(intera()){if(!uguale(R.base))R.base=dipingi(tavola(R.base),v,st);R.foto=R.base}
  else{if(!uguale(R.foto)||R.foto==R.base)R.foto=dipingi(tavola(R.foto!=R.base&&R.foto),v,st);
    clearTimeout(attesa);if(R.base?.k!=st.k)attesa=setTimeout(()=>{if(R.base?.k!=stato().k)R.base=dipingi(tavola(R.base),fissa(null),stato())},400)}
  ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(R.foto,0,0);sopra(ctx,v);
  if(fine){
    suggerisci();
    esporta('icom',`mappa-comuni-${tag()}`,`Mappa dei comuni, ${qui()}`,()=>fotoComuni(`Presidenziali ${qui()}${R.regione?', '+R.regione.n:''}`,$('fcom').textContent));
    legenda($('legcom'),s,[...vinti].sort((a,b)=>tur().ufficiale.riga[5+b]-tur().ufficiale.riga[5+a]));
    $('t3com').textContent=`${E.anno}, ${T?'ballottaggio':'primo turno'}`;
    $('fcom').textContent=$('fdip').textContent.replace('dipartimento','comune').replace('dipartimenti','comuni');
    const ok=tur().comuni_ok;
    const inc=tur().incompleti?.length||0,min=E.anno==1988||E.anno==1981&&!T;
    $('scom').textContent=(E.anno<=1988?`Raccolta di J. Cagé e T. Piketty${min?' e, per i comuni sopra i 9.000 abitanti, dati del Ministero':''}. I risultati ci sono dove corrispondono alle percentuali del dipartimento: ${ok?ok.length:0} dipartimenti su ${Object.keys(tur().dip).length}${inc?`, in ${inc} dei quali mancano alcuni comuni`:''}. I comuni senza dati restano senza colore. `:'')+`Tocca la mappa per aprire una regione, poi un comune per vederne i risultati${E.anno>=2002?' e i seggi elettorali':''}. Puoi anche ingrandire con + o con due dita e trascinare per spostarti. `+(M.riq.some(q=>R.geo.c.some(c=>c.d==q.c&&datoComune(c.cod)))?'Anche i riquadri dell’oltremare si aprono con un tocco. ':'')+(usaArr('75056')?'Parigi, divisa per arrondissement,':'Parigi')+' è ingrandita nel riquadro in alto a sinistra'+(R.par&&R.par.Q.w*kmin()<200?': toccalo per vederlo meglio.':'.');
    $('ncom').textContent=`Comuni con dati disponibili: ${mil(con)} su ${mil(n)}. Confini del 2026.`;
  }
}
function suggerisci(){   // la riga sopra la mappa: che cosa succede toccandola
  const x=$('rnome'),dito=matchMedia('(pointer:coarse)').matches,rg=R.regione;
  x.textContent=rg?rg.riq&&R.geo.c.filter(c=>c.d==rg.d[0]).length==1?rg.n:`${rg.n}: ${dito?'tocca':'clicca su'} un comune`:intera()?dito?'Tocca una regione per aprirla':'Clicca su un comune per aprire la sua regione':`${dito?'Tocca':'Clicca su'} un comune per vederne i risultati`}
function seleziona(cod,zoomma=true){
  R.sel=cod;const c=R.per[cod];if(zoomma&&c)zoomDip(c.d);else disegnaComuni(true);dettaglioComune(cod)}
async function dettaglioComune(cod){
  const box=$('dcom');box.replaceChildren();if(!cod||!R.per[cod]){if(R.regione)schedaRegione(R.regione);return}
  const c=R.per[cod],r=datoComune(cod),h=el('div',null,'testa'),d=el('div');d.append(el('h3',nomeComune(c)),el('p',`${E.anno}, ${T?'ballottaggio':'primo turno'}`,'m'));h.append(d);
  const x=el('button','Chiudi');x.type='button';x.onclick=()=>{R.sel=null;dettaglioComune(null);disegnaComuni(true)};h.append(x);box.append(h);
  if(!r){box.append(el('p',E.anno<=1988?'I dati di questo comune mancano o non corrispondono ai totali del dipartimento.':'Dato non disponibile.','m'));return}
  tabellaRisultati(r,box);
  if(E.anno>=2002&&(!PLM[cod]||ARR.test(cod))){
    const b=el('button','Mostra i seggi elettorali');b.type='button';b.onclick=()=>seggi(cod,box,b);box.append(b)}
  else if(PLM[cod]&&E.anno>=2002){box.append(el('p','Per i seggi scegli un arrondissement sulla mappa.','m'))}
}
async function seggi(cod,box,b){
  const città=ARR.test(cod)?CITTA_DI[pre_(cod)]:cod,d=città.startsWith('97')||città.startsWith('98')?città.slice(0,3):città.slice(0,2),k=E.anno+'/'+d;
  b.disabled=true;b.textContent='Caricamento…';
  try{R.seggi[k]??=await fetch(`dati/risultati/seggi/${k}.json`).then(r=>{if(!r.ok)throw 0;return r.json()})}catch{b.textContent='Seggi non disponibili';return}
  let L=R.seggi[k][città]||[];
  if(città!=cod){const a=narr(cod);L=L.filter(x=>+x[0].slice(0,2)==a)}
  b.remove();
  const r=datoComune(cod),n=nv(r),ord=[...Array(n).keys()].sort((a,b)=>quota(r,b)-quota(r,a)),top=ord.slice(0,T?2:4);
  const t=el('table',null,'tseggi'),hr=el('tr');['Seggio','Iscritti','Affluenza',...top.map(i=>cognome(cc(i))),...(T?[]:['Altri'])].forEach(x=>hr.append(el('th',x)));const th=el('thead');th.append(hr);const tb=el('tbody');
  L.forEach(([id,...v])=>{const x=v[T];if(!x)return;const tr=el('tr'),pp=primo(x);tr.append(el('td',id));tr.append(el('td',mil(x[0])),el('td',p1(affl(x))));
    top.forEach(i=>{const td=el('td',p1(quota(x,i)));if(i==pp)td.className='vince';td.style.setProperty('--c',col(i));tr.append(td)});
    if(!T){const al=100-top.reduce((a,i)=>a+quota(x,i),0);tr.append(el('td',p1(al)))}tb.append(tr)});
  t.append(th,tb);const w=el('div',null,'w');w.append(t);
  box.append(el('h3',`${quanti(L.length,'seggio elettorale','seggi elettorali')}`),w,el('p','Il candidato più votato in ogni seggio è evidenziato. I seggi sono numerati dal comune; quando più comuni si sono fusi, il nome del vecchio comune precede il numero.','m'))}
function cerca(){   // prima il nome esatto, poi quelli che cominciano cosi', poi gli altri; a parita' i nomi piu' corti
  const q=norm($('qcom').value),box=$('rcom');box.replaceChildren();if(q.length<2)return;
  const L=[];for(const c of R.geo.c){if(!visibile(c)&&!PLM[c.cod])continue;const i=c.cerca.indexOf(q);if(i<0)continue;L.push([c.cerca==q||c.cerca.split(' ').includes(q)&&c.cerca.length<q.length+12?0:i==0?1:2,c.cerca.length,c])}
  L.sort((x,y)=>x[0]-y[0]||x[1]-y[1]).slice(0,8).forEach(([,,c])=>{const o=el('button',nomeComune(c));o.type='button';o.setAttribute('role','option');o.onclick=()=>{box.replaceChildren();$('qcom').value=c.n;seleziona(PLM[c.cod]&&usaArr(c.cod)?String(BASE[PLM[c.cod]]+1):c.cod)};box.append(o)})}

// ---------- grandi citta' ----------
function citta(){
  const box=$('bcitta');
  $('tcitta').hidden=!R.com;$('t3citta').textContent=qui()[0].toUpperCase()+qui().slice(1);
  if(!R.com){box.replaceChildren(el('p','I risultati delle città si caricano con la mappa dei comuni.','m'));const b=el('button','Carica i risultati delle città');b.type='button';b.onclick=async()=>{b.disabled=true;await caricaAnno();citta()};box.append(b);return}
  const t=el('table',null,'tcitta'),h=el('tr');['Città','Iscritti','Affluenza','Primo','Secondo'].forEach(x=>h.append(el('th',x)));const th=el('thead');th.append(h);const tb=el('tbody');
  CITTA.forEach(([cod,n])=>{let r=R.com['t'+(T+1)]?.[cod];const tr=el('tr');tr.append(el('td',n));
    if(!r){tr.append(el('td','–'),el('td','–'),el('td','Dato non disponibile'),el('td',''));tb.append(tr);return}
    const p=primo(r),s=secondo(r,p),c=i=>{const d=el('td');const sp=el('span',`${cognome(cc(i))} ${p1(quota(r,i))}`,'nc');sp.style.setProperty('--c',col(i));d.append(sp);return d};
    tr.append(el('td',mil(r[0])),el('td',p1(affl(r))),c(p),c(s));
    if(R.geo){tr.classList.add('vai');tr.onclick=()=>{seleziona(cod);$('com').scrollIntoView({behavior:'smooth'})}}
    tb.append(tr)});
  t.append(th,tb);const w=el('div',null,'w');w.append(t);box.replaceChildren(w);
  esporta('icitta',`grandi-citta-${tag()}`,`Le grandi città, ${qui()}`,()=>immagineR(`Le grandi città, ${qui()}`,'Iscritti, affluenza e i due candidati più votati nelle dieci città più popolose',[['',tabellaSvg(['Città','Iscritti','Affluenza','Primo','Secondo'],CITTA.map(([cod,n])=>{const r=R.com['t'+(T+1)]?.[cod];if(!r)return [n,'–','–','Dato non disponibile',''];const p=primo(r),s=secondo(r,p);return [n,mil(r[0]),p1(affl(r)),[col(p),`${cognome(cc(p))} ${p1(quota(r,p))}`],[col(s),`${cognome(cc(s))} ${p1(quota(r,s))}`]]}))]]));
  if(E.anno<=1988&&CITTA.some(([c])=>!R.com['t'+(T+1)]?.[c]))box.append(el('p','Mancano le città dei dipartimenti in cui i dati di Cagé e Piketty non corrispondono ai totali.','m'))}
