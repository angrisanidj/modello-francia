// La pagina si disegna dopo aver letto i dati: il ripristino automatico del browser, tornando indietro, finiva quasi in fondo
if('scrollRestoration' in history)history.scrollRestoration='manual';
// pagina pubblica: legge dati/pubblico.json (solo cio' che la fase permette) e dati/sondaggi.csv
const SITO='https://angrisanidj.github.io/modello-francia/',FONTE='angrisanidj.github.io/modello-francia · Daniele Angrisani, dati Sondax e Commission des sondages';
const riga=l=>{const o=[];let c='',q=false;for(let i=0;i<l.length;i++){const x=l[i];if(q){if(x=='"'){if(l[i+1]=='"'){c+='"';i++}else q=false}else c+=x}else if(x=='"')q=true;else if(x==','){o.push(c);c=''}else c+=x}o.push(c);return o};
const indietro=(d,g)=>new Date(+new Date(d+'T12:00Z')-g*864e5).toISOString().slice(0,10),mese={day:'numeric',month:'long'};
const gruppo=(box,voci,scelto,f)=>box.replaceChildren(...voci.map(([k,t],i)=>{const b=el('button',t);b.type='button';b.setAttribute('aria-pressed',k==scelto);b.onclick=()=>{f(k);box.children[i].focus()};return b}));
function salva(b,nome,titolo,sotto,blocchi){b=$(b);conIcona(b,'scarica');b.setAttribute('aria-label','Salva immagine: '+titolo);b.onclick=async()=>{b.disabled=true;try{await salvaImmagine(nome,titolo,sotto,await blocchi(),FONTE)}catch(e){console.error(e);mostraEsito(b,'Non riuscito')}b.disabled=false};pulsanteCopia(b,'Copia immagine',async()=>immagine(titolo,sotto,await blocchi(),FONTE))}

// ---------- sondaggi ----------
// ogni ipotesi del primo turno sta nello scenario che la descrive, il resto in "altre"
const SCHEDE=[['ampia','Candidature multiple','Lisnard e Philippe candidati, insieme ad almeno uno tra Attal e Retailleau.'],['lisnard-philippe','Lisnard e Philippe','Entrambi candidati, senza Attal e Retailleau.'],['solo-lisnard','Solo Lisnard','Lisnard candidato, senza Philippe, Attal e Retailleau.'],['solo-philippe','Solo Philippe','Philippe candidato, senza Lisnard, Attal e Retailleau.'],['altre','Altre ipotesi','Le altre combinazioni di candidati esaminate dagli istituti.'],['ball','Ballottaggio','I sondaggi sulle possibili sfide al secondo turno. Seleziona una sfida per consultarne tutti i risultati.']];
const periodo=(a,b)=>a==b?gm(b):a.slice(0,7)==b.slice(0,7)?`${+a.slice(8)}–${gm(b)}`:`${gm(a)} – ${gm(b)}`;
const tipo=(y,rn,fuori)=>{const h=c=>c in y,l=h('lisnard'),p=h('philippe'),d=h('attal')||h('retailleau');if(!h(rn)||fuori.some(c=>c!=rn&&h(c)))return'altre';return l&&p?(d?'ampia':'lisnard-philippe'):d||!(l||p)?'altre':l?'solo-lisnard':'solo-philippe'};
const cognome=x=>x.startsWith('Candidato')?'Candidato RN':x.replace(/^\S+ (de )?/,'');
// J dice chi corre per il RN e quali candidati rendono un'ipotesi inutilizzabile per il modello
function leggiSondaggi(t,J={}){
  const rn=J.rn_misurato||'le-pen',fuori=J.fuori||['hollande','faure'];
  const L=t.trim().split(/\r?\n/).map(riga),H=L.shift(),R=L.map(r=>Object.fromEntries(H.map((h,i)=>[h,r[i]]))),V=R.filter(r=>r.stato=='verificato'),I={},N={},G=Object.fromEntries(SCHEDE.map(s=>[s[0],[]]));
  const ipotesi=(X,O)=>X.forEach(r=>{N[r.candidat_id]??=cognome(r.candidat);(O[r.sondage_id+'|'+r.tour+'|'+r.configuration]??={...r,p:{}}).p[r.candidat_id]=+r.score}),coppia=x=>{const rn=['le-pen','bardella','rn-generico'],k=Object.keys(x.p);x.a=k.find(c=>rn.includes(c))||k.sort()[0];x.b=k.find(c=>c!=x.a)};
  ipotesi(V,I);
  Object.values(I).sort((a,b)=>b.terrain_fin.localeCompare(a.terrain_fin)||a.institut.localeCompare(b.institut)||a.configuration-b.configuration).forEach(x=>{
    if(x.tour=='2'){coppia(x);if(x.b)G.ball.push(x)}else G[tipo(x.p,rn,fuori)].push(x)});
  // sondaggi gia' raccolti ma senza la scheda ufficiale: non entrano mai nel modello, la pagina li mostra solo a scelta nell'ultimo sondaggio
  const ok=new Set(V.map(r=>r.sondage_id)),W={};ipotesi(R.filter(r=>r.stato=='in attesa'&&!ok.has(r.sondage_id)),W);
  const attesa=Object.values(W).filter(x=>x.tour!='2'||(coppia(x),x.b));attesa.forEach(x=>x.attesa=true);
  return{G,N,V,attesa,raccolti:new Set(R.map(r=>r.sondage_id)).size}}
function elenco({G,N,V,raccolti}){
  $('s').textContent=`${new Set(V.map(r=>r.sondage_id)).size} sondaggi verificati su ${raccolti} raccolti.`;
  const q=v=>v==null?'–':mil(v),chi=x=>{const d=el('span',x.institut);d.append(el('small',periodo(x.terrain_debut,x.terrain_fin)));return d},base=x=>((x.base_fonte=='documento'?'':'≈ ')+mil(x.base_reale)),sfida=x=>`${N[x.a]} – ${N[x.b]}`;
  const conta=(X,f)=>{const n={};X.forEach(x=>[f(x)].flat().forEach(k=>n[k]=(n[k]||0)+1));return n},tutte=Object.values(G).flat(),nc=conta(tutte,x=>Object.keys(x.p)),ns=conta(G.ball,sfida);
  scelta($('fi'),[['','Tutti'],...Object.keys(conta(tutte,x=>x.institut)).sort().map(k=>[k,k])],'');
  scelta($('fc'),[['','Tutti'],...Object.keys(nc).sort((a,b)=>N[a].localeCompare(N[b],'it')).map(c=>[c,N[c]])],'');
  scelta($('fp'),[['','Tutto'],['30','Ultimi 30 giorni'],['90','Ultimi 90 giorni'],['180','Ultimi 6 mesi']],'');
  scelta($('sf'),[['','Tutte'],...Object.keys(ns).sort((a,b)=>ns[b]-ns[a]).map(k=>[k,k])],'');
  const S=SCHEDE.filter(s=>G[s[0]].length),campi=['fi','fc','fp','sf'];let k=S[0]?.[0],tutti=false;if(!k)return;
  const passa=x=>(!$('fi').value||x.institut==$('fi').value)&&(!$('fc').value||$('fc').value in x.p)&&(!$('fp').value||x.terrain_fin>=indietro(new Date().toISOString().slice(0,10),+$('fp').value));
  const mostra=()=>{
    const F=Object.fromEntries(S.map(([id])=>[id,G[id].filter(passa)])),s=S.find(s=>s[0]==k),b=k=='ball',X=b&&$('sf').value?F.ball.filter(x=>sfida(x)==$('sf').value):F[k],Y=tutti?X:X.slice(0,12),c0=$('fc').value,attivi=campi.some(f=>$(f).value&&(f!='sf'||b)),n=new Set(X.map(x=>x.sondage_id)).size;
    $('sd').textContent=s[2];$('sfi').hidden=!b;$('tab').replaceChildren();$('pan').setAttribute('aria-labelledby','sch-'+k);
    S.forEach(([id,te])=>{const e=$('sch-'+id),o=id==k;e.replaceChildren(te+' ',el('small',F[id].length));e.setAttribute('aria-selected',o);e.tabIndex=o?0:-1});
    $('fn').textContent=X.length?`${n} ${n==1?'sondaggio':'sondaggi'}, ${X.length} ${b?(X.length==1?'risultato':'risultati'):'ipotesi'} in questa scheda.`:'Nessun sondaggio corrisponde ai filtri selezionati in questa scheda. Prova a consultare le altre schede: il numero accanto al nome indica quante ipotesi di voto contengono.';$('fz').disabled=!attivi;
    if(!X.length){$('altri').hidden=true;return}
    if(b&&$('sf').value)tabella($('tab'),['Istituto',N[X[0].a],N[X[0].b],'Base'],Y.map(x=>[chi(x),q(x.p[x.a]),q(x.p[x.b]),base(x)]),'t1');
    else if(b)tabella($('tab'),['Sfida','Risultato','Istituto','Base'],Y.map(x=>[sfida(x),`${q(x.p[x.a])} – ${q(x.p[x.b])}`,chi(x),base(x)]),'t2');
    else{const m={};Y.forEach(x=>Object.entries(x.p).forEach(([c,v])=>m[c]=Math.max(m[c]||0,v)));const md=c=>Y.reduce((a,x)=>a+(x.p[c]||0),0),C=Object.keys(m).filter(c=>m[c]>=5||c==c0).sort((a,b)=>(b==c0)-(a==c0)||md(b)-md(a));
      tabella($('tab'),['Istituto',...C.map(c=>N[c]),'Base'],Y.map(x=>[chi(x),...C.map(c=>q(x.p[c])),base(x)]),'t1')}
    $('altri').hidden=X.length<=12;$('altri').textContent=tutti?'Mostra soltanto gli ultimi 12 risultati':`Mostra tutti i risultati (${X.length})`};
  const vai=(x,f)=>{k=x;tutti=false;mostra();if(f)$('sch-'+k).focus()};
  $('schede').replaceChildren(...S.map(([id])=>{const b=el('button');b.id='sch-'+id;b.type='button';b.setAttribute('role','tab');b.setAttribute('aria-controls','pan');b.onclick=()=>vai(id);return b}));
  $('schede').onkeydown=e=>{const i=S.findIndex(s=>s[0]==k),j={ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:S.length-1}[e.key];if(j!=null){e.preventDefault();vai(S[(j+S.length)%S.length][0],true)}};
  $('altri').onclick=()=>{tutti=!tutti;mostra()};campi.forEach(f=>$(f).onchange=()=>{tutti=false;mostra()});$('fz').onclick=()=>{campi.forEach(f=>$(f).value='');tutti=false;mostra();$('fi').focus()};$('filtri').hidden=$('pan').hidden=false;mostra()}

// ---------- grafici solo di questa pagina ----------
// una scheda per sfida: media dell'ultimo sondaggio di ogni istituto (60 giorni) e tutti i sondaggi degli ultimi 90 giorni messi in fila nel tempo
// k: scenario, serve solo a mettere prima le sfide piu' probabili; senza il CSV restano gli ultimi otto sondaggi di pubblico.json
const PARI=3;                                                                    // entro 3 punti dal 50% un singolo sondaggio non dice chi e' avanti
function sfide(J,D,k){
  const P=Object.fromEntries((J.previsioni[k]||[]).map(x=>[x.id,x.passa])),pa=c=>P[c]??(c=='le-pen'?(P.bardella||0)*(J.rn_misurato=='bardella'?.1:1):0);
  const Q=J.ballottaggi.map(b=>{
    let tutti=D?D.G.ball.filter(x=>x.a==b.a&&x.b==b.b).map(x=>[x.terrain_fin,x.institut,x.p[b.a]]).reverse():b.sondaggi;if(!tutti.some(q=>q[0]>=indietro(J.data,90)))tutti=b.sondaggi;   // i due file si salvano a qualche minuto di distanza: una sfida puo' mancare nel CSV
    if(!['le-pen','bardella'].includes(b.a)&&tutti.at(-1)[2]<50){b={...b,a:b.b,b:b.a};tutti=tutti.map(([d,i,v])=>[d,i,100-v])}   // Le Pen sempre a sinistra; senza di lei, prima chi e' avanti
    const S=tutti.filter(q=>q[0]>=indietro(J.data,90));
    const media=d=>{const u={};tutti.forEach(q=>{if(q[0]<=d&&q[0]>=indietro(d,60))u[q[1]]=q[2]});const v=Object.values(u);return v.length?{m:v.reduce((a,x)=>a+x,0)/v.length,n:v.length}:null};
    return{...b,S,media,ora:media(J.data)||{m:S.at(-1)[2],n:1},peso:pa(b.a)*pa(b.b)}}).sort((x,y)=>y.peso-x.peso);
  const v=Q.flatMap(b=>b.S.map(q=>q[2]));Q.giu=Math.min(38,...v)-2;Q.su=Math.max(62,...v)+2;return Q}     // stessa scala per tutte, altrimenti i distacchi non si confrontano
