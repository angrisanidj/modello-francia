// pagina pubblica: legge dati/pubblico.json (solo cio' che la fase permette) e dati/sondaggi.csv
const SITO='https://angrisanidj.github.io/modello-francia/',FONTE='angrisanidj.github.io/modello-francia · Daniele Angrisani, dati Sondax e Commission des sondages';
const riga=l=>{const o=[];let c='',q=false;for(let i=0;i<l.length;i++){const x=l[i];if(q){if(x=='"'){if(l[i+1]=='"'){c+='"';i++}else q=false}else c+=x}else if(x=='"')q=true;else if(x==','){o.push(c);c=''}else c+=x}o.push(c);return o};
const indietro=(d,g)=>new Date(+new Date(d+'T12:00Z')-g*864e5).toISOString().slice(0,10),mese={day:'numeric',month:'long'},svg=id=>$(id).querySelector('svg');
const gruppo=(box,voci,scelto,f)=>box.replaceChildren(...voci.map(([k,t],i)=>{const b=el('button',t);b.type='button';b.setAttribute('aria-pressed',k==scelto);b.onclick=()=>{f(k);box.children[i].focus()};return b}));
function salva(b,nome,titolo,sotto,blocchi){b=$(b);b.onclick=async()=>{b.disabled=true;try{await salvaImmagine(nome,titolo,sotto,await blocchi(),FONTE)}catch(e){console.error(e);b.textContent='Non riuscito';setTimeout(()=>b.textContent='Salva immagine',2500)}b.disabled=false}}

// ---------- sondaggi ----------
// ogni ipotesi del primo turno sta nello scenario che la descrive, il resto in "altre"
const SCHEDE=[['ampia','Offerta ampia','Lisnard e Philippe candidati, con almeno uno tra Attal e Retailleau.'],['lisnard-philippe','Lisnard e Philippe','Lisnard e Philippe candidati, senza Attal e Retailleau.'],['solo-lisnard','Solo Lisnard','Lisnard candidato, senza Philippe, Attal e Retailleau.'],['solo-philippe','Solo Philippe','Philippe candidato, senza Lisnard, Attal e Retailleau.'],['altre','Altre ipotesi','Le altre combinazioni provate dagli istituti, comprese quelle con Bardella o Hollande.'],['ball','Ballottaggio','I sondaggi sul secondo turno. Scegli una sfida per vederne la serie.']];
const tipo=y=>{const h=c=>c in y,l=h('lisnard'),p=h('philippe'),d=h('attal')||h('retailleau');if(!h('le-pen')||h('hollande')||h('faure'))return'altre';return l&&p?(d?'ampia':'lisnard-philippe'):d||!(l||p)?'altre':l?'solo-lisnard':'solo-philippe'};
const cognome=x=>x.startsWith('Candidato')?'Candidato RN':x.replace(/^\S+ (de )?/,'');
function leggiSondaggi(t){
  const L=t.trim().split(/\r?\n/).map(riga),H=L.shift(),R=L.map(r=>Object.fromEntries(H.map((h,i)=>[h,r[i]]))),V=R.filter(r=>r.stato=='verificato'),I={},N={},G=Object.fromEntries(SCHEDE.map(s=>[s[0],[]]));
  V.forEach(r=>{N[r.candidat_id]??=cognome(r.candidat);(I[r.sondage_id+'|'+r.tour+'|'+r.configuration]??={...r,p:{}}).p[r.candidat_id]=+r.score});
  Object.values(I).sort((a,b)=>b.terrain_fin.localeCompare(a.terrain_fin)||a.institut.localeCompare(b.institut)||a.configuration-b.configuration).forEach(x=>{
    if(x.tour=='2'){const rn=['le-pen','bardella','rn-generico'],k=Object.keys(x.p);x.a=k.find(c=>rn.includes(c))||k.sort()[0];x.b=k.find(c=>c!=x.a);if(x.b)G.ball.push(x)}else G[tipo(x.p)].push(x)});
  return{G,N,V,raccolti:new Set(R.map(r=>r.sondage_id)).size}}