function sfida(J,b,W,giu,su){
  const n=J.nomi,r=Math.round(b.ora.m),d=el('div',null,'sf'),ca=colore(b.a),cb=colore(b.b),N=b.S.length;
  const capo=(id,v,c)=>{const e=el('div',null,'ch');e.style.setProperty('--c',c);e.append(el('span',n[id]),el('b',v+'%'));return e},t=el('div',null,'capi');t.append(capo(b.a,r,ca),capo(b.b,100-r,cb));
  const ba=el('div',null,'mezzo'),i1=el('i'),i2=el('i');i1.style.cssText=`width:${b.ora.m}%;background:${ca}`;i2.style.cssText=`flex:1;background:${cb}`;ba.append(i1,i2,el('u'));ba.setAttribute('aria-hidden','true');
  const na=b.S.filter(q=>q[2]>50).length,nb=b.S.filter(q=>q[2]<50).length,pari=N-na-nb,[x1,n1,x2,n2]=na>=nb?[b.a,na,b.b,nb]:[b.b,nb,b.a,na];
  const p=el('p',null,'m'),prima=b.media(indietro(J.data,30)),u=b.S.at(-1);
  p.append(el('strong',Math.abs(b.ora.m-50)<PARI?'Testa a testa':`${n[r>50?b.a:b.b]} in vantaggio di ${Math.abs(2*r-100)} punti`),`. ${!n1?(N==1?'L’unico sondaggio disponibile indica una parità':'Tutti i sondaggi indicano una parità'):`${n[x1]} è in testa ${N==1?'nell’unico sondaggio disponibile':`in ${quanti(n1,'sondaggio','sondaggi')} su ${N}`}${n2?`, ${n[x2]} in ${n2}`:''}${pari?`, parità in ${pari}`:''}`}.${N>1&&new Set(b.S.map(q=>q[1])).size==1?` Tutti i sondaggi sono stati realizzati da ${u[1]}.`:''}`+(u[0]<indietro(J.data,30)?` Il sondaggio più recente è ${pre('del',gm(u[0],mese))}.`:prima?.n>1?` Un mese fa la media era ${Math.round(prima.m)}–${100-Math.round(prima.m)}.`:''));
  d.append(t,ba,p,tempo(J,b,W,giu,su));return d}
// sopra il 50% e' avanti il primo nome, sotto il secondo: la scala segna la percentuale di chi e' avanti
function tempo(J,b,W,giu,su){
  const n=J.nomi,H=128,L=106,R=8,T=4,B=24,t0=+new Date(indietro(J.data,90)+'T12:00'),t1=+new Date(J.data+'T12:00'),x=q=>L+(+new Date(q+'T12:00')-t0)/(t1-t0)*(W-L-R),y=v=>T+(su-v)/(su-giu)*(H-T-B);
  const s=sv('svg',{viewBox:`0 0 ${W} ${H}`,role:'img','aria-label':`${n[b.a]} contro ${n[b.b]}: ${quanti(b.S.length,'sondaggio','sondaggi')} in 90 giorni, ${n[b.a]} tra ${num(Math.min(...b.S.map(q=>q[2])),0)} e ${num(Math.max(...b.S.map(q=>q[2])),0)}%`}),g=el('div',null,'g');
  s.append(sv('rect',{x:L,y:y(50+PARI),width:W-L-R,height:y(50-PARI)-y(50+PARI),fill:'var(--trk)'}));
  [60,40].forEach(v=>s.append(sv('line',{x1:L,x2:W-R,y1:y(v),y2:y(v),stroke:'var(--line)'})));
  s.append(sv('line',{x1:L,x2:W-R,y1:y(50),y2:y(50),stroke:'var(--mut)','stroke-width':1.5,'stroke-dasharray':'6 4'}));
  [[60,n[b.a],'60%'],[40,n[b.b],'60%']].forEach(([v,a,c])=>s.append(sv('text',{x:0,y:y(v)+4,class:'n'},a),sv('text',{x:L-8,y:y(v)+4,'text-anchor':'end'},c)));s.append(sv('text',{x:L-8,y:y(50)+4,'text-anchor':'end'},'50%'));
  [[90,'start'],[45,'middle'],[0,'end']].forEach(([q,a])=>{const e=indietro(J.data,q);s.append(sv('text',{x:x(e),y:H-5,'text-anchor':a},gm(e)))});
  b.S.forEach(q=>s.append(sv('circle',{cx:x(q[0]),cy:y(q[2]),r:4.5,fill:q[2]==50?'var(--mut)':colore(q[2]>50?b.a:b.b),stroke:'var(--card)','stroke-width':1.5,opacity:.85})));
  let l='';for(let q=90;q>=0;q-=3){const e=indietro(J.data,q),m=b.media(e);if(m?.n>1&&indietro(e,10)<=b.S.at(-1)[0])l+=(l?'L':'M')+x(e).toFixed(1)+' '+y(m.m).toFixed(1)}if(l)s.append(sv('path',{d:l,fill:'none',stroke:'var(--fg)','stroke-width':2,'stroke-linejoin':'round','stroke-linecap':'round'}));
  const a=sv('circle',{r:7,fill:'none',stroke:'var(--fg)','stroke-width':2,visibility:'hidden'});s.append(a);g.append(s);
  tocca(s,e=>{const r=s.getBoundingClientRect(),k=W/r.width,px=(e.clientX-r.left)*k,py=(e.clientY-r.top)*k,q=b.S.reduce((m,c)=>{const f=Math.hypot(x(c[0])-px,y(c[2])-py);return f<m[0]?[f,c]:m},[1e9])[1];
    a.setAttribute('cx',x(q[0]));a.setAttribute('cy',y(q[2]));a.setAttribute('visibility','visible');fumetto(g,e,[`${n[b.a]} ${num(q[2])} – ${n[b.b]} ${num(100-q[2])}`,`${q[1]}, ${gm(q[0])}`],null)},()=>{via(g);a.setAttribute('visibility','hidden')});
  return g}
function duelli(J,D,k,box=$('duelli')){
  const Q=sfide(J,D,k),n=J.nomi,w=larga(box),W=w>=620?(w-40)/2:w,griglia=q=>{const e=el('div',null,'sfide');e.append(...q.map(b=>sfida(J,b,W,Q.giu,Q.su)));return e},altre=Q.slice(4),t=el('details');
  t.append(el('summary','Mostra i dati in tabella'));tabella(t,['Sfida','Media','Intervallo dei risultati','Ultimo sondaggio','Sondaggi negli ultimi 90 giorni'],Q.map(b=>{const v=b.S.map(q=>q[2]),u=b.S.at(-1);return[`${n[b.a]} – ${n[b.b]}`,`${num(b.ora.m)} – ${num(100-b.ora.m)}`,`${num(Math.min(...v))} – ${num(Math.max(...v))}`,`${num(u[2])} – ${num(100-u[2])} (${u[1]}, ${gm(u[0])})`,v.length]}));
  const x=[griglia(Q.slice(0,4))];if(altre.length){const a=el('details');a.append(el('summary',`${altre.length==1?'L’altra ipotesi di ballottaggio esaminata':'Le altre ipotesi di ballottaggio esaminate'} dai sondaggi: ${altre.map(b=>`${n[b.a]} – ${n[b.b]}`).join(', ')}`),griglia(altre));x.push(a)}
  ridisegna(box,...x,t);return Q}
// grafici rifatti fuori dallo schermo, solo per l'immagine da salvare: piu' stretti, cosi' le scritte restano leggibili
function fuori(f,w=720){const b=el('div');b.style.cssText=`position:fixed;left:-9999px;top:0;width:${w}px`;b.setAttribute('aria-hidden','true');document.body.append(b);setTimeout(()=>b.remove(),5000);f(b);return b.querySelector('svg')}
const foto=id=>PARTITI[id]?fetch(IMG+id+'.webp').then(r=>r.ok?r.blob():null).then(b=>b&&new Promise(ok=>{const f=new FileReader;f.onload=()=>ok(f.result);f.readAsDataURL(b)})).catch(()=>null):null;
async function svgBarre(righe){
  const W=1460,P=104,F=await Promise.all(righe.map(r=>foto(r[0]))),s=sv('svg',{viewBox:`0 0 ${W} ${righe.length*P}`});
  righe.forEach(([id,n,v],i)=>{const y=i*P,c=`var(${COL[id]||'--alt'})`,k=sv('clipPath',{id:'cf'+i});k.append(sv('circle',{cx:46,cy:y+50,r:38}));
    s.append(k,sv('circle',{cx:46,cy:y+50,r:42,fill:c}));if(F[i])s.append(sv('image',{href:F[i],x:8,y:y+12,width:76,height:76,'clip-path':`url(#cf${i})`}));
    s.append(sv('text',{x:112,y:y+60,style:'font:600 32px var(--sans);fill:var(--fg)'},n),sv('rect',{x:360,y:y+32,width:940,height:36,fill:'var(--trk)'}),sv('rect',{x:360,y:y+32,width:Math.max(3,9.4*v),height:36,fill:c}),sv('text',{x:W,y:y+62,'text-anchor':'end',style:'font:600 36px var(--sans);fill:var(--fg)'},pct(v)))});
  return fuori(b=>b.append(s))}
// l'ultimo sondaggio: una lista di candidati alla volta, con le variazioni dal sondaggio precedente dello stesso istituto.
// Si confrontano solo liste con gli stessi candidati principali; gli altri possono cambiare se in tutto valgono al massimo tre punti, e si scrive quali
const PERNI=['le-pen','bardella','rn-generico','melenchon','lisnard','philippe','attal','retailleau','glucksmann','hollande','faure'],elenca=v=>v.length<2?v.join(''):v.slice(0,-1).join(', ')+' e '+v.at(-1);
function precedente(x,T){
  const da=indietro(x.terrain_fin,60),C=T.filter(y=>y.institut==x.institut&&y.tour==x.tour&&y.terrain_fin<x.terrain_fin&&y.terrain_fin>=da).map(y=>{
    const piu=Object.keys(x.p).filter(c=>!(c in y.p)),meno=Object.keys(y.p).filter(c=>!(c in x.p)),peso=piu.reduce((a,c)=>a+x.p[c],0)+meno.reduce((a,c)=>a+y.p[c],0);return{y,piu,meno,peso}})
    .filter(q=>![...q.piu,...q.meno].some(c=>PERNI.includes(c))&&q.peso<=3);
  return C.sort((a,b)=>b.y.terrain_fin.localeCompare(a.y.terrain_fin)||a.peso-b.peso||b.y.configuration_principale-a.y.configuration_principale)[0]}
// margine di errore della differenza tra due sondaggi (95%), sulle persone che hanno davvero espresso un'intenzione di voto. Sotto il 3% non si giudica: mezzo punto e' un arrotondamento
const oltre=(a,b,na,nb)=>{const p=(a+b)/2;return p>=3&&na>0&&nb>0&&Math.abs(a-b)>1.96*Math.sqrt(p*(100-p)*(1/na+1/nb))};
// «meno di 1%» e' registrato come 0,5: si riconosce perche' gli altri punteggi sono interi. Si scrive com'era e senza variazione
const sottoUno=(x,c)=>x.p[c]==.5&&Object.values(x.p).every(v=>v==.5||v%1==0),quota=(x,c)=>sottoUno(x,c)?'<1%':mil(x.p[c])+'%';
const netta=(z,w)=>oltre(z.p[z.a],w.p[z.a],+z.base_reale,+w.base_reale);
const scarto=(v,w=1)=>Math.abs(v)<.05?'=':`${v>0?'▲ +':'▼ −'}${num(Math.abs(v),v%1?w:0)}`;
function liste(X,N){                                                             // nome di ogni lista: i candidati che la distinguono; due liste uguali si distinguono dai candidati minori
  const b=X.map(x=>{const h=c=>c in x.p,k=['lisnard','philippe','attal','retailleau'].filter(h).map(c=>N[c]),a=[...['hollande','faure'].filter(h).map(c=>N[c]),...(h('bardella')?['Bardella']:[])];return k.length+a.length?'Con '+elenca([...k,...a]):'Senza candidati di centro e di destra'});
  return X.map((x,i)=>{const j=b.indexOf(b[i]);if(j==i)return b[i];const y=X[j],piu=Object.keys(x.p).filter(c=>!(c in y.p)).map(c=>N[c]),meno=Object.keys(y.p).filter(c=>!(c in x.p)).map(c=>N[c]);
    return b[i]+(piu.length?`, più ${elenca(piu)}`:'')+(meno.length?`, senza ${elenca(meno)}`:'')+(piu.length+meno.length?'':` (ipotesi ${x.configuration})`)})}
function ultimo(J,D,dopo='',anche=false){
  const N=D.N,T=Object.values(D.G).flat(),per=X=>[...new Set(X.map(x=>x.sondage_id))].map(id=>X.filter(x=>x.sondage_id==id)),recente=s=>s[0].terrain_fin>dopo,data=(a,b)=>b[0].terrain_fin.localeCompare(a[0].terrain_fin);
  const S=per(T).filter(recente).sort(data),A=per(D.attesa||[]).filter(recente).filter(s=>!S.length||s[0].terrain_fin>=indietro(S[0][0].terrain_fin,30)).sort(data),U=(anche?[...A,...S]:S).sort(data);
  $('ult').hidden=!U.length;if(!U.length)return;
  // i sondaggi in attesa della scheda compaiono solo se il lettore lo chiede
  $('uaw').hidden=!A.length;if(A.length)gruppo($('ua'),[[0,'Solo verificati'],[1,`Anche da verificare (${A.length})`]],+anche,k=>ultimo(J,D,dopo,!!k));
  const R=U.filter((s,i)=>!i||s[0].terrain_fin>=indietro(U[0][0].terrain_fin,30)),P=Object.fromEntries((J.previsioni?.[J.riferimento+'/'+J.rn]||[]).map(x=>[x.id,x.passa])),quando=x=>{const a=x.terrain_debut,b=x.terrain_fin,f=gm(b,mese);return a==b?f:a.slice(0,7)==b.slice(0,7)?`${+a.slice(8)}–${f}`:`${gm(a,mese)} – ${f}`};
  scelta($('us'),R.map((s,i)=>[i,`${s[0].institut}, ${quando(s[0])}${s[0].attesa?' · da verificare':''}`]),'0');
  // l'avviso parla anche degli altri sondaggi da verificare, se ce ne sono
  const altri=R.filter(s=>s[0].attesa).length-1;
  const sondaggio=()=>{
    const s=R[$('us').value],x0=s[0],A=s.filter(x=>x.tour=='1').sort((a,b)=>b.configuration_principale-a.configuration_principale||a.configuration-b.configuration),B=s.filter(x=>x.tour=='2'&&x.b).sort((a,b)=>(P[b.a]||0)*(P[b.b]||0)-(P[a.a]||0)*(P[a.b]||0)),L=liste(A,N);
    $('ud').textContent=x0.echantillon?`${mil(x0.echantillon)} intervistati. `:'';
    if(/^https:/.test(x0.documento)){const a=el('a',x0.documento.includes('commission-des-sondages')?'Scheda ufficiale (in francese)':x0.attesa?'Dov’è stato pubblicato (in francese)':'Rapporto dell’istituto (in francese)');a.href=x0.documento;$('ud').append(a)}
    $('uw').hidden=!x0.attesa;if(x0.attesa)$('uw').replaceChildren(el('b','Non ancora verificato.'),` I numeri ${altri?`di questo sondaggio e ${altri==1?'dell’altro segnato':`degli altri ${altri} segnati`} «da verificare»`:'di questo sondaggio'} sono ripresi da Sondax, sulla base di Wikipedia, e non sono ancora stati controllati sulla scheda ufficiale della Commission des sondages. La previsione, la media e le probabilità si basano solo sui sondaggi verificati: ${altri?'questi sondaggi vi entreranno quando le loro schede saranno pubblicate':'questo sondaggio vi entrerà quando la scheda sarà pubblicata'} e i numeri risulteranno corretti.`);
    scelta($('ul'),L.map((l,i)=>[i,l]),'0');$('ul').parentElement.hidden=A.length<2;
    const lista=()=>{
      const x=A[$('ul').value],q=x&&precedente(x,T),y=q?.y,d=c=>y&&c in y.p&&!sottoUno(x,c)&&!sottoUno(y,c)?x.p[c]-y.p[c]:null,f=c=>d(c)!=null&&oltre(x.p[c],y.p[c],+x.base_reale,+y.base_reale),C=x?Object.keys(x.p).sort((a,b)=>x.p[b]-x.p[a]||N[a].localeCompare(N[b],'it')):[],alti=C.filter((c,i)=>x.p[c]>=5||i<3),bassi=C.filter(c=>!alti.includes(c));
      const segno=(v,forte)=>{const e=el('span',v==null?'':scarto(v),'dl'+(forte?' forte':''));if(v!=null)e.setAttribute('aria-label',Math.abs(v)<.05?'invariato':`${v>0?'in aumento':'in calo'} di ${quanti(num(Math.abs(v),v%1?1:0),'punto','punti')}`);return e};
      const righe=alti.map(c=>{const e=el('div',null,'ur'),t=el('div',null,'t'),i=el('i');i.style.cssText=`width:${x.p[c]/Math.max(40,x.p[C[0]])*100}%;--c:${colore(c)}`;t.append(i);e.append(chi(c,N[c],true),t,el('b',quota(x,c)),segno(d(c),f(c)));return e});
      $('u1').hidden=!x;$('u1r').replaceChildren(...righe);$('u1m').replaceChildren(...bassi.map(c=>{const e=el('span');e.append(N[c]+' ',el('b',quota(x,c)),' ',segno(d(c),f(c)));return e}));
      const V=B.map(z=>({z,w:precedente(z,T)?.y})).map(({z,w})=>({z,w,v:w?z.p[z.a]-w.p[z.a]:null}));
      // la data del confronto sta una volta sola accanto al titolo della colonna; se le sfide ne hanno piu' d'una, sotto ognuna
      const date=[...new Set(V.filter(q=>q.w).map(q=>q.w.terrain_fin))],una=date.length==1,risp=g=>`rispetto ${pre('al',gm(g,mese))}`;$('u1d').textContent=y?risp(y.terrain_fin):'';$('u2d').textContent=una?risp(date[0]):'';
      $('u2').hidden=!V.length;$('u2').parentElement.classList.toggle('sola',!V.length||!x);
      $('u2r').replaceChildren(...V.map(({z,w,v})=>{const e=el('div',null,'ub'),t=el('div',null,'capi'),capo=c=>{const h=el('div',null,'ch');h.style.setProperty('--c',colore(c));h.append(el('span',N[c]),el('b',mil(z.p[c])+'%'));return h},m=el('div',null,'mezzo'),i1=el('i'),i2=el('i');
        t.append(capo(z.a),capo(z.b));i1.style.cssText=`width:${z.p[z.a]}%;background:${colore(z.a)}`;i2.style.cssText=`flex:1;background:${colore(z.b)}`;m.append(i1,i2,el('u'));m.setAttribute('aria-hidden','true');
        const r=el('p',null,'m');if(v==null)r.textContent='Nessun sondaggio recente dello stesso istituto per il confronto';else if(Math.abs(v)<.05)r.textContent=una?'Invariato':`Invariato ${risp(w.terrain_fin)}`;else{const g=v>0?z.a:z.b;r.append(el('span',`${N[g]} ${scarto(Math.abs(v))}`,'dl'+(netta(z,w)?' forte':'')),`${una?'':' '+risp(w.terrain_fin)}${netta(z,w)?', oltre il margine di errore':''}`)}
        e.append(t,m,r);return e}));
      // due frasi: com'e' la corsa in questo sondaggio, che cosa e' cambiato
      let testo='',cambi='';
      if(x&&C.length>2){const [a,b,c]=C,pari=C.slice(1).filter(k=>x.p[k]==x.p[b]),g=x.p[b]-x.p[c];
        testo=pari.length>1?`${N[a]} è in testa; ${elenca(pari.map(k=>N[k]))} sono alla pari per il secondo posto.`:`I primi due sono ${N[a]} e ${N[b]}. ${N[c]} è a ${quanti(num(g,g%1?1:0),'punto','punti')} dal secondo posto${1.96*Math.sqrt(100*(x.p[b]+x.p[c]-g*g/100)/x.base_reale)>=g?', un distacco che rientra nel margine di errore':''}.`}
      if(x&&y){const F=C.filter(f),al=gm(y.terrain_fin,mese),di=[...(q.meno.length?[`allora c’era anche ${elenca(q.meno.map(c=>N[c]))}`.replace('c’era',q.meno.length>1?'c’erano':'c’era')]:[]),...(q.piu.length?[`${q.meno.length?'mentre':'allora'} ${q.piu.length>1?'mancavano':'mancava'} ${elenca(q.piu.map(c=>N[c]))}`]:[])];
        cambi=`Confronto con il sondaggio ${x.institut} ${pre('del',al)}, con gli stessi candidati${di.length?` principali (${di.join(', ')})`:''}. `+(F.length?`${F.length==1?'Supera il margine di errore soltanto la variazione in grassetto: quella':'Superano il margine di errore soltanto le variazioni in grassetto: quelle'} di ${elenca(F.map(c=>N[c]))}.`:C.some(c=>d(c))?'Nessuna variazione supera il margine di errore: sono differenze che possono dipendere semplicemente dal caso.':'')}
      else if(x)cambi=`Nessuna variazione da mostrare: nei due mesi precedenti ${x.institut} non aveva esaminato una lista con gli stessi candidati principali.`;
      $('uf').textContent=testo;$('uf').hidden=!testo;$('uv').textContent=cambi;$('uv').hidden=!cambi;
      salva('im7','ultimo-sondaggio',`Presidenziali francesi: il sondaggio ${x0.institut}`,`${x0.attesa?'Non ancora verificato sulla scheda ufficiale. ':''}${quando(x0)}${x0.echantillon?`, ${mil(x0.echantillon)} intervistati`:''}. ${x?`${L[$('ul').value]}. `:''}${y?`Variazioni${date.every(g=>g==y.terrain_fin)?'':' del primo turno'} in punti ${risp(y.terrain_fin)}, stesso istituto${C.some(f)||V.some(({z,w})=>w&&netta(z,w))?' (in grassetto quelle oltre il margine di errore)':''}. `:''}Intenzioni di voto, non previsioni del modello.`,async()=>{
        const solo=!x||!V.length,W=solo?1460:720;return[...(x?[['Primo turno',await svgPrimo(alti,bassi,c=>[N[c],x.p[c],d(c),f(c),quota(x,c)],W)]]:[]),...(V.length?[['Ballottaggio',svgDuelli(V,N,W)]]:[])]})};
    $('ul').onchange=lista;lista()};
  $('us').onchange=sondaggio;sondaggio()}
async function svgPrimo(alti,bassi,dati,W){
  const P=W>1000?92:78,Q=46,F=await Promise.all(alti.map(foto)),s=sv('svg',{viewBox:`0 0 ${W} ${alti.length*P+14+Math.ceil(bassi.length/2)*Q}`}),max=Math.max(40,...alti.map(c=>dati(c)[1])),L=250,Z=W-190;
  const tx=(x,y,t,st,a='start')=>sv('text',{x,y,'text-anchor':a,style:st},t),grande='font:600 25px var(--sans);fill:var(--fg)',col=f=>f?'var(--fg)':'var(--mut)';
  alti.forEach((c,i)=>{const [n,v,d,f,q]=dati(c),y=i*P+P/2,k=sv('clipPath',{id:'uf'+i}),co=`var(${COL[c]||'--alt'})`;k.append(sv('circle',{cx:33,cy:y,r:28}));s.append(k,sv('circle',{cx:33,cy:y,r:32,fill:co}));if(F[i])s.append(sv('image',{href:F[i],x:5,y:y-28,width:56,height:56,'clip-path':`url(#uf${i})`}));
    s.append(tx(80,y+9,n,grande),sv('rect',{x:L,y:y-12,width:Z-L,height:24,fill:'var(--trk)'}),sv('rect',{x:L,y:y-12,width:(Z-L)*v/max,height:24,fill:co}),tx(W-92,y+10,q,'font:600 28px var(--sans);fill:var(--fg)','end'));if(d!=null)s.append(tx(W,y+9,scarto(d),`font:${f?600:400} 22px var(--sans);fill:${col(f)}`,'end'))});
  bassi.forEach((c,i)=>{const [n,,d,f,q]=dati(c),m=W/2,x=i%2?m+20:0,y=alti.length*P+14+Math.floor(i/2)*Q+30,e=i%2?W:m-20;s.append(tx(x,y,n,'font:400 22px var(--sans);fill:var(--fg)'),tx(e-76,y,q,'font:600 22px var(--sans);fill:var(--fg)','end'));if(d!=null)s.append(tx(e,y,scarto(d),`font:${f?600:400} 19px var(--sans);fill:${col(f)}`,'end'))});
  return fuori(b=>b.append(s),W)}
function svgDuelli(V,N,W){
  const P=136,s=sv('svg',{viewBox:`0 0 ${W} ${V.length*P}`}),tx=(x,y,t,st,a='start')=>sv('text',{x,y,'text-anchor':a,style:st},t);
  V.forEach(({z,w,v},i)=>{const y=i*P,a=z.p[z.a],g=v>0?z.a:z.b,nome='font:600 25px var(--sans);fill:var(--fg)',n='font:600 30px var(--sans);fill:var(--fg)',X=W*a/100;
    s.append(tx(0,y+38,`${N[z.a]}  ${mil(a)}%`,nome),tx(W,y+38,`${mil(z.p[z.b])}%  ${N[z.b]}`,nome,'end'),sv('rect',{x:0,y:y+52,width:X-1.5,height:20,fill:colore(z.a)}),sv('rect',{x:X+1.5,y:y+52,width:W-X-1.5,height:20,fill:colore(z.b)}),sv('rect',{x:W/2-1.5,y:y+46,width:3,height:32,fill:'var(--fg)'}));
    s.append(tx(0,y+104,v==null?'Nessun sondaggio recente per il confronto':Math.abs(v)<.05?`Invariato rispetto ${pre('al',gm(w.terrain_fin,mese))}`:`${N[g]} ${scarto(Math.abs(v))} rispetto ${pre('al',gm(w.terrain_fin,mese))}`,`font:${v!=null&&Math.abs(v)>=.05&&netta(z,w)?'600 20px var(--sans);fill:var(--fg)':'400 20px var(--sans);fill:var(--mut)'}`))});
  return fuori(b=>b.append(s),W)}