function elenco({G,N,V,raccolti}){
  $('s').textContent=`${new Set(V.map(r=>r.sondage_id)).size} sondaggi verificati su ${raccolti} raccolti.`;
  const q=v=>v==null?'–':v.toLocaleString('it-IT'),chi=x=>[x.institut,gm(x.terrain_debut)+' – '+gm(x.terrain_fin)],base=x=>((x.base_fonte=='documento'?'':'≈ ')+Number(x.base_reale).toLocaleString('it-IT')),sfida=x=>`${N[x.a]} – ${N[x.b]}`;
  const conta=(X,f)=>{const n={};X.forEach(x=>[f(x)].flat().forEach(k=>n[k]=(n[k]||0)+1));return n},tutte=Object.values(G).flat(),nc=conta(tutte,x=>Object.keys(x.p)),ns=conta(G.ball,sfida);
  scelta($('fi'),[['','Tutti'],...Object.keys(conta(tutte,x=>x.institut)).sort().map(k=>[k,k])],'');
  scelta($('fc'),[['','Tutti'],...Object.keys(nc).sort((a,b)=>N[a].localeCompare(N[b],'it')).map(c=>[c,N[c]])],'');
  scelta($('fp'),[['','Tutto'],['30','Ultimi 30 giorni'],['90','Ultimi 90 giorni'],['180','Ultimi 6 mesi']],'');
  scelta($('sf'),[['','Tutte'],...Object.keys(ns).sort((a,b)=>ns[b]-ns[a]).map(k=>[k,k])],'');
  const S=SCHEDE.filter(s=>G[s[0]].length),campi=['fi','fc','fp','sf'];let k='ampia',tutti=false;
  const passa=x=>(!$('fi').value||x.institut==$('fi').value)&&(!$('fc').value||$('fc').value in x.p)&&(!$('fp').value||x.terrain_fin>=indietro(new Date().toISOString().slice(0,10),+$('fp').value));
  const mostra=()=>{
    const F=Object.fromEntries(S.map(([id])=>[id,G[id].filter(passa)])),s=S.find(s=>s[0]==k),b=k=='ball',X=b&&$('sf').value?F.ball.filter(x=>sfida(x)==$('sf').value):F[k],Y=tutti?X:X.slice(0,12),c0=$('fc').value,attivi=campi.some(f=>$(f).value&&(f!='sf'||b)),n=new Set(X.map(x=>x.sondage_id)).size;
    $('sd').textContent=s[2];$('sfi').hidden=!b;$('tab').replaceChildren();$('pan').setAttribute('aria-labelledby','sch-'+k);
    S.forEach(([id,te])=>{const e=$('sch-'+id),o=id==k;e.replaceChildren(te+' ',el('small',F[id].length));e.setAttribute('aria-selected',o);e.tabIndex=o?0:-1});
    $('fn').textContent=X.length?`${n} ${n==1?'sondaggio':'sondaggi'}, ${X.length} ${b?(X.length==1?'sfida':'sfide'):'ipotesi'} in questa scheda.`:'Nessun sondaggio con questi filtri in questa scheda. Prova una delle altre: il numero accanto al nome dice quante ipotesi contiene.';$('fz').disabled=!attivi;
    if(!X.length){$('altri').hidden=true;return}
    if(b&&$('sf').value)tabella($('tab'),['Istituto','Rilevazione',N[X[0].a],N[X[0].b],'Base'],Y.map(x=>[...chi(x),q(x.p[x.a]),q(x.p[x.b]),base(x)]),'t2');
    else if(b)tabella($('tab'),['Sfida','Risultato','Istituto','Rilevazione','Base'],Y.map(x=>[sfida(x),`${q(x.p[x.a])} – ${q(x.p[x.b])}`,...chi(x),base(x)]),'t2');
    else{const m={};Y.forEach(x=>Object.entries(x.p).forEach(([c,v])=>m[c]=Math.max(m[c]||0,v)));const md=c=>Y.reduce((a,x)=>a+(x.p[c]||0),0),C=Object.keys(m).filter(c=>m[c]>=5||c==c0).sort((a,b)=>(b==c0)-(a==c0)||md(b)-md(a));
      tabella($('tab'),['Istituto','Rilevazione',...C.map(c=>N[c]),'Base'],Y.map(x=>[...chi(x),...C.map(c=>q(x.p[c])),base(x)]),'t2')}
    $('altri').hidden=X.length<=12;$('altri').textContent=tutti?'Mostra solo gli ultimi 12':`Mostra tutti (${X.length})`};
  const vai=(x,f)=>{k=x;tutti=false;mostra();if(f)$('sch-'+k).focus()};
  $('schede').replaceChildren(...S.map(([id])=>{const b=el('button');b.id='sch-'+id;b.type='button';b.setAttribute('role','tab');b.setAttribute('aria-controls','pan');b.onclick=()=>vai(id);return b}));
  $('schede').onkeydown=e=>{const i=S.findIndex(s=>s[0]==k),j={ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:S.length-1}[e.key];if(j!=null){e.preventDefault();vai(S[(j+S.length)%S.length][0],true)}};
  $('altri').onclick=()=>{tutti=!tutti;mostra()};campi.forEach(f=>$(f).onchange=()=>{tutti=false;mostra()});$('fz').onclick=()=>{campi.forEach(f=>$(f).value='');tutti=false;mostra();$('fi').focus()};$('filtri').hidden=$('pan').hidden=false;mostra()}

// ---------- grafici solo di questa pagina ----------
function duelli(J,d=$('duelli')){
  const n=J.nomi,W=larga(d),L=W<520?150:200,P=34,H=J.ballottaggi.length*P+26;
  const v=J.ballottaggi.flatMap(b=>b.sondaggi.map(q=>q[2])),a=Math.min(40,Math.floor(Math.min(...v)/10)*10),z=Math.max(60,Math.ceil(Math.max(...v)/10)*10);
  const x=v=>L+(v-a)/(z-a)*(W-L-16),s=sv('svg',{viewBox:`0 0 ${W} ${H}`,role:'img','aria-label':'Sondaggi sui ballottaggi. I valori sono nella tabella.'}),g=el('div',null,'g');
  for(let v=a;v<=z;v+=10)s.append(sv('line',{x1:x(v),x2:x(v),y1:0,y2:H-22,stroke:v==50?'var(--mut)':'var(--line)',...(v==50?{'stroke-width':1.5,'stroke-dasharray':'6 4'}:{})}),sv('text',{x:x(v),y:H-6,'text-anchor':'middle'},v));
  J.ballottaggi.forEach((b,i)=>{
    const y=i*P+P/2;s.append(sv('text',{x:0,y:y+4,class:'n'},`${n[b.a]} – ${n[b.b]}`));
    b.sondaggi.forEach((q,k)=>{
      const u=k==b.sondaggi.length-1,c=sv('circle',{cx:x(q[2]),cy:y,r:u?6:5,fill:u?'var(--bar)':'var(--card)',stroke:u?'var(--card)':'var(--bar)','stroke-width':2});
      tocca(c,e=>fumetto(g,e,[`${n[b.a]} ${num(q[2])} – ${n[b.b]} ${num(100-q[2])}`,`${q[1]}, ${gm(q[0])}`],null),()=>via(g));s.append(c)})});
  g.append(s);const t=el('details');t.append(el('summary','Mostra i numeri'));
  tabella(t,['Sfida','Ultimo sondaggio','Primo nome','Secondo nome','Sondaggi in 90 giorni'],J.ballottaggi.map(b=>{const u=b.sondaggi.at(-1);return[`${n[b.a]} – ${n[b.b]}`,`${u[1]}, ${gm(u[0])}`,num(u[2]),num(100-u[2]),b.totale??b.sondaggi.length]}));
  ridisegna(d,g,t)}