// il primo nome e' chi ha vinto
const COPPIE={2002:'Chirac – Jean-Marie Le Pen',2007:'Sarkozy – Royal',2012:'Hollande – Sarkozy',2017:'Macron – Marine Le Pen',2022:'Macron – Marine Le Pen'};
function passato(J){
  const R=J.test.righe,k=J.fase==3?'vince':'coppia';$('s5').hidden=false;
  if(k=='vince'){$('t1').textContent='Il grafico mostra quale probabilità di vittoria il modello avrebbe assegnato, prima del primo turno, al candidato poi effettivamente eletto presidente.';$('t2').textContent='Quale probabilità avrebbe avuto il vincitore delle elezioni?'}
scelta($('tg'),R.map(r=>[r.giorni,r.giorni+' giorni']),R.reduce((a,r)=>Math.abs(r.giorni-J.giorni)<Math.abs(a-J.giorni)?r.giorni:a,R[0].giorni));
  const q=J.test.confronto;if(q)$('t3').textContent=`Nell’indicare i due finalisti, una semplice media degli ultimi cinque sondaggi, con la stessa stima dell’incertezza, avrebbe dato risultati ${Math.abs(q[0]-q[1])<.1?'simili':q[1]>q[0]?'migliori':'peggiori'}${q[0]-q[1]>=.1?'.':q[1]-q[0]>=.1?', anche se cinque elezioni sono poche per trarne conclusioni.':': cinque elezioni non bastano a dimostrare che su questo punto il modello sia più preciso.'}`;
  const f=()=>{const r=R.find(r=>r.giorni==$('tg').value);barre($('test'),Object.entries(COPPIE).map(([a,t])=>[`${a}: ${k=='vince'?t.split(' – ')[0]:t}`,r[a][k]]))};$('tg').onchange=f;f();
  $('tp').textContent=k=='vince'?'La verifica riguarda soltanto cinque elezioni: un numero troppo limitato per trarre conclusioni definitive sull’affidabilità del modello.':'Con cinque candidati competitivi esistono dieci possibili coppie di ballottaggio. Scegliendone una a caso, si avrebbe il 10% di probabilità di indovinare. Nel 2002 quasi nessun sondaggio indicava Jean-Marie Le Pen tra i possibili finalisti: neppure il modello avrebbe previsto il suo arrivo al ballottaggio.'}

// le campagne passate alla stessa distanza dal voto: chi era in testa nella media dei sondaggi e chi arrivo' al ballottaggio (dati/campagne.json, da scripts/campagne.py)
const ANTICHI={mitterrand:'Mitterrand',giscard:'Giscard',chirac:'Chirac',marchais:'Marchais',barre:'Barre',jospin:'Jospin',balladur:'Balladur',sarkozy:'Sarkozy',royal:'Royal',bayrou:'Bayrou',hollande:'Hollande',macron:'Macron',fillon:'Fillon',pecresse:'Pécresse',jadot:'Jadot',hamon:'Hamon',melenchon:'Mélenchon',zemmour:'Zemmour',chevenement:'Chevènement',hue:'Hue',laguiller:'Laguiller',lajoinie:'Lajoinie',mamere:'Mamère',besancenot:'Besancenot',buffet:'Buffet',villiers:'Villiers',joly:'Joly'};
const antico=(c,a,h)=>c=='le-pen'?(a<2012?'J.-M. Le Pen':'Le Pen'):c=='hamon'&&h>84?'Socialisti':ANTICHI[c]||cognome(c);          // i socialisti scelsero Hamon il 29 gennaio 2017
// elezioni confrontabili a h giorni dal voto (dalla piu' recente), quelle in cui i primi due erano i finalisti e quelle in cui chi era in testa si qualifico'
function allora(C,h){const E=Object.entries(C).map(([a,o])=>({a:+a,fin:o.risultato.slice(0,2).map(x=>x[0]),m:o.media[h]})).reverse(),V=E.filter(e=>e.m);return{V,due:V.filter(e=>e.m.filter(x=>x[2]<3&&e.fin.includes(x[0])).length==2),primo:V.filter(e=>e.fin.includes(e.m[0][0])),manca:E.filter(e=>!e.m)}}
async function campagne(J){
  const h0=J.giorni,d=$('s5').querySelector('details');$('cam').hidden=!(h0>0&&h0<=120&&(J.fase==1||J.fase==2));$('cric').hidden=true;if($('cam').hidden)return;
  let C;try{C=await prendi('dati/campagne.json','json')}catch(e){console.error(e);$('cam').hidden=true;return}
  const G=h=>h==1?'1 giorno':h+' giorni',R=allora(C,h0),a=el('a','Guarda chi era in testa allora');a.href='#s5';a.onclick=()=>apri('s5');$('cric').hidden=!R.V.length;
  $('cric').replaceChildren(`Nelle elezioni passate, a ${G(h0)} dal voto, i primi due nei sondaggi arrivarono poi entrambi al ballottaggio in ${R.due.length} casi su ${R.V.length}. `,a);
  const fare=()=>{
    if(!d.open||fare.fatto)return;fare.fatto=true;scelta($('cg'),[h0,...[90,60,30,14,7].filter(h=>h<h0)].map((h,i)=>[h,i?G(h):`Come oggi: ${G(h)}`]),h0);
    const f=()=>{
      const h=+$('cg').value,{V,due,primo,manca}=allora(C,h);
      const oggi=h==h0?{a:'2027, oggi',fin:[],m:Object.entries(J.medie[J.riferimento]).sort((a,b)=>b[1]-a[1]).slice(0,4).map(([c,v],i)=>[c,v,i+1])}:null,T=[...(oggi?[oggi]:[]),...V].map(e=>({t:String(e.a),oggi:e==oggi,r:e.m.map(([c,v,p])=>({n:e==oggi?J.nomi[c]:antico(c,e.a,h),v,p,si:e.fin.includes(c)}))}));
      $('ct').textContent=`Chi era in testa nei sondaggi a ${G(h)} dal voto?`;
      $('cs').textContent=`I primi due arrivarono poi entrambi al ballottaggio in ${due.length} elezioni su ${V.length}. Chi era in testa ci arrivò ${primo.length==V.length?'sempre':`in ${primo.length} su ${V.length}`}.`;
      $('cr').replaceChildren(...T.map(e=>{const b=el('div',null,'ce'+(e.oggi?' ora':''));b.append(el('h4',e.t));e.r.forEach(x=>{const r=el('div',null,'cl'+(x.si?' si':'')),n=el('span',(x.p>4?x.p+'º ':'')+x.n),t=el('div',null,'t'),i=el('i');i.style.width=Math.min(100,x.v/40*100)+'%';if(x.si){const s=el('span','✓','cv');s.setAttribute('role','img');s.setAttribute('aria-label','arrivò al ballottaggio');n.append(' ',s)}t.append(i);r.append(n,el('b',num(x.v,0)+'%'),t);b.append(r)});return b}));
      $('cn').textContent=(manca.length?`Manca il ${manca.map(e=>e.a).join(', ')}: a quella distanza dal voto Jospin non era ancora candidato. `:'')+'Le percentuali sono la media dei sondaggi usciti fino a quel giorno, calcolata come quella di oggi. I sondaggi del passato vengono da Wikipedia e non sono stati verificati uno per uno; fino al 1995 sono pochi e quasi tutti di un solo istituto.';
      salva('im8','campagne-passate',`A ${G(h)} dal voto, chi era in testa?`,`Media dei sondaggi francesi di allora: in bianco e con la spunta chi arrivò poi al ballottaggio. I primi due ci arrivarono entrambi in ${due.length} elezioni su ${V.length}. Sondaggi storici da Wikipedia, non verificati.`,()=>T.map(e=>[e.t,svgCampagna(e.r,e.oggi)]))};
    $('cg').onchange=f;f()};
  d.addEventListener('toggle',fare);fare()}
function svgCampagna(R,ora){
  const W=440,P=56,s=sv('svg',{viewBox:`0 0 ${W} ${R.length*P}`});
  R.forEach((x,i)=>{const y=i*P,c=x.si||ora?'var(--fg)':'var(--mut)';s.append(sv('text',{x:0,y:y+24,style:`font:${x.si?600:400} 22px var(--sans);fill:${c}`},(x.p>4?x.p+'º ':'')+x.n+(x.si?'  ✓':'')),sv('text',{x:W,y:y+24,'text-anchor':'end',style:`font:600 22px var(--sans);fill:${c}`},num(x.v,0)+'%'),sv('rect',{x:0,y:y+33,width:W,height:9,fill:'var(--trk)'}),sv('rect',{x:0,y:y+33,width:W*Math.min(1,x.v/40),height:9,fill:x.si?'var(--fg)':'var(--no)'}))});
  return fuori(b=>b.append(s),W)}

// ---------- secondo parere e condivisione ----------
// solo numeri gia' visibili in questa pagina
const correzioneRN=J=>J.fase==3&&J.correzione_rn&&Object.values(J.ballottaggio)[0]?.some(b=>['le-pen','bardella'].includes(b.a)||['le-pen','bardella'].includes(b.b));
function richiesta(J,k,nomeSc,sc){
  const n=J.nomi,P=(J.previsioni[k]||[]).filter(x=>x.passa>=1).sort((a,b)=>b.passa-a.passa),A=J.andamento[k.split('/')[0]],r=[];
  r.push(`Sto consultando un modello elettorale sulle presidenziali francesi del 2027 (primo turno ${pre('il',gm(J.calendario.primo,mese))}, ballottaggio ${pre('il',gm(J.calendario.secondo,mese))}). Il modello è disponibile all’indirizzo ${SITO} ed è aggiornato ${pre('al',lungo(J.data))}. Spiegami i risultati con un linguaggio accessibile a una persona che segue la politica, ma non ha conoscenze specialistiche di statistica o di modelli elettorali.`);
  if(J.fase<3)r.push(`PROBABILITÀ DI ACCEDERE AL BALLOTTAGGIO, scenario «${nomeSc}» con ${k.endsWith('bardella')?'Bardella':'Le Pen'} per il Rassemblement National: ${P.map(x=>`${n[x.id]} ${pct(x.passa)}`).join(', ')}. Poiché i candidati che si qualificano sono due, la somma delle probabilità è vicina al 200%${J.eletto?.[k]>=.5?`: in ${quanti(su100(J.eletto[k]),'simulazione','simulazioni')} su 100 un candidato supera il 50% ed è eletto subito, senza ballottaggio`:''}. Queste probabilità non rappresentano le percentuali di voto previste.`);
  else{const q=Object.keys(J.ballottaggio)[0],b=J.ballottaggio[q][0];r.push(`BALLOTTAGGIO: ${n[b.a]} contro ${n[b.b]}. In nove simulazioni su dieci, ${n[b.a]} ottiene tra il ${num(b.min90,0)}% e il ${num(b.max90,0)}% dei voti.`)}
  if(sc)r.push(`SIMULAZIONE SENZA LA CORREZIONE PER MÉLENCHON, quella che sto consultando in questo momento: ${J.senza.previsioni[k].filter(x=>x.passa>=1).sort((a,b)=>b.passa-a.passa).map(x=>`${n[x.id]} ${pct(x.passa)}`).join(', ')}. Serve a capire quanto pesa la correzione: non è la previsione ufficiale del modello, che è quella riportata sopra. Spiegami anche le differenze tra le due.`);
  if(A&&J.fase<3)r.push(`MEDIA DEI SONDAGGI (con ${n[J.rn]}): ${Object.entries(A.serie).filter(([,v])=>v.at(-1)!=null).map(([c,v])=>`${n[c]} ${num(v.at(-1))}%`).join(', ')}. Si tratta delle intenzioni di voto attuali, non di una previsione del risultato elettorale.`);
  if(J.ballottaggi.length)r.push(`SONDAGGI SULLE POSSIBILI SFIDE AL BALLOTTAGGIO, il più recente per ciascuna sfida: ${J.ballottaggi.map(b=>{const u=b.sondaggi.at(-1);return`${n[b.a]} ${num(u[2])} – ${n[b.b]} ${num(100-u[2])} (${u[1]}, ${gm(u[0])})`}).join('; ')}.`);
  const cRN=correzioneRN(J);
  r.push('METODOLOGIA: il modello calcola una media dei sondaggi verificati attraverso le schede ufficiali della Commission des sondages, attribuendo maggiore peso a quelli recenti e correggendo le differenze sistematiche tra gli istituti. Realizza un milione di simulazioni, tenendo conto degli errori osservati nelle elezioni presidenziali francesi dal 2002 al 2022.'+(J.fase<3?' Applica inoltre una correzione a favore di Mélenchon e a sfavore dei candidati socialisti, poiché nelle campagne del 2012, del 2017 e del 2022, a diversi mesi dal voto, i sondaggi tendevano a sottostimare il primo e a sovrastimare i secondi, soprattutto nel 2017. Sulle elezioni passate questa correzione rende più precise le percentuali di voto stimate, ma non la probabilità di arrivare al ballottaggio.':cRN?` Applica inoltre una correzione di ${num(J.correzione_rn)} punti percentuali a sfavore del candidato del Rassemblement National, poiché nei ballottaggi del 2002, 2017 e 2022 i sondaggi tendevano a sovrastimarne il consenso, in media, di 3 o 4 punti.`:''));
  r.push(J.fase==3?'CHE COSA TI CHIEDO. 1. Spiega chi è favorito e quanto è solido il suo vantaggio. 2. Se puoi consultare il web, cerca i sondaggi più recenti sul ballottaggio, confrontali con questi dati e indica le fonti e le date di pubblicazione; se non puoi, dichiaralo esplicitamente. 3. Individua da tre a cinque sviluppi politici o elettorali concreti che potrebbero cambiare il quadro prima del voto.'+(cRN?' 4. Valuta criticamente la correzione applicata al candidato del Rassemblement National, considerando anche la limitata quantità di dati storici a disposizione. 5. ':' 4. ')+'Spiega quanto ritieni attendibili le previsioni del modello, illustrandone i principali punti di forza e di debolezza. Distingui sempre i risultati del modello, le informazioni verificate attraverso fonti esterne e le tue valutazioni. Non presentare le probabilità come certezze.':'CHE COSA TI CHIEDO. 1. Spiega chi è favorito, quanto è solido il suo vantaggio e per quali candidati la corsa al ballottaggio rimane aperta. 2. Se puoi consultare il web, cerca i sondaggi più recenti, confrontali con questi dati e indica le fonti e le date di pubblicazione; se non puoi, dichiaralo esplicitamente. 3. Individua da tre a cinque sviluppi politici o elettorali concreti che potrebbero cambiare il quadro prima del voto. 4. Valuta criticamente la correzione applicata a Mélenchon, considerando anche la limitata quantità di dati storici a disposizione. 5. Spiega quanto ritieni attendibili le previsioni del modello, illustrandone i principali punti di forza e di debolezza. Distingui sempre i risultati del modello, le informazioni verificate attraverso fonti esterne e le tue valutazioni. Non presentare le probabilità come certezze.');
  return r.join('\n\n')}
function assistenti(testo){
  const A=[['Claude','Verifica e interpreta','https://claude.ai/new?q='],['ChatGPT','Interpreta lo scenario','https://chatgpt.com/?q='],['Perplexity','Controlla sul web','https://www.perplexity.ai/?q='],['Gemini','Confronta con altri dati','https://www.google.com/search?udm=50&q=']];
  $('rich').textContent=testo;const c=el('button','Copia la richiesta');c.type='button';c.prepend(icona('link'));c.append(el('span','Utilizzala con un altro assistente'));
  c.onclick=async()=>{try{await navigator.clipboard.writeText(testo);$('aie').textContent='Richiesta copiata.'}catch{$('rich').parentElement.open=true;getSelection().selectAllChildren($('rich'));$('aie').textContent='Il testo è selezionato: copialo a mano.'}};
  $('ai').replaceChildren(...A.map(([n,s,u])=>{const a=el('a',n,'bot');a.prepend(icona(n));a.href=u+encodeURIComponent(testo);a.target='_blank';a.rel='noopener noreferrer';a.append(el('span',s));return a}),c)}
const ICONE={                                                                    // social: le stesse del modello Germania; assistenti: Simple Icons (CC0). Riquadro 24x24
  Claude:'m4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z',
  ChatGPT:'M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z',
  Perplexity:'M22.3977 7.0896h-2.3106V.0676l-7.5094 6.3542V.1577h-1.1554v6.1966L4.4904 0v7.0896H1.6023v10.3976h2.8882V24l6.932-6.3591v6.2005h1.1554v-6.0469l6.9318 6.1807v-6.4879h2.8882V7.0896zm-3.4657-4.531v4.531h-5.355l5.355-4.531zm-13.2862.0676 4.8691 4.4634H5.6458V2.6262zM2.7576 16.332V8.245h7.8476l-6.1149 6.1147v1.9723H2.7576zm2.8882 5.0404v-3.8852h.0001v-2.6488l5.7763-5.7764v7.0111l-5.7764 5.2993zm12.7086.0248-5.7766-5.1509V9.0618l5.7766 5.7766v6.5588zm2.8882-5.0652h-1.733v-1.9723L13.3948 8.245h7.8478v8.087z',
  Gemini:'M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58 12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96 2.19.93 3.81 2.55t2.55 3.81',
  link:'M10 13a5 5 0 0 1 0-7l1.5-1.5a5 5 0 0 1 7 7L17 13 M14 11a5 5 0 0 1 0 7L12.5 19.5a5 5 0 0 1-7-7L7 11'};