// grafici rifatti fuori dallo schermo, solo per l'immagine da salvare: piu' stretti, cosi' le scritte restano leggibili
function fuori(f,w=720){const b=el('div');b.style.cssText=`position:fixed;left:-9999px;top:0;width:${w}px`;b.setAttribute('aria-hidden','true');document.body.append(b);setTimeout(()=>b.remove(),5000);f(b);return b.querySelector('svg')}
const foto=id=>PARTITI[id]?fetch(IMG+id+'.webp').then(r=>r.ok?r.blob():null).then(b=>b&&new Promise(ok=>{const f=new FileReader;f.onload=()=>ok(f.result);f.readAsDataURL(b)})).catch(()=>null):null;
async function svgBarre(righe){
  const W=1460,P=104,F=await Promise.all(righe.map(r=>foto(r[0]))),s=sv('svg',{viewBox:`0 0 ${W} ${righe.length*P}`});
  righe.forEach(([id,n,v],i)=>{const y=i*P,c=`var(${COL[id]||'--alt'})`,k=sv('clipPath',{id:'cf'+i});k.append(sv('circle',{cx:46,cy:y+50,r:38}));
    s.append(k,sv('circle',{cx:46,cy:y+50,r:42,fill:c}));if(F[i])s.append(sv('image',{href:F[i],x:8,y:y+12,width:76,height:76,'clip-path':`url(#cf${i})`}));
    s.append(sv('text',{x:112,y:y+60,style:'font:600 32px sans-serif;fill:var(--fg)'},n),sv('rect',{x:360,y:y+32,width:940,height:36,fill:'var(--trk)'}),sv('rect',{x:360,y:y+32,width:Math.max(3,9.4*v),height:36,fill:c}),sv('text',{x:W,y:y+62,'text-anchor':'end',style:'font:600 36px sans-serif;fill:var(--fg)'},pct(v)))});
  return fuori(b=>b.append(s))}
const COPPIE={2002:'Chirac – Jean-Marie Le Pen',2007:'Sarkozy – Royal',2012:'Hollande – Sarkozy',2017:'Macron – Marine Le Pen',2022:'Macron – Marine Le Pen'};
function passato(J){
  const R=J.test.righe;$('s5').hidden=false;scelta($('tg'),R.map(r=>[r.giorni,r.giorni+' giorni']),R.reduce((a,r)=>Math.abs(r.giorni-J.giorni)<Math.abs(a-J.giorni)?r.giorni:a,R[0].giorni));
  const f=()=>{const r=R.find(r=>r.giorni==$('tg').value);barre($('test'),Object.entries(COPPIE).map(([a,t])=>[`${a}: ${t}`,r[a].coppia]))};$('tg').onchange=f;f();
  $('tp').textContent='Con cinque candidati forti le coppie possibili sono dieci: tirando a caso si starebbe sul 10%. Nel 2002 quasi nessun sondaggio dava Jean-Marie Le Pen al ballottaggio, e il modello non lo avrebbe visto arrivare.'}