function icona(n){
  const s=document.createElementNS('http://www.w3.org/2000/svg','svg'),d=document.createElementNS('http://www.w3.org/2000/svg','path');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');d.setAttribute('d',ICONE[n]);if(n==='link')s.setAttribute('class','tratto');s.append(d);return s}
// le parti tecniche in fondo sono chiuse: chi ci arriva dall'indice, da un link o perche' le previsioni mancano le trova aperte
const apri=id=>{const d=$(id)?.querySelector(':scope>.appr');if(d)d.open=true};
$('cdis').querySelector('a').onclick=()=>apri('sim');
$('ist').querySelector('.appr').addEventListener('toggle',e=>{if(e.target.open&&e.target.classList.contains('appr'))$('ic').onchange?.()});   // da chiuso il grafico non conosce la sua larghezza
function indice(){const v=[...document.querySelectorAll('main section')].filter(s=>!s.hidden);$('indice').hidden=!v.length;$('indice').querySelector('ol').replaceChildren(...v.map(s=>{const l=el('li'),a=el('a',s.querySelector('h2,h3').textContent);a.href='#'+s.id;a.onclick=()=>apri(s.id);l.append(a);return l}))}

// ---------- sezioni ----------
const punti=d=>Math.abs(d)<.05?'stabile':`${d>0?'▲ +':'▼ −'}${num(Math.abs(d))}`;
const piu=(v,d=1)=>(+Math.abs(v).toFixed(d)?v>0?'+':'−':'')+num(Math.abs(v),d);
const V={periodo:0,confronto:30,scelti:null,senza:false};                         // scelte del lettore: media e correzione
// sondaggi usciti e probabilita' cambiate negli ultimi sette giorni
function novita(J,D,H){
  const n=J.nomi,da=indietro(J.data,7),u={};$('nov').hidden=!H||!D;if(!H||!D)return;
  D.V.forEach(r=>{if(r.terrain_fin>da&&r.terrain_fin<=J.data)u[r.sondage_id]=`${r.institut} (${gm(r.terrain_fin,mese)})`});
  const S=Object.values(u).reverse(),x=+new Date(da),i=H.date.reduce((b,d,j)=>Math.abs(new Date(d)-x)<Math.abs(new Date(H.date[b])-x)?j:b,0);
  const M=i==H.date.length-1?[]:Object.entries(H.serie).filter(([,v])=>v[i]!=null&&v.at(-1)!=null&&su100(v[i])!=su100(v.at(-1))&&Math.abs(v.at(-1)-v[i])>=1).sort((a,b)=>Math.abs(b[1].at(-1)-b[1][i])-Math.abs(a[1].at(-1)-a[1][i]));
  const riga=(t,x)=>{const p=el('p');p.append(el('strong',t+' '),x);return p};
  $('novt').replaceChildren(riga(S.length?S.length==1?'Un nuovo sondaggio:':`${S.length} nuovi sondaggi:`:'Nessun nuovo sondaggio.',S.length?S.join(', ')+'.':''),
    riga('Le probabilità di accedere al ballottaggio:',M.length?M.map(([c,v])=>`${n[c]} da ${su100(v[i])} a ${su100(v.at(-1))} su 100`).join(', ')+'.':'sostanzialmente invariate.'),
    ...(S.length?[el('p','Una variazione di pochi punti può dipendere semplicemente dalle differenze tra gli istituti che hanno pubblicato nuovi sondaggi.','m')]:[]))}
// un riquadro per ogni mese con una data; che cosa succede compare sotto i giorni solo toccando una data. I mesi gia' passati spariscono
function calendario(J){
  const c=J.calendario,o=$('cal'),T=[...c.tappe,{data:c.primo,voto:1,quando:gm(c.primo,mese),titolo:'Il primo turno',testo:'I seggi chiudono tra le 19 e le 20. Le prime stime dei risultati sono attese alle 20.'},{data:c.secondo,voto:1,quando:gm(c.secondo,mese),titolo:'Il ballottaggio',testo:'Si sfidano i due candidati più votati al primo turno.'}].sort((a,b)=>a.data.localeCompare(b.data));
  $('s8').hidden=false;$('caln').textContent=c.ufficiale?'Le date delle elezioni sono ufficiali.':c.nota+' ';if(!c.ufficiale&&c.nota_fonte){const a=el('a','Fonte');a.href=c.nota_fonte;$('caln').append(a)}
  const oggi=new Date().toISOString().slice(0,10),pros=T.find(t=>t.data>=oggi),tutti=[...new Set(T.map(t=>t.data.slice(0,7)))],vivi=tutti.filter(m=>m>=oggi.slice(0,7)),M=vivi.length?vivi:tutti;
  const nomeMese=(a,m)=>new Date(Date.UTC(a,m-1,1)).toLocaleDateString('it-IT',{month:'long',timeZone:'UTC'}),tipo=t=>(t.voto?'voto':t.circa?'circa':'')+(t.data<oggi?' fatta':''),vuoti=[];
  o.replaceChildren(...M.map((k,i)=>{
    const [a,m]=k.split('-').map(Number),s=el('section',null,'card mese'),g=el('div',null,'giorni'),l=el('div',null,'date'),E=T.filter(t=>t.data.startsWith(k)),nm=nomeMese(a,m);
    const muto=e=>{e.setAttribute('aria-hidden','true');return e};l.id='cal-'+k;l.hidden=true;l.setAttribute('aria-live','polite');
    g.append(...'LMMGVSD'.split('').map(x=>muto(el('i',x))));
    const primo=(new Date(Date.UTC(a,m-1,1)).getUTCDay()+6)%7,quanti=new Date(Date.UTC(a,m,0)).getUTCDate();
    const scheda=t=>{const d=el('div'),n=Math.round((new Date(t.data)-new Date(oggi))/864e5),q=el('small',t.quando),p=el('p',t.testo+' ');
      if(!t.circa||n<0)q.append(' · ',el('em',n<0?'trascorso':n==0?'oggi':n==1?'domani':`tra ${n} giorni`,t==pros?'pros':''));
      if(t.fonte){const x=el('a','Fonte');x.href=t.fonte;x.setAttribute('aria-label','Fonte: '+t.titolo);p.append(x)}
      d.append(q,el('strong',t.titolo),p);return d};
    for(let d=1;d<=quanti;d++){const id=`${k}-${String(d).padStart(2,'0')}`,Q=E.filter(t=>t.data==id),b=el(Q.length?'button':'b',String(d),(Q.length?'ev '+tipo(Q[0]):'')+(id==oggi?' oggi':''));if(d==1)b.style.gridColumn=primo+1;g.append(b);
      if(!Q.length){muto(b);continue}
      b.type='button';b.setAttribute('aria-label',`${Q[0].quando}: ${Q.map(t=>t.titolo).join('; ')}`);b.setAttribute('aria-controls',l.id);b.setAttribute('aria-expanded','false');
      b.onclick=()=>{const apri=b.getAttribute('aria-expanded')=='false';g.querySelectorAll('button').forEach(x=>x.setAttribute('aria-expanded',String(apri&&x==b)));l.hidden=!apri;l.replaceChildren(...(apri?Q.map(scheda):[]))}}
    s.append(el('h3',`${nm[0].toUpperCase()+nm.slice(1)} ${a}`),g,l);
    if(M[i+1]){const [a2,m2]=M[i+1].split('-').map(Number);for(let x=a*12+m;x<a2*12+m2-1;x++)vuoti.push(nomeMese(Math.floor(x/12),x%12+1))}
    return s}));
  const vivo=T.filter(t=>M.includes(t.data.slice(0,7))),voce=(c,t)=>{const s=el('span');s.append(el('i',null,'ev '+c),t);return s};
  $('call').replaceChildren(...[['','scadenza',t=>!t.voto&&!t.circa],['voto','giorno del voto',t=>t.voto],['circa','data approssimativa',t=>t.circa]].filter(([,,f])=>vivo.some(f)).map(([c,t])=>voce(c,t)),...(vuoti.length?[el('span',`${/^a/.test(vuoti[0])?'Ad':'A'} ${vuoti.join(' e ')} nessuna scadenza.`)]:[]))}
// «senza correzione»: gli stessi dati della pagina, ma dalla simulazione senza la spinta a Melenchon. Cambia tutto cio' che esce dal modello; media e sondaggi restano
const passaDi=(v,c)=>v?.find(x=>x.id==c)?.passa||0;
const conta=(J,k)=>{const Z=J.fase&&J.fase<3&&J.senza?.previsioni?.[k];return!!Z&&passaDi(J.previsioni[k],'melenchon')-passaDi(Z,'melenchon')>=5};   // se la correzione non sposta quasi nulla l'interruttore non serve
const vista=(J,k)=>V.senza&&conta(J,k)?{...J,previsioni:J.senza.previsioni,storia:J.senza.storia,prova:{...J.prova,griglia:J.senza.griglia}}:J;
const NOTAZ=' Simulazione senza la correzione per Mélenchon: non è la previsione del modello.';
// J: i dati da mostrare; U: quelli della previsione ufficiale (gli stessi, se il lettore non ha tolto la correzione)
function probabilita(J,D,k,nomeSc,U,cambia){
  const n=J.nomi,s=J!=U,P=[...(J.previsioni[k]||[])].sort((a,b)=>b.passa-a.passa),v=P.filter(x=>x.passa>=1).map(x=>[x.id,n[x.id],x.passa]);
  $('p1').hidden=$('sim').hidden=false;if(s)nomeSc+='.'+NOTAZ.slice(0,-1);
  const pesa=conta(U,k),Z=U.senza?.previsioni?.[k],uf=c=>passaDi(U.previsioni[k],c);$('corw').hidden=$('corn').hidden=$('corr').hidden=!pesa;if($('mel'))$('mel').hidden=!pesa;
  const dubbio='Le elezioni passate sono troppo poche per stabilire con sicurezza quale delle due stime sia più attendibile. ';
  {
    const w=v,q=P.filter(x=>x.passa<1);
    volti($('passa'),w);$('passa').querySelectorAll('.chi .n').forEach((e,i)=>{const a=el('a',e.textContent);a.href='candidati.html#'+w[i][0];a.style.color='inherit';e.replaceChildren(a)});
    if(s)$('passa').querySelectorAll('.t').forEach((e,i)=>{const u=el('u');u.style.left=uf(w[i][0])+'%';e.append(u)});
    if(q.length)$('passa').append(el('p',`Probabilità inferiori all’1%: ${q.map(x=>n[x.id]).join(', ')}.`,'m'));
    const et=J.eletto?.[k]||0;$('elt').textContent=et>=.5?`In ${quanti(su100(et),'simulazione','simulazioni')} su 100 un candidato ottiene più del 50% dei voti ed è eletto subito: conta tra chi supera il primo turno, ma il ballottaggio non si tiene.`:'';
    const lato='/'+k.split('/')[1],G=Object.entries(J.previsioni).filter(([q])=>q.endsWith(lato)).map(([,v])=>v),tra=P.slice(0,3).map(x=>[x.id,G.map(v=>v.find(y=>y.id==x.id)?.passa).filter(y=>y!=null)]).filter(([,v])=>v.length>1).map(([c,v])=>[c,Math.min(...v),Math.max(...v)]).filter(([,a,b])=>b>=20&&b-a>=5);
    $('tra').hidden=!tra.length;if(tra.length)$('tra').textContent=`Molto dipende da chi si candiderà al centro e a destra: a seconda dello scenario, ${tra.map(([c,a,b],i)=>`${n[c]} ${i?'':'va '}da ${su100(a)} a ${su100(b)}`).join(', ').replace(/, ([^,]*)$/,' e $1')} su 100.`;
    if(pesa){gruppo($('corg'),[[false,'Con correzione'],[true,'Senza correzione']],s,cambia);
      $('corr').textContent=s?`Ecco come cambierebbero le probabilità senza la correzione: ${P.filter(x=>Math.abs(x.passa-uf(x.id))>=5).map(x=>`${n[x.id]} ${su100(x.passa)} invece di ${su100(uf(x.id))}`).join(', ')}. La tacca indica la previsione ufficiale del modello, che continua a includere la correzione. ${dubbio}`:`Senza la correzione, Mélenchon si qualificherebbe per il ballottaggio in ${quanti(su100(passaDi(Z,'melenchon')),'simulazione','simulazioni')} su 100, anziché in ${su100(uf('melenchon'))}. ${dubbio}`;const a=el('a','Perché c’è la correzione');a.href='#s6';$('corr').append(a)}
    salva('im1',s?'probabilita-senza-correzione':'probabilita',s?'Il ballottaggio senza la correzione per Mélenchon':'Chi arriverà al ballottaggio in Francia?',`Probabilità di accedere al secondo turno. ${nomeSc}. Aggiornato ${pre('al',lungo(J.data))}.`,async()=>[['',await svgBarre(w)]])}
  const I=P.filter(x=>x.margine&&x.passa>=1);$('isto').replaceChildren(...I.map(x=>isMargine(n[x.id],x.id,x.passa,x.margine)));
  $('isto').classList.toggle('q4',I.length==4);$('istn').replaceChildren();tabella($('istn'),['Candidato','Eliminato per oltre 10 punti','Eliminato per meno di 10 punti','Qualificato con meno di 10 punti di vantaggio','Qualificato con oltre 10 punti di vantaggio'],I.map(x=>[n[x.id],...[[0,12],[12,16],[16,20],[20,32]].map(([a,z])=>pct(x.margine.slice(a,z).reduce((p,q)=>p+q,0)))]));
  salva('im3','simulazioni'+(s?'-senza-correzione':''),'Quanto è combattuta la corsa al ballottaggio',`Distacco di ciascun candidato dalla soglia necessaria per accedere al ballottaggio, in punti percentuali. ${nomeSc}. Aggiornato ${pre('al',lungo(J.data))}.`,()=>[...$('isto').querySelectorAll('svg')].map((q,i)=>[`${n[I[i].id]}: ${su100(I[i].passa)} su 100`,q]));
  const H=J.storia?.[k];$('sto').closest('.card').hidden=!H;$('p1').querySelector('.due').classList.toggle('sola',!H);
  if(H){const lim=indietro(J.calendario.primo,120);$('stn').textContent=`${pre('Dal',gm(H.date[0],mese))} a oggi.`+(J.ricostruita?` Per il periodo precedente ${pre('al',gm(J.ricostruita,mese))}, le probabilità sono state ricostruite utilizzando soltanto i sondaggi conclusi entro ciascuna data.`:'')+(H.date[0]<lim?` Prima ${pre('del',gm(lim,mese))} mancavano più di 120 giorni al voto, la distanza massima verificata sul passato: quei valori sono meno sicuri.`:'');linee($('sto'),H.date,H.serie,n,{max:100,dec:0});
    salva('im2','andamento-probabilita'+(s?'-senza-correzione':''),'Come sono cambiate le probabilità',`Probabilità di arrivare al ballottaggio, in percentuale. ${nomeSc}. Aggiornato ${pre('al',lungo(J.data))}.`,()=>[['',fuori(b=>linee(b,H.date,H.serie,n,{max:100,dec:0}),820)]])}
  novita(J,D,H);
  $('fissa').querySelector('.nome').textContent=s?'Senza correzione (non è la previsione): chi arriva al ballottaggio':'Probabilità di arrivare al ballottaggio';
  $('fissa').querySelector('.q').replaceChildren(...v.slice(0,3).map(([id,m,x])=>{const q=el('span',m+' ');q.style.setProperty('--c',colore(id));q.append(el('b',pct(x)));return q}));
  return P}
function media(J,D,s,nomeSc,rifai){
  const n=J.nomi,A=J.andamento[s];$('s1').hidden=!A;if(!A)return;
  const da=V.periodo?indietro(J.data,V.periodo):'',i0=Math.max(0,A.date.findIndex(d=>d>=da)),se=Object.fromEntries(Object.entries(A.serie).map(([c,v])=>[c,v.slice(i0)]));
  if(V.scelti&&!Object.keys(se).some(c=>V.scelti.has(c)))V.scelti=null;
  const opz={punti:D?(D.G[s]||[]).flatMap(x=>Object.entries(x.p).map(([c,v])=>({c,v,d:x.terrain_fin}))):[],scelti:V.scelti,cambia:(c,si)=>{V.scelti??=new Set(Object.keys(A.serie));si?V.scelti.add(c):V.scelti.delete(c);rifai()}};linee($('med'),A.date.slice(i0),se,n,opz);
  // sul telefono i tre pulsanti stanno su una riga, con le scritte brevi; se la larghezza passa la soglia si ridisegna
  if(!V.stretto){V.stretto=matchMedia('(max-width:560px)');V.stretto.addEventListener('change',()=>rifai())}
  gruppo($('per'),V.stretto.matches?[[0,'Tutto'],[60,'Due mesi'],[30,'Un mese']]:[[0,'Intero periodo'],[60,'Ultimi due mesi'],[30,'Ultimo mese']],V.periodo,v=>{V.periodo=v;rifai()});
  salva('im4','media-sondaggi','La media dei sondaggi',`Intenzioni di voto al primo turno con ${n[J.rn]} per il Rassemblement National. ${nomeSc}. Aggiornato ${pre('al',lungo(J.data))}.`,()=>[['',fuori(b=>linee(b,A.date.slice(i0),se,n,opz),820)]]);
  const x=+new Date(indietro(J.data,V.confronto)),j=A.date.reduce((b,d,i)=>Math.abs(new Date(d)-x)<Math.abs(new Date(A.date[b])-x)?i:b,0);
  gruppo($('vper'),[[7,'Una settimana fa'],[30,'Un mese fa'],[60,'Due mesi fa']],V.confronto,v=>{V.confronto=v;rifai()});
  $('vn').textContent=`Punti percentuali guadagnati o persi nella media dei sondaggi ${pre('dal',gm(A.date[j],mese))} a oggi.`;$('var').replaceChildren();
  tabella($('var'),['Candidato','Allora','Oggi','Differenza'],Object.entries(A.serie).filter(([,v])=>v[j]!=null&&v.at(-1)!=null).map(([c,v])=>[c,v[j],v.at(-1),v.at(-1)-v[j]]).sort((a,b)=>b[3]-a[3]).map(([c,a,o,d])=>[n[c],num(a),num(o),punti(d)]))}
function istituti(J,s,nomeSc){
  const T=J.istituti?.[s],n=J.nomi;$('ist').hidden=!T||J.fase==3;if($('ist').hidden)return;
  const c=Object.keys(T),v=$('ic').value;scelta($('ic'),c.map(c=>[c,n[c]]),c.includes(v)?v:c.includes('lisnard')?'lisnard':c[0]);
  const f=()=>{const ap=!!$('isi').querySelector('details')?.open,R=T[$('ic').value],m=Math.max(2,Math.ceil(Math.max(...R.map(r=>Math.abs(r[2])+1.645*r[3]))));
    const graf=b=>forchette(b,R.map(([i,q,x,e])=>({nome:i,min90:x-1.645*e,max90:x+1.645*e,mediana:x,spento:Math.abs(x)<=1.645*e,fumetto:[i,`${piu(x)} ${num(Math.abs(x))=='1,0'?'punto':'punti'}`,`intervallo al 90%: da ${piu(x-1.645*e)} a ${piu(x+1.645*e)}`,`${q} sondaggi`]})),{min:-m,max:m,riga:0,passo:m>4?2:1,segno:true});graf($('isi'));
    const t=el('details');t.append(el('summary','Mostra i dati in tabella'));tabella(t,['Istituto','Sondaggi','Scostamento dalla media','Intervallo al 90%'],R.map(([i,q,x,e])=>[i,q,piu(x),`da ${piu(x-1.645*e)} a ${piu(x+1.645*e)}`]));$('isi').append(t);t.open=ap;
    salva('im5','istituti',`${n[$('ic').value]}: gli istituti a confronto`,`Scostamento dalla media degli istituti, in punti percentuali, con intervallo di incertezza al 90%. ${nomeSc}.`,()=>[['',fuori(graf)]])};
  $('ic').onchange=f;f()}
function ballottaggio(J){
  const n=J.nomi,k=Object.keys(J.ballottaggio)[0],b=J.ballottaggio[k][0],Q=Object.fromEntries(J.previsioni[k].map(x=>[x.id,x])),q=el('div',null,'ist uno'),cb=COL[b.b]&&COL[b.b]!=COL[b.a]?COL[b.b]:'--no';
  $('tit').textContent='Chi sarà il prossimo presidente francese?';document.title='Chi sarà il prossimo presidente francese? Sondaggi e probabilità';condividi(`Chi sarà il prossimo presidente francese, ${n[b.a]} o ${n[b.b]}? Sondaggi e probabilità`);$('intro').textContent=`${n[b.a]} e ${n[b.b]} sono i due candidati più votati al primo turno ${pre('del',lungo(J.calendario.primo))}. Si sfideranno al ballottaggio ${pre('il',gm(J.calendario.secondo,mese))}. Il modello elabora la previsione a partire dai risultati del primo turno e dai sondaggi sulla sfida, verificati uno per uno.`;$('p3').hidden=false;
  $('come').replaceChildren(el('p','Il modello parte dai risultati del primo turno e dalla media dei sondaggi sul ballottaggio, attribuendo maggiore importanza a quelli recenti. Simula quindi il risultato del secondo turno un milione di volte, tenendo conto degli errori commessi dai sondaggi francesi nelle elezioni presidenziali dal 2002 al 2022.'),...(correzioneRN(J)?[el('p',`Il modello tiene conto anche di un errore osservato più volte in passato. Nei ballottaggi del 2002, 2017 e 2022, i sondaggi tendevano a sovrastimare, in media di 3 o 4 punti percentuali, il consenso del candidato del Rassemblement National, denominato Front national fino al 2018. Il modello applica quindi una correzione di ${num(J.correzione_rn)} punti percentuali a sfavore del candidato del partito. Questa correzione si basa, tuttavia, su tre sole elezioni.`)]:[]));
  q.append(isSfida(n[b.a],n[b.b],COL[b.a]||'--bar',cb,Q[b.a].vince,b.quota,Math.min(680,larga($('ball')))));
  $('ball').replaceChildren(el('p','Il grafico mostra i possibili risultati del ballottaggio simulati sulla base del primo turno e dei sondaggi più recenti. Ogni barra raggruppa le simulazioni in base alla percentuale di voti ottenuta dal vincitore.','m'),q,el('p',`In nove simulazioni su dieci, ${n[b.a]} ottiene tra il ${num(b.min90,0)}% e il ${num(b.max90,0)}% dei voti, mentre ${n[b.b]} ottiene tra il ${num(100-b.max90,0)}% e il ${num(100-b.min90,0)}%.`))}
// l'apertura: cento punti per candidato attorno alla soglia per il ballottaggio. I punti sono i centesimi della distribuzione del modello (quella di «Dentro le simulazioni»),
// divisi in modo che a destra della linea ce ne siano tanti quante sono le simulazioni su cento in cui il candidato si qualifica
function centesimi(passa,h){
  const c=h.length/2,passo=2.5,destra=Math.round(passa),parte=(a,z,n)=>{const v=h.slice(a,z),tot=v.reduce((x,y)=>x+y,0),out=[];let i=0,s=0;
    for(let k=0;k<n;k++){const q=(k+.5)/n*tot;while(i<v.length-1&&s+v[i]<q)s+=v[i++];out.push((a+i-c+(v[i]?Math.min(1,(q-s)/v[i]):.5))*passo)}return out};
  return[...parte(0,c,100-destra),...parte(c,2*c,destra)]}
// i punti si dispongono attorno alla riga senza toccarsi: prima quelli al centro del gruppo, poi gli altri verso l'esterno
function sciame(X,D){
  const o=X.map((x,i)=>i),me=X[50],P=[];o.sort((a,b)=>Math.abs(X[a]-me)-Math.abs(X[b]-me));const Y=[];
  o.forEach((i,k)=>{const V=P.filter(p=>Math.abs(p.x-X[i])<D),q=[0];V.forEach(p=>{const d=Math.sqrt(D*D-(p.x-X[i])**2);q.push(p.y+d,p.y-d)});
    const y=q.filter(y=>V.every(p=>(p.x-X[i])**2+(p.y-y)**2>=D*D-.01)).sort((a,b)=>Math.abs(a)-Math.abs(b)||(k%2?a-b:b-a))[0];Y[i]=y;P.push({x:X[i],y})});return Y}
function campo(W,R,n,F={},pre='cp'){
  const st=W<640,r=st?Math.max(2.7,W/118):5,D=2*r+(st?.9:1.4),alto=st?30:0,sx=st?r+1:196,dx=st?W-r-1:W-104,T=36,Q=R.map(x=>centesimi(x.passa,x.margine)),tutti=Q.flat();
  const lo=Math.min(-15,Math.min(...tutti)-1),hi=Math.max(15,Math.max(...tutti)+1),vuoto=r+(st?2:3.5),z=(dx-sx-2*vuoto)/(hi-lo),s0=sx+vuoto-lo*z,x=v=>s0+v*z+Math.sign(v)*vuoto;   // attorno alla linea c'e' un piccolo vuoto: nessun punto la tocca e nessuno si ammassa
  const G=Q.map(q=>{const X=q.map(x),Y=sciame(X,D);return{X,Y,h:Math.max(...Y.map(Math.abs))+r}});
  let y=T;const righe=G.map(g=>{const h=Math.max(st?34:64,2*g.h+(st?10:18)),o={y,c:y+alto+h/2,h:h+alto};y+=o.h;return o}),fine=y,H=fine+34;
  const s=sv('svg',{viewBox:`0 0 ${W} ${H.toFixed(1)}`,class:'campo'+(st?' st':''),role:'img','aria-label':`Simulazioni su cento in cui ogni candidato arriva al ballottaggio: ${R.map(p=>`${n[p.id]} ${su100(p.passa)}`).join(', ')}.`}),f=v=>v.toFixed(1);
  const de=sv('defs',{}),gr=sv('linearGradient',{id:pre+'z'});[[0,.13],[1,0]].forEach(([o,a])=>gr.append(sv('stop',{offset:o,'stop-color':'#a9c1ff','stop-opacity':a})));de.append(gr);s.append(de,sv('rect',{x:f(s0),y:0,width:f(dx-s0+(st?r+1:0)),height:f(fine),fill:`url(#${pre}z)`}));
  s.append(sv('text',{x:f(s0-12),y:19,'text-anchor':'end',class:'cz'},'Resta fuori'),sv('text',{x:f(s0+12),y:19,class:'cz n'},'Supera il primo turno'));
  R.forEach((p,i)=>{const o=righe[i],g=G[i],c=colore(p.id),b=sv('g',{class:'cr','data-id':p.id}),fr=st?13:22,fx=st?fr+3:fr+4,fy=st?o.y+17:o.c;
    b.append(sv('rect',{x:0,y:f(o.y),width:W,height:f(o.h),fill:'transparent'}),sv('line',{x1:f(sx),x2:f(dx),y1:f(o.c),y2:f(o.c),stroke:'var(--line)'}));
    g.X.forEach((X,k)=>b.append(sv('circle',{class:'pt',cx:f(X),cy:f(o.c+g.Y[k]),r:f(r),fill:k<100-Math.round(p.passa)?'var(--fuo)':c})));
    const k=sv('clipPath',{id:pre+i});k.append(sv('circle',{cx:fx,cy:f(fy),r:fr}));b.append(k,sv('circle',{cx:fx,cy:f(fy),r:fr+2.5,fill:c}),sv('circle',{cx:fx,cy:f(fy),r:fr,fill:'var(--trk)'}));
    const im=F[p.id]===undefined?PARTITI[p.id]&&IMG+p.id+'.webp':F[p.id];if(im)b.append(sv('image',{href:im,x:fx-fr,y:f(fy-fr),width:2*fr,height:2*fr,'clip-path':`url(#${pre}${i})`,preserveAspectRatio:'xMidYMid slice'}));
    b.append(sv('text',{x:st?fx+fr+9:fx+fr+13,y:f(fy+(st?5:6)),class:'cn'},n[p.id]),sv('text',{x:W,y:f(st?fy+8:o.c+14),'text-anchor':'end',class:'cp'},su100(p.passa)));s.append(b)});
  s.append(sv('line',{class:'soglia',x1:f(s0),x2:f(s0),y1:0,y2:f(fine+6),stroke:'var(--fg)','stroke-width':2}));
  const passo=st||hi-lo>90?20:10;for(let v=Math.ceil(lo/passo)*passo;v<=hi;v+=passo)if(x(v)>sx+12&&x(v)<dx-12)s.append(sv('text',{x:f(x(v)),y:f(fine+25),'text-anchor':'middle',class:v?'':'n'},v?`${v>0?'+':'−'}${Math.abs(v)}${v>0&&v+passo>hi||v>0&&x(v+passo)>=dx-12?' punti':''}`:'soglia'));
  return s}
// alla prima apertura i punti partono da sinistra e prendono colore quando passano la linea; quando cambia lo scenario vanno dal posto vecchio a quello nuovo.
// Si muovono su un canvas sopra la figura: cinquecento cerchi SVG animati uno per uno vanno a scatti. Senza animazione la figura e' gia' completa
function muovi(da,a){
  if(matchMedia('(prefers-reduced-motion:reduce)').matches||document.hidden){a.classList.remove('corre');return}const z=a.getBoundingClientRect();if(z.bottom<0||z.top>innerHeight){a.classList.remove('corre');return}
  const leggi=s=>Object.fromEntries([...s.querySelectorAll('.cr')].map(g=>[g.dataset.id,[...g.querySelectorAll('.pt')].map(c=>({x:+c.getAttribute('cx'),y:+c.getAttribute('cy'),f:getComputedStyle(c).fill}))]));
  const V=da?da._punti:null,N=leggi(a),vb=a.viewBox.baseVal,s0=+a.querySelector('.soglia').getAttribute('x1'),x0=+a.querySelector('.cr line').getAttribute('x1'),r=+a.querySelector('.pt').getAttribute('r'),fuo=getComputedStyle(a).getPropertyValue('--fuo').trim();
  const Q=Object.entries(N).flatMap(([id,L],i)=>L.map((p,k)=>{const o=V?.[id]?.[k];return{p,da:V?(o||p):{x:x0,y:p.y,f:fuo},rit:V?0:i*70+(99-k)*4,nuovo:V&&!o}})),dur=V?650:1000,fine=dur+Math.max(...Q.map(q=>q.rit));
  const c=el('canvas'),d=Math.min(2,devicePixelRatio||1),k=z.width/vb.width,x=c.getContext('2d');c.width=z.width*d;c.height=z.height*d;c.style.cssText=`position:absolute;left:0;top:0;width:${z.width}px;height:${z.height}px;pointer-events:none`;c.setAttribute('aria-hidden','true');
  a.parentNode.append(c);a.classList.add('corre');const ferma=()=>{c.remove();a.classList.remove('corre')},sicuro=setTimeout(ferma,fine+1500);let t0;
  const passo=t=>{if(!c.isConnected)return;t0??=t;const e=t-t0;if(e>=fine){clearTimeout(sicuro);ferma();return}
    x.setTransform(d*k,0,0,d*k,0,0);x.clearRect(0,0,vb.width,vb.height);
    for(const q of Q){const u=Math.max(0,Math.min(1,(e-q.rit)/dur));if(!u&&!V)continue;const w=1-(1-u)**3,X=q.da.x+(q.p.x-q.da.x)*w,Y=q.da.y+(q.p.y-q.da.y)*w;x.globalAlpha=q.nuovo?u:V?1:Math.min(1,u*8);x.fillStyle=V?(X<s0?fuo:q.p.x>s0?q.p.f:q.da.f):X<s0?fuo:q.p.f;x.beginPath();x.arc(X,Y,r,0,7);x.fill()}
    requestAnimationFrame(passo)};requestAnimationFrame(passo)}
// la prima volta si parte quando il grafico entra nello schermo: sul telefono sta sotto l'apertura, e partendo subito l'animazione finirebbe prima che qualcuno ci arrivi
function entra(a){
  if(matchMedia('(prefers-reduced-motion:reduce)').matches||!window.IntersectionObserver)return;a.classList.add('corre');a._attesa=true;
  const o=new IntersectionObserver(([e])=>{if(!a.isConnected){o.disconnect();return}if(e.intersectionRatio<.29)return;o.disconnect();a._attesa=false;muovi(null,a)},{threshold:.3});o.observe(a)}
function principali(J,D,P,s,nomeSc,senza){
  const n=J.nomi,A=J.andamento[s],R=P.filter(x=>x.margine&&x.passa>=1);$('kpi').hidden=P.length<3||!R.length;if($('kpi').hidden)return;
  const altro=s!=J.riferimento||nomeSc.endsWith('Bardella')!=(J.rn=='bardella');$('csc').hidden=!altro;if(altro)$('csc').textContent=`Scenario: ${nomeSc}.`;   // un link condiviso puo' aprire uno scenario diverso da quello di riferimento
  $('cat').textContent=`${n[P[0].id]} ${J.eletto?.[s+'/'+(nomeSc.endsWith('Bardella')?'bardella':'le-pen')]>=2?'supera il primo turno':'arriva al ballottaggio'} in ${quanti(su100(P[0].passa),'simulazione','simulazioni')} su 100. Per l’altro posto sono in corsa ${n[P[1].id]} (${su100(P[1].passa)}) e ${n[P[2].id]} (${su100(P[2].passa)}).`;
  const box=$('campo'),prima=box.querySelector('svg'),stessa=prima?.viewBox.baseVal.width,W=Math.round(box.clientWidth),g=el('div',null,'g'),q=campo(W,R,n);g.append(q);
  q.querySelectorAll('.cr').forEach((e,i)=>{const x=R[i],v=x.margine,vic=v.slice(14,18).reduce((a,b)=>a+b,0);tocca(e,o=>{q.classList.toggle('scelta',o.pointerType!='touch');q.querySelectorAll('.cr').forEach(u=>u.classList.toggle('si',u==e));fumetto(g,o,[n[x.id],`Al ballottaggio: ${su100(x.passa)} su 100`,`Distacco sotto i 5 punti: ${quanti(su100(vic),'simulazione','simulazioni')} su 100`],null)},()=>{q.classList.remove('scelta');via(g)})});
  if(prima)prima._punti=Object.fromEntries([...prima.querySelectorAll('.cr')].map(e=>[e.dataset.id,[...e.querySelectorAll('.pt')].map(c=>({x:+c.getAttribute('cx'),y:+c.getAttribute('cy'),f:getComputedStyle(c).fill}))]));   // i colori si leggono finche' la figura vecchia e' nella pagina
  box.replaceChildren(g);if(!prima||prima._attesa)entra(q);else if(stessa==W)muovi(prima,q);
  salva('im9','corsa-al-ballottaggio'+(senza?'-senza-correzione':''),'Chi arriverà al ballottaggio in Francia?',`Ogni punto vale una simulazione su cento: a destra della linea il candidato supera il primo turno. ${nomeSc}.${senza?NOTAZ:''} Aggiornato ${pre('al',lungo(J.data))}.`,async()=>{const F=Object.fromEntries(await Promise.all(R.map(async x=>[x.id,await foto(x.id)])));return[['',fuori(b=>b.append(campo(1060,R,n,F,'ce')),1060)]]});
  const fa=indietro(J.data,30),re=D?D.V.filter(r=>r.terrain_fin>=fa):[],j=A?Math.max(0,A.date.findIndex(d=>d>=fa)):0,m=A&&Object.entries(A.serie).filter(([,v])=>v[j]!=null&&v.at(-1)!=null).map(([c,v])=>[c,v.at(-1)-v[j]]).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]))[0],c=(t,b,m)=>{const d=el('div');d.append(el('span',t),el('b',b),el('span',m));return d};
  $('fatti').replaceChildren(c(P[0].id=='le-pen'?'La favorita per il ballottaggio':'Il favorito per il ballottaggio',n[P[0].id],`si qualifica in ${quanti(su100(P[0].passa),'simulazione','simulazioni')} su 100`),c('In corsa per il secondo posto',`${n[P[1].id]} e ${n[P[2].id]}`,`si qualificano rispettivamente in ${su100(P[1].passa)} e ${su100(P[2].passa)} simulazioni su 100`),
    ...(m?[c('La variazione più ampia',n[m[0]],Math.abs(m[1])<.05?'media stabile nell’ultimo mese':`${piu(m[1])} ${num(Math.abs(m[1]))=='1,0'?'punto':'punti'} nella media dei sondaggi nell’ultimo mese`)]:[]),...(re.length?[c('Sondaggi negli ultimi 30 giorni',new Set(re.map(r=>r.sondage_id)).size,`di ${quanti(new Set(re.map(r=>r.institut)).size,'istituto','istituti')}`)]:[]))}