// ---------- secondo parere e condivisione ----------
// solo numeri gia' visibili in questa pagina
function richiesta(J,k,nomeSc){
  const n=J.nomi,P=(J.previsioni[k]||[]).filter(x=>x.passa>=1).sort((a,b)=>b.passa-a.passa),A=J.andamento[k.split('/')[0]],r=[];
  r.push(`Sto consultando un modello sulle presidenziali francesi del 2027 (primo turno il 18 aprile, ballottaggio il 2 maggio). È su ${SITO}, aggiornato al ${lungo(J.data)}. Spiegami i risultati come faresti con una persona che segue la politica ma non conosce i modelli elettorali.`);
  if(J.fase<3)r.push(`PROBABILITÀ DI PASSARE AL BALLOTTAGGIO, scenario «${nomeSc}» con ${k.endsWith('bardella')?'Bardella':'Le Pen'} per il Rassemblement national: ${P.map(x=>`${n[x.id]} ${pct(x.passa)}`).join(', ')}. Passano in due, quindi la somma è 200%.`);
  else{const q=Object.keys(J.ballottaggio)[0],b=J.ballottaggio[q][0];r.push(`BALLOTTAGGIO: ${n[b.a]} contro ${n[b.b]}. In nove simulazioni su dieci ${n[b.a]} prende tra il ${num(b.min90,0)} e il ${num(b.max90,0)}% dei voti.`)}
  if(A&&J.fase<3)r.push(`MEDIA DEI SONDAGGI (con Le Pen): ${Object.entries(A.serie).filter(([,v])=>v.at(-1)!=null).map(([c,v])=>`${n[c]} ${num(v.at(-1))}%`).join(', ')}. Non è una previsione del voto.`);
  if(J.ballottaggi.length)r.push(`SONDAGGI SUI BALLOTTAGGI, l'ultimo per ogni sfida: ${J.ballottaggi.map(b=>{const u=b.sondaggi.at(-1);return`${n[b.a]} ${num(u[2])} – ${n[b.b]} ${num(100-u[2])} (${u[1]}, ${gm(u[0])})`}).join('; ')}.`);
  r.push('COME È FATTO: media dei sondaggi verificati sulle schede della Commission des sondages, con più peso ai recenti e correzione delle differenze tra istituti; un milione di simulazioni con errori grandi come quelli dei sondaggi dal 2002 al 2022; una correzione a favore di Mélenchon e a sfavore dei socialisti, perché nel 2012, 2017 e 2022, a mesi dal voto, i sondaggi li avevano stimati male.');
  r.push('CHE COSA TI CHIEDO. 1. Spiega chi è favorito, quanto è solido il vantaggio e per chi la corsa è aperta. 2. Se puoi consultare il web, cerca i sondaggi più recenti, confrontali con questi numeri e indica fonte e data; se non puoi, dillo. 3. Indica da tre a cinque fatti che potrebbero cambiare il quadro prima del voto. 4. Valuta la correzione su Mélenchon: ha senso? 5. Di\' se la previsione ti sembra affidabile e perché. Distingui sempre i numeri del modello, quello che hai verificato altrove e le tue deduzioni.');
  return r.join('\n\n')}
function assistenti(testo){
  const A=[['Claude','Verifica e interpreta','https://claude.ai/new?q='],['ChatGPT','Interpreta lo scenario','https://chatgpt.com/?q='],['Perplexity','Controlla sul web','https://www.perplexity.ai/?q='],['Gemini','Confronta con altri dati','https://www.google.com/search?udm=50&q=']];
  $('rich').textContent=testo;const c=el('button','Copia la richiesta');c.type='button';c.append(el('span','Per un altro assistente'));
  c.onclick=async()=>{try{await navigator.clipboard.writeText(testo);$('aie').textContent='Richiesta copiata.'}catch{$('rich').parentElement.open=true;getSelection().selectAllChildren($('rich'));$('aie').textContent='Il testo è selezionato: copialo a mano.'}};
  $('ai').replaceChildren(...A.map(([n,s,u])=>{const a=el('a',n,'bot');a.href=u+encodeURIComponent(testo);a.target='_blank';a.rel='noopener noreferrer';a.append(el('span',s));return a}),c)}
const ICONE={                                                                    // le stesse del modello Germania, riquadro 24x24
  X:'M18.9 3H22l-6.8 7.7L23 21h-6.2l-4.9-6.4L6.3 21H3.2l7.3-8.3L1 3h6.4l4.4 5.9L18.9 3Zm-1.1 16h1.7L6.5 4.9H4.7L17.8 19Z',
  Threads:'M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098 1.677 1.29 2.858 3.13 3.509 5.467l-2.04.569c-1.104-3.96-3.898-5.984-8.304-6.015-2.91.022-5.11.936-6.54 2.717C4.307 6.504 3.616 8.914 3.589 12c.027 3.086.718 5.496 2.057 7.164 1.43 1.783 3.631 2.698 6.54 2.717 2.623-.02 4.358-.631 5.8-2.045 1.647-1.613 1.618-3.593 1.09-4.798-.31-.71-.873-1.3-1.634-1.75-.192 1.352-.622 2.446-1.284 3.272-.886 1.102-2.14 1.704-3.73 1.79-1.202.065-2.361-.218-3.259-.801-1.063-.689-1.685-1.74-1.752-2.964-.065-1.19.408-2.285 1.33-3.082.88-.76 2.119-1.207 3.583-1.291a13.853 13.853 0 0 1 3.02.142c-.126-.742-.375-1.332-.75-1.757-.513-.586-1.308-.883-2.359-.89h-.029c-.844 0-1.992.232-2.721 1.32L7.734 7.847c.98-1.454 2.568-2.256 4.478-2.256h.044c3.194.02 5.097 1.975 5.287 5.388.108.046.216.094.321.142 1.49.7 2.58 1.761 3.154 3.07.797 1.82.871 4.79-1.548 7.158-1.85 1.81-4.094 2.628-7.277 2.65Zm1.003-11.69c-.242 0-.487.007-.739.021-1.836.103-2.98.946-2.916 2.143.067 1.256 1.452 1.839 2.784 1.767 1.224-.065 2.818-.543 3.086-3.71a10.5 10.5 0 0 0-2.215-.221z',
  Facebook:'M13.5 21v-7h2.4l.4-3h-2.8V9.2c0-.9.3-1.5 1.6-1.5H16V5c-.4-.1-1.4-.1-2.3-.1-2.3 0-3.8 1.4-3.8 4V11H7.5v3h2.4v7h3.6z',
  LinkedIn:'M6.2 8.4A1.9 1.9 0 1 1 6.2 4.6a1.9 1.9 0 0 1 0 3.8zM4.8 9.8h2.9v9.4H4.8V9.8zm4.8 0h2.8v1.3h.1c.4-.7 1.4-1.6 2.9-1.6 3.1 0 3.7 2 3.7 4.7v5h-2.9v-4.4c0-1 0-2.3-1.4-2.3s-1.6 1.1-1.6 2.2v4.5H9.6V9.8z',
  Telegram:'M20.4 4.6 3.7 11c-1.1.4-1.1 1 .2 1.4l4.2 1.3 1.6 5.1c.2.6.4.8.9.8.4 0 .6-.2.9-.5l2.3-2.2 4.7 3.5c.9.5 1.5.2 1.7-.8l2.9-13.5c.3-1.2-.4-1.8-1.4-1.5Z',
  WhatsApp:'M20.5 12A8.5 8.5 0 0 1 7.7 19.4L3 20.8l1.5-4.5A8.5 8.5 0 1 1 20.5 12Zm-4.8 2.3c-.3-.1-1.6-.8-1.9-.9-.3-.1-.5-.1-.7.1l-.5.7c-.2.2-.4.2-.7.1-1.8-.9-3-2.6-3.2-2.9-.2-.3 0-.5.1-.7l.3-.4.2-.4c.1-.2 0-.5 0-.7l-.8-1.8c-.2-.5-.4-.4-.7-.4h-.6c-.2 0-.6.1-.9.4-.3.3-1.1 1.1-1.1 2.7s1.1 3.2 1.3 3.4c.2.2 2.2 3.4 5.3 4.6.7.3 1.3.5 1.8.6.8.2 1.5.2 2 .1.6-.1 1.6-.7 1.8-1.4.2-.7.2-1.3.2-1.4 0-.1-.1-.2-.4-.3Z',
  link:'M10 13a5 5 0 0 1 0-7l1.5-1.5a5 5 0 0 1 7 7L17 13 M14 11a5 5 0 0 1 0 7L12.5 19.5a5 5 0 0 1-7-7L7 11'};
function icona(n){
  const s=document.createElementNS('http://www.w3.org/2000/svg','svg'),d=document.createElementNS('http://www.w3.org/2000/svg','path');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');d.setAttribute('d',ICONE[n]);if(n==='link')s.setAttribute('class','tratto');s.append(d);return s}
function condividi(){
  const u=encodeURIComponent(SITO),t=encodeURIComponent('Chi può arrivare al ballottaggio in Francia: sondaggi e probabilità'),veste=(e,n,nome)=>{e.title=nome;e.setAttribute('aria-label',nome);e.append(icona(n));return e};
  const b=veste(el('button'),'link','Copia il link');b.type='button';let fine;b.onclick=async()=>{let m='Link copiato.';try{await navigator.clipboard.writeText(SITO)}catch{m='Copia a mano: '+SITO}$('conde').textContent=m;clearTimeout(fine);fine=setTimeout(()=>$('conde').textContent='',6000)};
  $('cond').replaceChildren(...[['X',`https://x.com/intent/post?text=${t}&url=${u}`],['Threads',`https://www.threads.net/intent/post?text=${t}%20${u}`],['Facebook',`https://www.facebook.com/sharer/sharer.php?u=${u}`],['LinkedIn',`https://www.linkedin.com/sharing/share-offsite/?url=${u}`],['Telegram',`https://t.me/share/url?url=${u}&text=${t}`],['WhatsApp',`https://api.whatsapp.com/send?text=${t}%20${u}`]].map(([n,h])=>{const a=veste(el('a'),n,'Condividi su '+n);a.className='bot';a.href=h;a.target='_blank';a.rel='noopener noreferrer';return a}),b)}
function indice(){const v=[...document.querySelectorAll('main>section')].filter(s=>!s.hidden);$('indice').hidden=!v.length;$('indice').querySelector('ol').replaceChildren(...v.map(s=>{const l=el('li'),a=el('a',s.querySelector('h2').textContent);a.href='#'+s.id;l.append(a);return l}))}

// ---------- sezioni ----------
const punti=d=>Math.abs(d)<.05?'stabile':`${d>0?'▲ +':'▼ −'}${num(Math.abs(d))}`;
const piu=(v,d=1)=>(v>0?'+':v<0?'−':'')+num(Math.abs(v),d);
const V={periodo:0,confronto:30,scelti:null,senza:false};                         // scelte del lettore: media e correzione
function probabilita(J,k,nomeSc){
  const n=J.nomi,P=[...(J.previsioni[k]||[])].sort((a,b)=>b.passa-a.passa),v=P.filter(x=>x.passa>=1).map(x=>[x.id,n[x.id],x.passa]),z=P.filter(x=>x.passa<1);
  $('p1').hidden=$('sim').hidden=false;
  // «con / senza correzione»: cambia solo questo grafico. La previsione (numeri in alto, barra fissa, simulazioni) resta quella con la correzione
  const Z=J.senza?.[k],b=Z&&Z.melenchon!=null&&P.find(x=>x.id=='melenchon'),pesa=!!b&&b.passa-Z.melenchon>=5;$('corg').hidden=$('corr').hidden=!pesa;
  const dubbio='Le elezioni passate sono troppo poche per dire quale dei due numeri sia più giusto: la corsa al secondo posto è più incerta di quanto sembri.';
  const barre=()=>{
    const s=pesa&&V.senza,w=s?P.map(x=>[x.id,n[x.id],Z[x.id]||0]).filter(x=>x[2]>=1):v,q=P.filter(x=>!w.some(y=>y[0]==x.id)),di=x=>`${su100(Z[x.id]||0)} invece di ${su100(x.passa)}`;
    volti($('passa'),w);$('passa').querySelectorAll('.chi .n').forEach((e,i)=>{const a=el('a',e.textContent);a.href='candidati.html#'+w[i][0];a.style.color='inherit';e.replaceChildren(a)});
    if(s)$('passa').querySelectorAll('.t').forEach((e,i)=>{const u=el('u');u.style.left=P.find(x=>x.id==w[i][0]).passa+'%';e.append(u)});
    if(q.length)$('passa').append(el('p',`Sotto l'1%: ${q.map(x=>n[x.id]).join(', ')}.`,'m'));
    if(pesa){gruppo($('corg'),[[false,'Con la correzione per Mélenchon'],[true,'Senza']],s,x=>{V.senza=x;barre()});
      $('corr').textContent=s?`Così sarebbe senza la correzione per Mélenchon: ${P.filter(x=>Math.abs((Z[x.id]||0)-x.passa)>=5).map(x=>`${n[x.id]} ${di(x)}`).join(', ')}. La tacca segna la previsione del modello, che resta quella con la correzione. ${dubbio}`:`Nelle sue tre campagne, a mesi dal voto, i sondaggi sottovalutavano Mélenchon e davano troppo ai socialisti: il modello ne tiene conto. Senza questa correzione Mélenchon passerebbe ${su100(Z.melenchon)} volte su 100 invece di ${su100(b.passa)}. ${dubbio}`}
    salva('im1',s?'probabilita-senza-correzione':'probabilita',s?'Il ballottaggio senza la correzione per Mélenchon':'Chi può arrivare al ballottaggio in Francia',`Probabilità di passare il primo turno${s?' senza la correzione: non è la previsione del modello':''}. ${nomeSc}. Aggiornato al ${lungo(J.data)}.`,async()=>[['',await svgBarre(w)]])};barre();
  const I=P.filter(x=>x.margine&&x.passa>=3);$('isto').replaceChildren(...I.map(x=>isMargine(n[x.id],x.id,x.passa,x.margine)));
  $('istn').replaceChildren();tabella($('istn'),['Candidato','Fuori per più di 10 punti','Fuori per meno di 10','Passa con meno di 10','Passa con più di 10'],I.map(x=>[n[x.id],...[[0,12],[12,16],[16,20],[20,32]].map(([a,z])=>pct(x.margine.slice(a,z).reduce((p,q)=>p+q,0)))]));
  salva('im3','simulazioni','Come vanno le simulazioni',`Punti che separano ogni candidato dalla soglia per il ballottaggio. ${nomeSc}. Aggiornato al ${lungo(J.data)}.`,()=>[...$('isto').querySelectorAll('svg')].map((q,i)=>[`${n[I[i].id]}: passa ${su100(I[i].passa)} volte su 100`,q]));
  const H=J.storia?.[k];$('sto').closest('.card').hidden=!H;$('p1').querySelector('.due').classList.toggle('sola',!H);
  if(H){$('stn').textContent=`Dal ${gm(H.date[0],mese)} a oggi.`+(J.ricostruita?` Prima del ${gm(J.ricostruita,mese)} la serie è ricostruita con i soli sondaggi noti a ogni data.`:'');linee($('sto'),H.date,H.serie,n,{max:100,dec:0});
    salva('im2','andamento-probabilita','Come sono cambiate le probabilità',`Probabilità di arrivare al ballottaggio, in percentuale. ${nomeSc}.`,()=>[['',svg('sto')]])}
  $('fissa').querySelector('.q').replaceChildren(...v.slice(0,3).map(([id,m,x])=>{const q=el('span',m+' ');q.style.setProperty('--c',colore(id));q.append(el('b',pct(x)));return q}));
  return P}
function media(J,D,s,nomeSc,rifai){
  const n=J.nomi,A=J.andamento[s];$('s1').hidden=!A;if(!A)return;
  const da=V.periodo?indietro(J.data,V.periodo):'',i0=Math.max(0,A.date.findIndex(d=>d>=da)),se=Object.fromEntries(Object.entries(A.serie).map(([c,v])=>[c,v.slice(i0)]));
  if(V.scelti&&!Object.keys(se).some(c=>V.scelti.has(c)))V.scelti=null;
  const opz={punti:D?D.G[s].flatMap(x=>Object.entries(x.p).map(([c,v])=>({c,v,d:x.terrain_fin}))):[],scelti:V.scelti,cambia:(c,si)=>{V.scelti??=new Set(Object.keys(A.serie));si?V.scelti.add(c):V.scelti.delete(c);rifai()}};linee($('med'),A.date.slice(i0),se,n,opz);
  gruppo($('per'),[[0,'Tutto'],[60,'Due mesi'],[30,'Un mese']],V.periodo,v=>{V.periodo=v;rifai()});
  salva('im4','media-sondaggi','La media dei sondaggi',`Percentuale al primo turno con Le Pen candidata. ${nomeSc}. Aggiornato al ${lungo(J.data)}.`,()=>[['',fuori(b=>linee(b,A.date.slice(i0),se,n,opz),820)]]);
  const x=+new Date(indietro(J.data,V.confronto)),j=A.date.reduce((b,d,i)=>Math.abs(new Date(d)-x)<Math.abs(new Date(A.date[b])-x)?i:b,0);
  gruppo($('vper'),[[7,'Una settimana fa'],[30,'Un mese fa'],[60,'Due mesi fa']],V.confronto,v=>{V.confronto=v;rifai()});
  $('vn').textContent=`Punti guadagnati o persi nella media dal ${gm(A.date[j],mese)} a oggi.`;$('var').replaceChildren();
  tabella($('var'),['Candidato','Allora','Oggi','Differenza'],Object.entries(A.serie).filter(([,v])=>v[j]!=null&&v.at(-1)!=null).map(([c,v])=>[c,v[j],v.at(-1),v.at(-1)-v[j]]).sort((a,b)=>b[3]-a[3]).map(([c,a,o,d])=>[n[c],num(a),num(o),punti(d)]))}
function istituti(J,s,nomeSc){
  const T=J.istituti?.[s],n=J.nomi;$('ist').hidden=!T||J.fase==3;if($('ist').hidden)return;
  const c=Object.keys(T),v=$('ic').value;scelta($('ic'),c.map(c=>[c,n[c]]),c.includes(v)?v:c.includes('lisnard')?'lisnard':c[0]);
  const f=()=>{const ap=!!$('isi').querySelector('details')?.open,R=T[$('ic').value],m=Math.max(2,Math.ceil(Math.max(...R.map(r=>Math.abs(r[2])+1.645*r[3]))));
    const graf=b=>forchette(b,R.map(([i,q,x,e])=>({nome:i,min90:x-1.645*e,max90:x+1.645*e,mediana:x,fumetto:[i,`${piu(x)} punti`,`margine: da ${piu(x-1.645*e)} a ${piu(x+1.645*e)}`,`${q} sondaggi`]})),{min:-m,max:m,riga:0,passo:m>4?2:1,segno:true});graf($('isi'));
    const t=el('details');t.append(el('summary','Mostra i numeri'));tabella(t,['Istituto','Sondaggi','Differenza','Margine al 90%'],R.map(([i,q,x,e])=>[i,q,piu(x),`da ${piu(x-1.645*e)} a ${piu(x+1.645*e)}`]));$('isi').append(t);t.open=ap;
    salva('im5','istituti',`${n[$('ic').value]}: gli istituti a confronto`,`Punti in più o in meno rispetto alla media degli istituti, con il margine al 90%. ${nomeSc}.`,()=>[['',fuori(graf)]])};
  $('ic').onchange=f;f()}
function ballottaggio(J){
  const n=J.nomi,k=Object.keys(J.ballottaggio)[0],b=J.ballottaggio[k][0],Q=Object.fromEntries(J.previsioni[k].map(x=>[x.id,x])),q=el('div',null,'ist uno'),cb=COL[b.b]&&COL[b.b]!=COL[b.a]?COL[b.b]:'--no';
  $('tit').textContent=`${n[b.a]} o ${n[b.b]}: il ballottaggio in Francia`;$('intro').textContent=`${n[b.a]} e ${n[b.b]} sono i due candidati più votati al primo turno del 18 aprile 2027. Il ballottaggio è il 2 maggio. Il modello parte da quel risultato e dai sondaggi sulla sfida, verificati uno per uno.`;$('p3').hidden=false;q.append(isSfida(n[b.a],n[b.b],COL[b.a]||'--bar',cb,Q[b.a].vince,b.quota,Math.min(680,larga($('ball')))));
  $('ball').replaceChildren(el('p','Come finiscono le simulazioni, partendo dal risultato del primo turno e dai sondaggi sul ballottaggio. Ogni barra raggruppa le simulazioni per percentuale di voti del vincitore.','m'),q,el('p',`In nove simulazioni su dieci ${n[b.a]} prende tra il ${num(b.min90,0)} e il ${num(b.max90,0)}% dei voti, ${n[b.b]} tra il ${num(100-b.max90,0)} e il ${num(100-b.min90,0)}%.`))}
function principali(J,D,P,s){
  const n=J.nomi,A=J.andamento[s],c=(t,b,m)=>{const d=el('div');d.append(el('span',t),el('b',b),el('span',m));return d};$('kpi').hidden=P.length<3;if(P.length<3)return;
  const fa=indietro(J.data,30),re=D?D.V.filter(r=>r.terrain_fin>=fa):[],j=A?Math.max(0,A.date.findIndex(d=>d>=fa)):0,m=A&&Object.entries(A.serie).filter(([,v])=>v[j]!=null&&v.at(-1)!=null).map(([c,v])=>[c,v.at(-1)-v[j]]).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]))[0];
  $('kpi').replaceChildren(c('Il più vicino al ballottaggio',n[P[0].id],`passa ${su100(P[0].passa)} volte su 100`),c('In corsa per l\'altro posto',`${n[P[1].id]} e ${n[P[2].id]}`,`passano ${su100(P[1].passa)} e ${su100(P[2].passa)} volte su 100`),
    ...(m?[c('Chi si muove di più',n[m[0]],`${piu(m[1])} punti in un mese nella media`)]:[]),...(re.length?[c('Sondaggi negli ultimi 30 giorni',new Set(re.map(r=>r.sondage_id)).size,`di ${new Set(re.map(r=>r.institut)).size} istituti`)]:[]))}