// ---------- avvio ----------
// file vecchi e nuovi mescolati nella memoria del browser (subito dopo un caricamento): si riscaricano e la pagina riparte, una volta sola
const riparti=async e=>{if(!['TypeError','ReferenceError'].includes(e.name))return false;try{if(Date.now()-(sessionStorage.riparto||0)<6e5)return false;sessionStorage.riparto=Date.now()}catch{return false}
  await Promise.allSettled([location.pathname,...[...document.querySelectorAll('script[src],link[rel=stylesheet]')].map(x=>x.src||x.href).filter(u=>u.startsWith(location.origin))].map(u=>fetch(u,{cache:'reload'})));location.reload();return true};
const prendi=(f,c)=>fetch(f,{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error(f);return r[c]()}).catch(e=>{throw Error(f+': '+e.message)});
$('s').textContent='Carico i sondaggi…';
const pub=prendi('dati/pubblico.json','json'),sondaggi=Promise.all([prendi('dati/sondaggi.csv','text'),pub.catch(()=>({}))]).then(([t,J])=>leggiSondaggi(t,J));
condividi('Presidenziali francesi 2027: chi ha più probabilità di arrivare al ballottaggio?');$('s6').hidden=false;
const chiuso=d=>Date.now()>=+new Date(d+'T18:00Z');                              // le 20 in Francia: da allora la previsione di ieri non vale piu', anche se il file non e' ancora aggiornato
sondaggi.then(elenco).catch(e=>{console.error(e);$('s').textContent='Impossibile caricare i sondaggi. Riprova tra poco.';apri('s4')});
Promise.all([pub,sondaggi.catch(()=>null)]).then(([J,D])=>{
  const c27=J.calendario,finite=J.data>c27.secondo||J.fase==3&&chiuso(c27.secondo);if(finite||J.fase<3&&chiuso(c27.primo))J.fase=0;
  const F=J.fase,voce=(t,b)=>{const s=el('span',/’$/.test(t)?t:t+' ');s.append(el('b',b));return s},ult=D&&D.V.reduce((a,x)=>!a||x.terrain_fin>a.terrain_fin?x:a,null);
  $('agg').replaceChildren((([p,d])=>voce(p,d))(/^(8|11) /.test(lungo(J.data))?['Aggiornato all’',lungo(J.data)]:['Aggiornato al',lungo(J.data)]),...(ult?[(t=>{const s=voce('Ultimo sondaggio:',t);if(F&&(F<3||ult.terrain_fin>c27.primo)){const a=el('a',t);a.href='#ult';s.lastChild.replaceChildren(a)}return s})(`${ult.institut}, ${gm(ult.terrain_fin,mese)}`)]:[]),...(J.giorni>0?[(([a,b])=>{const s=el('span',a+' ');s.append(el('b',b),' al primo turno');return s})(J.giorni==1?['Manca','1 giorno']:['Mancano',J.giorni+' giorni'])]:[]));
  const vecchi=Math.floor((Date.now()-new Date(J.data+'T12:00'))/864e5);if(F&&vecchi>3)$('agg').append(el('span',`Attenzione: i dati non vengono aggiornati da ${vecchi} giorni.`));
  if(F&&D&&J.sondaggi){                                                          // i sondaggi si salvano qualche minuto prima delle probabilita'
    const gia=new Set(J.sondaggi),u={};D.V.forEach(r=>{if(!gia.has(r.sondage_id))u[r.sondage_id]=`${r.institut} (${gm(r.terrain_fin,mese)})`});const q=Object.values(u);
    if(q.length)$('agg').append(el('span',q.length==1?`Nuovo sondaggio: ${q[0]}. Non è ancora incluso nelle previsioni del modello.`:`Nuovi sondaggi: ${q.join(', ')}. Non sono ancora inclusi nelle previsioni del modello.`))}
  if(F==3&&J.copertura2)$('cop').textContent=J.copertura2==100?'Nelle verifiche sulle elezioni precedenti, gli intervalli che racchiudono il 90% delle simulazioni del ballottaggio hanno sempre compreso il risultato effettivo. Il numero di elezioni esaminate è però molto limitato: soltanto quattro.':`Nelle verifiche sulle elezioni precedenti, gli intervalli che racchiudono il 90% delle simulazioni del ballottaggio hanno effettivamente compreso il risultato in media ${J.copertura2} volte su cento. Il numero di elezioni esaminate è però molto limitato: soltanto quattro.`;
  if(F==2&&J.copertura)$('cop').textContent=`Nelle verifiche sulle elezioni precedenti, gli intervalli che racchiudono il 90% delle simulazioni hanno effettivamente compreso il risultato elettorale in media ${J.copertura} volte su cento${J.copertura_peggiore?`, ma soltanto ${J.copertura_peggiore[0]} nel ${J.copertura_peggiore[1]}`:''}.${J.test?.fasce?` Per i candidati che nei sondaggi sono tra l’8% e il 20% lo hanno compreso ${J.test.fasce['8-20']} volte su cento: per loro l’incertezza è maggiore di quella indicata.`:''}`;
  dateVoto(c27);calendario(J);$('chirn').textContent=`${J.nomi[J.rn]} ${J.rn=='le-pen'?'candidata':'candidato'}`;if(J.test?.righe?.length){passato(J);campagne(J)}
  if(!F){                                                                         // si e' votato: nessuna previsione finche' non c'e' il risultato
    $('tit').textContent=!finite?'Primo turno: in attesa dei risultati':'Le presidenziali francesi del 2027';document.title=!finite?'Presidenziali francesi 2027: in attesa dei risultati':'Le presidenziali francesi del 2027';condividi(!finite?'Presidenziali francesi 2027: la media e tutti i sondaggi prima dei risultati del primo turno':'Presidenziali francesi 2027: tutti i sondaggi della campagna elettorale');$('intro').textContent=!finite?'Le previsioni del modello sono temporaneamente sospese. La previsione per il ballottaggio sarà elaborata sulla base dei risultati del primo turno. Nel frattempo restano disponibili la media delle intenzioni di voto e tutti i sondaggi raccolti.':'Le elezioni si sono concluse e il modello ha concluso il suo lavoro. Restano disponibili l’andamento della media delle intenzioni di voto e tutti i sondaggi raccolti durante la campagna elettorale.';
    const s=J.riferimento,via=()=>{media(J,D,s,J.scenari[s],via);if(J.ballottaggi.length){$('s2').hidden=false;duelli(J)}};via();indice();apri('s4');return}
  if(D)ultimo(J,D,F==3?c27.primo:'');
  const voci=Object.entries(J.scenari).filter(([k])=>J.previsioni[k+'/le-pen']||J.previsioni[k+'/bardella']),Q=new URLSearchParams(location.search),c=voci.find(v=>v[0]==Q.get('scenario'))||voci.find(v=>v[0]==J.riferimento)||voci[0];
  scelta($('sc'),voci,c[0]);const RN=['le-pen','bardella'].filter(r=>voci.some(([k])=>J.previsioni[k+'/'+r]));scelta($('rn'),RN.map(r=>[r,r=='bardella'?'Jordan Bardella':'Marine Le Pen']),RN.includes(Q.get('rn'))?Q.get('rn'):RN[0]);$('rn').parentElement.hidden=RN.length<2;$('scelte').hidden=F==3;
  // la striscia in alto compare sopra il punto in cui si trova il lettore: si corregge lo scorrimento, cosi' l'interruttore resta sotto il dito
  const correzione=(x,da)=>{const r=document.documentElement,y=da.getBoundingClientRect().top;r.style.overflowAnchor='none';V.senza=x;disegna();scrollBy({top:da.getBoundingClientRect().top-y,behavior:'instant'});requestAnimationFrame(()=>r.style.overflowAnchor='')};
  $('avvb').onclick=()=>{correzione(false,$('kpi'));$('tit').focus({preventScroll:true})};
  const disegna=()=>{
    const s=$('sc').value,rn=$('rn').value,k=s+'/'+rn,X=F<3?vista(J,k):J,sc=X!=J,nomeSc=J.scenari[s]+(rn=='bardella'?', con Bardella':', con Le Pen');$('nb').hidden=rn!='bardella'||J.rn_misurato=='bardella';
    const fe=J.fermi?.[s];$('fermo').hidden=!(J.fermi&&s in J.fermi);if(!$('fermo').hidden)$('fermo').textContent=`Attenzione: i sondaggi più recenti non esaminano più questa lista di candidati. I numeri di questo scenario ${fe?`sono fermi ${pre('al',gm(fe,mese))}`:'non sono aggiornati'}.`;
    document.body.classList.toggle('senza',sc);$('avv').hidden=!sc;
    if(F<3){principali(J,D,probabilita(X,D,k,nomeSc,J,x=>correzione(x,$('corg'))),s,nomeSc,sc);media(J,D,s,J.scenari[s],disegna);istituti(J,s,J.scenari[s])}else ballottaggio(J);
    if(F==2){const n=J.nomi,v=X.previsioni[k].filter(x=>x.media>=2).sort((a,b)=>b.mediana-a.mediana);$('p2').hidden=false;forchette($('forc'),v.map(x=>({nome:n[x.id],...x})));$('forct').replaceChildren();
      tabella($('forct'),['Candidato','Media dei sondaggi','Stima centrale','Intervallo al 50%','Intervallo al 90%'],v.map(x=>[n[x.id],num(x.media),num(x.mediana),`${num(x.min50)} – ${num(x.max50)}`,`${num(x.min90)} – ${num(x.max90)}`]))}
    if(J.prova){$('pt').textContent=F==3?'Che cosa accadrebbe se i sondaggi sul ballottaggio si rivelassero imprecisi? Modifica le percentuali di voto e osserva come cambiano le probabilità di vittoria.':'Che cosa accadrebbe se un candidato ottenesse un risultato migliore o peggiore del previsto? Modifica la sua percentuale di voti e osserva come cambiano le probabilità degli altri candidati. I pulsanti riproducono gli scarti tra sondaggi e risultati osservati nelle elezioni precedenti, alla stessa distanza dal voto.';allaProva($('prova'),X.prova,F==3?Object.keys(J.prova.griglia)[0]:k,J.nomi,[['passa','']],sc)}
    if(J.ballottaggi.length){$('s2').hidden=false;$('s2b').hidden=rn!='bardella'||J.ballottaggi.some(b=>b.a=='bardella');duelli(J,D,k);
      salva('im6','ballottaggi','I sondaggi sulle possibili sfide al ballottaggio',`Media del sondaggio più recente di ciascun istituto e risultati dei singoli sondaggi degli ultimi 90 giorni. Intenzioni di voto, non previsioni del modello. Aggiornato ${pre('al',lungo(J.data))}.`,()=>{let Q,g;fuori(b=>{Q=duelli(J,D,k,b);g=[...b.querySelectorAll('svg')]},700);return Q.slice(0,4).map((b,i)=>{const r=Math.round(b.ora.m);return[`${J.nomi[b.a]} ${r} – ${100-r} ${J.nomi[b.b]}`,g[i]]})})}
    assistenti(richiesta(J,k,J.scenari[s],sc));$('s7').hidden=false;indice()};
  $('sc').onchange=$('rn').onchange=()=>{const u=new URL(location);u.searchParams.set('scenario',$('sc').value);u.searchParams.set('rn',$('rn').value);history.replaceState(null,'',u);disegna()};disegna();
  let largo=innerWidth;addEventListener('resize',()=>{if(innerWidth!=largo){largo=innerWidth;disegna()}});          // sul telefono la barra degli indirizzi cambia solo l'altezza
  if(F<3)new IntersectionObserver(([e])=>$('fissa').classList.toggle('su',!e.isIntersecting&&!$('kpi').hidden),{rootMargin:'0px 0px 99999px 0px'}).observe($('kpi'));   // il margine sotto conta anche i salti: in cima la barra si spegne sempre
  if(location.hash){const e=document.getElementById(location.hash.slice(1));if(e?.tagName=='DETAILS')e.open=true;apri(e?.id);e?.scrollIntoView({behavior:'instant'})}
  else if(['back_forward','reload'].includes(performance.getEntriesByType('navigation')[0]?.type)){const y=+sessionStorage.getItem('punto');if(y)scrollTo(0,y)}   // si torna al punto lasciato, a pagina disegnata
  addEventListener('pagehide',()=>sessionStorage.setItem('punto',Math.round(scrollY)))
}).catch(async e=>{console.error(e);if(await riparti(e))return;indice();apri('s4');$('agg').textContent='Le previsioni del modello non sono al momento disponibili. Puoi comunque consultare i sondaggi riportati qui sotto.'});