// ---------- avvio ----------
const prendi=(f,c)=>fetch(f,{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error(f);return r[c]()});
const sondaggi=prendi('dati/sondaggi.csv','text').then(leggiSondaggi);
condividi();$('s6').hidden=false;
sondaggi.then(elenco).catch(e=>{console.error(e);$('s').textContent='Non riesco a caricare i sondaggi. Riprova tra poco.'});
Promise.all([prendi('dati/pubblico.json','json'),sondaggi.catch(()=>null)]).then(([J,D])=>{
  const F=J.fase,voce=(t,b)=>{const s=el('span',t+' ');s.append(el('b',b));return s},ult=D&&D.V.reduce((a,x)=>!a||x.terrain_fin>a.terrain_fin?x:a,null);
  $('agg').replaceChildren(voce('Aggiornato al',lungo(J.data)),...(ult?[voce('Ultimo sondaggio:',`${ult.institut}, ${gm(ult.terrain_fin,mese)}`)]:[]),...(J.giorni>0?[voce('Al primo turno:',J.giorni==1?'1 giorno':J.giorni+' giorni')]:[]));
  if(F>1&&J.copertura)$('cop').textContent=`Nelle prove sul passato le forchette «nove volte su dieci» hanno contenuto il risultato in media ${J.copertura} volte su cento${J.copertura_peggiore?`, ma solo ${J.copertura_peggiore[0]} nel ${J.copertura_peggiore[1]}`:''}.`;
  if(J.test)passato(J);
  if(!F){                                                                         // si e' votato: nessuna previsione finche' non c'e' il risultato
    $('tit').textContent=J.data<='2027-05-02'?'Si è votato: in attesa dei risultati':'Le presidenziali francesi del 2027';$('intro').textContent=J.data<='2027-05-02'?'Le probabilità sono sospese. La previsione del ballottaggio arriverà con i risultati del primo turno. Intanto qui restano la media e tutti i sondaggi.':'Le elezioni sono finite e il modello non fa più previsioni. Qui restano la media e tutti i sondaggi.';
    const s=J.riferimento,via=()=>{media(J,D,s,J.scenari[s],via);if(J.ballottaggi.length){$('s2').hidden=false;duelli(J)}};via();indice();return}
  const voci=Object.entries(J.scenari).filter(([k])=>J.previsioni[k+'/le-pen']||J.previsioni[k+'/bardella']),Q=new URLSearchParams(location.search),c=voci.find(v=>v[0]==Q.get('scenario'))||voci.find(v=>v[0]==J.riferimento)||voci[0];
  scelta($('sc'),voci,c[0]);if(Q.get('rn')=='bardella')$('rn').value='bardella';$('scelte').hidden=F==3;
  const disegna=()=>{
    const s=$('sc').value,rn=$('rn').value,k=s+'/'+rn,nomeSc=J.scenari[s]+(rn=='bardella'?', con Bardella':', con Le Pen');$('nb').hidden=rn!='bardella';
    if(F<3){principali(J,D,probabilita(J,k,nomeSc),s);media(J,D,s,J.scenari[s],disegna);istituti(J,s,J.scenari[s])}else ballottaggio(J);
    if(F==2){const n=J.nomi,v=J.previsioni[k].filter(x=>x.media>=2).sort((a,b)=>b.mediana-a.mediana);$('p2').hidden=false;forchette($('forc'),v.map(x=>({nome:n[x.id],...x})));$('forct').replaceChildren();
      tabella($('forct'),['Candidato','Media oggi','Centrale','50%','90%'],v.map(x=>[n[x.id],num(x.media),num(x.mediana),`${num(x.min50)} – ${num(x.max50)}`,`${num(x.min90)} – ${num(x.max90)}`]))}
    if(J.prova){$('pt').textContent=F==3?'E se i sondaggi sul ballottaggio sbagliassero? Sposta i voti e guarda che cosa succede.':'E se un candidato andasse meglio o peggio del previsto? Spostalo e guarda che cosa succede agli altri. I pulsanti ripetono gli spostamenti visti in passato, da questa distanza al giorno del voto.';allaProva($('prova'),J.prova,F==3?Object.keys(J.prova.griglia)[0]:k,J.nomi,[['passa','']])}
    if(J.ballottaggi.length){$('s2').hidden=false;duelli(J);salva('im6','ballottaggi','I sondaggi sui ballottaggi',`Percentuale del primo nome. Il cerchio pieno è il sondaggio più recente. Aggiornato al ${lungo(J.data)}.`,()=>[['',fuori(b=>duelli(J,b))]])}
    assistenti(richiesta(J,k,J.scenari[s]));$('s7').hidden=false;indice()};
  $('sc').onchange=$('rn').onchange=()=>{const u=new URL(location);u.searchParams.set('scenario',$('sc').value);u.searchParams.set('rn',$('rn').value);history.replaceState(null,'',u);disegna()};disegna();
  let largo=innerWidth;addEventListener('resize',()=>{if(innerWidth!=largo){largo=innerWidth;disegna()}});          // sul telefono la barra degli indirizzi cambia solo l'altezza
  if(F<3)new IntersectionObserver(([e])=>$('fissa').classList.toggle('su',!e.isIntersecting&&!$('kpi').hidden),{rootMargin:'0px 0px 99999px 0px'}).observe($('kpi'));   // il margine sotto conta anche i salti: in cima la barra si spegne sempre
  if(location.hash){const e=document.getElementById(location.hash.slice(1));if(e?.tagName=='DETAILS')e.open=true;e?.scrollIntoView({behavior:'instant'})}
}).catch(e=>{console.error(e);indice();$('agg').textContent='Le probabilità non sono disponibili in questo momento. Qui sotto trovi i sondaggi.'});
