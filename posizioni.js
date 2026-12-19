// parti comuni alla pagina dei candidati e a quella del test (test.html): foto, griglia «Chi propone cosa», questionario e immagini da condividere
const riparti=async e=>{if(!['TypeError','ReferenceError'].includes(e.name))return false;try{if(Date.now()-(sessionStorage.riparto||0)<6e5)return false;sessionStorage.riparto=Date.now()}catch{return false}
  await Promise.allSettled([location.pathname,...[...document.querySelectorAll('script[src],link[rel=stylesheet]')].map(x=>x.src||x.href).filter(u=>u.startsWith(location.origin))].map(u=>fetch(u,{cache:'reload'})));location.reload();return true};
const prendi=f=>fetch(f,{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error(f);return r.json()}).catch(e=>{throw Error(f+': '+e.message)});
const cognome=c=>({'le-pen':'Le Pen','villepin':'Villepin','dupont-aignan':'Dupont-Aignan'})[c.id]||c.nome.split(' ').slice(1).join(' ');
function foto(c){
  const iniz=()=>{const s=el('span',c.nome.split(/[ -]/).map(x=>x[0]).join('').slice(0,2),'foto');s.style.setProperty('--c',`var(${COL[c.id]||'--line2'})`);s.setAttribute('aria-hidden','true');return s};
  if(c.id=='faure')return iniz();                                                 // nessuna foto con una licenza certa
  const i=el('img',null,'foto');i.src=IMG+c.id+'.webp';i.alt='';i.width=i.height=64;i.loading='lazy';i.style.setProperty('--c',`var(${COL[c.id]||'--line2'})`);i.onerror=()=>i.replaceWith(iniz());return i}
function ext(t,u,classe){const a=el('a',t,classe);a.href=u;a.target='_blank';a.rel='noopener noreferrer';return a}
// «Chi propone cosa»: le posizioni stanno in dati/posizioni.json (compilato a mano: solo dichiarazioni esplicite dal 1° gennaio 2026,
// ognuna con citazione e fonte). Il simbolo apre una nota: col mouse al passaggio, col dito o con un clic resta aperta.
const ESITO={si:'Lo propone',no:'Lo respinge'};
const sito=u=>{try{return new URL(u).hostname.replace(/^www\./,'')}catch{return'fonte'}};
const quando=d=>!d?'pagina senza data':d.length==7?gm(d+'-15',{month:'long',year:'numeric'}):lungo(d);
const testa=s=>s.replace(/-\n/g,'').replace(/\n/g,' ');
function griglie(P,C){
  const box=$('gbox'),tip=el('div',null,'gtip');tip.hidden=true;tip.id='gtip';let tema=P.temi[0].id,fissa=null,attesa;
  const chiudi=()=>{clearTimeout(attesa);tip.hidden=true;tip.classList.remove('fissa');box.querySelectorAll('.pos[aria-expanded=true]').forEach(b=>b.setAttribute('aria-expanded','false'));fissa=null};
  function apri(b){
    clearTimeout(attesa);const c=C.find(x=>x.id==b.dataset.c),d=P.temi.flatMap(t=>t.domande).find(x=>x.q==b.dataset.q),r=P.risposte[c.id]?.[d.q];
    const n=[el('strong',c.nome),el('div',d.testo,'m'),el('div',r?ESITO[r.r]:'Non si esprime','es '+(r?.r||'nd'))];
    if(r){const q=el('q',r.cit);q.lang=r.lingua||'fr';n.push(q);if(r.it){const t=el('p',null,'tr');t.append(el('span','Traduzione: ','m'),el('q',r.it));n.push(t)}if(r.nota)n.push(el('p',r.nota));const f=el('p','Fonte: ','m');f.append(ext(sito(r.url),r.url),', '+quando(r.data));n.push(f)}
    else n.push(el('p',`Non abbiamo trovato una posizione esplicita in programmi, siti della campagna, interviste o risposte scritte dal ${lungo(P.dal)}.`));
    tip.replaceChildren(...n);tip.hidden=false;box.querySelectorAll('.pos[aria-expanded=true]').forEach(x=>x.setAttribute('aria-expanded','false'));b.setAttribute('aria-expanded','true');
    const g=box.getBoundingClientRect(),q=b.getBoundingClientRect(),w=tip.offsetWidth;
    tip.style.left=Math.max(8,Math.min(g.width-w-8,q.left-g.left+q.width/2-w/2))+'px';
    const sotto=q.bottom-g.top+6,sopra=q.top-g.top-tip.offsetHeight-6;
    tip.style.top=(q.bottom+tip.offsetHeight+12>innerHeight&&sopra>=0?sopra:sotto)+'px'}
  const dopo=()=>{clearTimeout(attesa);attesa=setTimeout(()=>{if(!fissa)chiudi()},120)};
  tip.addEventListener('pointerenter',()=>clearTimeout(attesa));tip.addEventListener('pointerleave',e=>{if(e.pointerType!='touch')dopo()});
  document.addEventListener('pointerdown',e=>{if(!tip.hidden&&!tip.contains(e.target)&&!e.target.closest?.('.pos'))chiudi()});
  document.addEventListener('keydown',e=>{if(e.key=='Escape'&&!tip.hidden){const b=box.querySelector('.pos[aria-expanded=true]');chiudi();b?.focus()}});
  function disegna(){
    chiudi();const T=P.temi.find(t=>t.id==tema),Q=T.domande,t=el('table',null,'griglia'),h=el('tr'),b=el('tbody');
    t.style.minWidth=(170+Q.length*78)+'px';const cap=el('caption',T.t);t.append(cap);
    h.append(el('th'));Q.forEach((d,i)=>{const x=el('th',testa(d.breve));x.scope='col';if(d.q[0]!=Q[i-1]?.q[0]&&i)x.className='sep';h.append(x)});
    C.forEach(c=>{const tr=el('tr'),th=el('th');th.scope='row';const k=el('div',null,'chi-r');k.append(foto(c),el('span',c.nome,'nl'),el('span',cognome(c),'nc'));th.append(k);tr.append(th);
      Q.forEach((d,i)=>{const r=P.risposte[c.id]?.[d.q],td=el('td'),p=el('button',null,'pos');if(d.q[0]!=Q[i-1]?.q[0]&&i)td.className='sep';
        p.type='button';p.dataset.c=c.id;p.dataset.q=d.q;p.setAttribute('aria-expanded','false');p.setAttribute('aria-controls','gtip');
        p.setAttribute('aria-label',`${c.nome}, ${testa(d.breve)}: ${r?ESITO[r.r].toLowerCase():'non si esprime'}`);p.append(el('i',null,'seg '+(r?.r||'nd')));
        p.addEventListener('pointerenter',e=>{if(e.pointerType!='touch'&&!fissa)apri(p)});p.addEventListener('pointerleave',e=>{if(e.pointerType!='touch')dopo()});
        p.addEventListener('focus',()=>{if(!fissa)apri(p)});p.addEventListener('blur',e=>{if(!tip.contains(e.relatedTarget)&&!fissa)dopo()});
        p.addEventListener('click',()=>{if(fissa==p){chiudi();return}apri(p);fissa=p;tip.classList.add('fissa')});td.append(p);tr.append(td)});b.append(tr)});
    if(MIE.vedi&&mieRisposte()){const tr=el('tr',null,'mia'),th=el('th'),k=el('div',null,'chi-r');th.scope='row';k.append(el('span','Tu','foto tu'),el('span',TU.nome,'nl'),el('span','Tu','nc'));th.append(k);tr.append(th);
      Q.forEach((d,i)=>{const td=el('td'),r=MIE.R[d.q];if(d.q[0]!=Q[i-1]?.q[0]&&i)td.className='sep';const s=el('span',null,'pos');s.setAttribute('aria-label',`Tu, ${testa(d.breve)}: ${r=='si'?'sì':r=='no'?'no':'non hai risposto'}`);s.setAttribute('role','img');s.append(el('i',null,'seg '+(r||'nd')));td.append(s);tr.append(td)});b.prepend(tr)}
    const a=el('thead');a.append(h);t.append(a,b);const w=el('div',null,'w');w.append(t);box.replaceChildren(w,tip);
    [...$('gtemi').children].forEach(x=>x.setAttribute('aria-pressed',x.dataset.t==tema))}
  $('gtemi').replaceChildren(...P.temi.map(t=>{const x=el('button',t.t);x.type='button';x.dataset.t=t.id;x.onclick=()=>{tema=t.id;disegna()};return x}));
  const T=()=>P.temi.find(t=>t.id==tema);conIcona($('gsalva'),'scarica');$('gsalva').onclick=async()=>{try{await consegna(await immagineGriglia(P,C,T()),'chi-propone-cosa-'+tema,'Chi propone cosa: '+T().t)}catch(e){console.error(e)}};
  pulsanteCopia($('gsalva'),'Copia l’immagine',()=>immagineGriglia(P,C,T()));
  $('gpiede').textContent=`Posizioni verificate ${pre('al',lungo(P.aggiornato))}. Ogni pallino ha la sua fonte; il trattino non significa che il candidato sia indifferente, ma che non ne ha parlato in modo esplicito.`;
  MIE.griglia=disegna;if($('gmiac'))$('gmiac').onchange=e=>{MIE.vedi=e.target.checked;disegna()};
  disegna();$('posizioni').hidden=false}
// «Con chi sei più d'accordo?»: le stesse domande della griglia. Si confrontano solo le domande con una risposta sì/no da entrambe le parti;
// peso 1, +1 se il tema e' tra quelli scelti, +1 se la domanda «conta di più»; sotto MINIMO domande in comune il candidato non entra in classifica. Nulla esce dalla pagina.
let TOT=26;   // numero delle domande, letto da posizioni.json
const minuscola=s=>s[0].toLowerCase()+s.slice(1),MINIMO=5,MIE={R:{},vedi:false,griglia:()=>{},avanza:()=>{}},TU={id:'_tu',nome:'Le tue risposte'};   // MIE: le risposte del lettore, anche per la sua riga nella griglia; avanza(risposte, affrontate) lo usa la pagina del test
const mieRisposte=()=>Object.keys(MIE.R).length>0;
// l'anello attorno alla foto del risultato, sulle risposte date: d'accordo (a), in disaccordo (d, a righe), vuoto dove il candidato non ha preso posizione
function anello(a,d){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 100 100');s.setAttribute('aria-hidden','true');
  s.innerHTML=`<defs><linearGradient id="qsf" x1="0" y1="0" x2="1" y2="1"><stop offset="0"/><stop offset="1"/></linearGradient><pattern id="qrig" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1.4" height="3" class="rg"/></pattern></defs><circle cx="50" cy="50" r="46" class="tr"/>`+
    (d?`<circle cx="50" cy="50" r="46" class="no" pathLength="100" stroke-dasharray="0 ${a} ${d} 100" transform="rotate(-90 50 50)"/>`:'')+(a?`<circle cx="50" cy="50" r="46" class="va" pathLength="100" stroke-dasharray="${a} 100" transform="rotate(-90 50 50)"/>`:'');return s}
// la barra delle righe e del riquadro principale, sulle risposte date: d'accordo, in disaccordo (a righe), vuoto per le domande senza posizione del candidato
function treParti(o,n){const b=el('div',null,'qbar');b.setAttribute('aria-hidden','true');[['si',o.u],['no',o.det.length-o.u]].forEach(([k,v])=>{if(!v)return;const i=el('i',null,k);i.style.width=100*v/n+'%';b.append(i)});return b}
const contiTre=(o,n)=>`${o.u} d’accordo · ${o.det.length-o.u} in disaccordo · ${n-o.det.length} senza posizione`;
// nelle righe gli stessi conti con i simboli della legenda (il testo intero resta per chi usa un lettore di schermo)
const simbolo=k=>el('i',null,'qsw '+k);
function contiBrevi(o,n){const s=el('span',null,'m qsu');s.append(el('span',contiTre(o,n),'qvh'));
  [['si',o.u],['no',o.det.length-o.u],['vu',n-o.det.length]].forEach(([k,v])=>{const q=el('span',null,'qn3');q.setAttribute('aria-hidden','true');q.append(simbolo(k),String(v));s.append(q)});return s}
// B (facoltativo): chi puo' arrivare al ballottaggio secondo il modello, {ids, fase, data}; se c'e', il risultato parte da loro e si puo' allargare a tutti
function questionario(P,C,B){
  const R=MIE.R,W={},T={},ris=$('qris'),temaDi={};let k=0,solo=!!B,visto=false;for(const q in R)delete R[q];P.temi.forEach(t=>t.domande.forEach(d=>temaDi[d.q]=t));
  const peso=q=>1+(T[temaDi[q].id]?1:0)+(W[q]?1:0),sc=el('div',null,'qscelta'),gt=el('div',null,'gr');
  gt.setAttribute('role','group');gt.setAttribute('aria-label','Temi che contano di più');
  gt.append(...P.temi.map(t=>{const b=el('button',t.t);b.type='button';b.setAttribute('aria-pressed','false');b.onclick=()=>{T[t.id]=!T[t.id];b.setAttribute('aria-pressed',!!T[t.id]);aggiorna()};return b}));
  sc.append(el('span','Facoltativo','qk'),el('h3','Quali temi contano di più per te?'),el('p','Scegline quanti vuoi, anche nessuno: le loro domande pesano di più nel confronto. Con la stella ☆ accanto ai pulsanti puoi segnare anche le singole domande che contano di più per te.','m'),gt);
  // le domande, tema per tema: un riquadro per tema con il conto delle risposte; ogni domanda mostra se e' stata risposta o saltata
  const dom=P.temi.map((t,i)=>{const s=el('section',null,'qtema'),h=el('div',null,'qth'),h3=el('h3',t.t),o=el('ol',null,'qlista');h3.id='qh-'+t.id;s.setAttribute('aria-labelledby',h3.id);
    h.append(el('span',`Tema ${i+1} di ${P.temi.length}`,'qk'),h3,el('span',null,'qconta'));o.start=k+1;s.append(h,o);
    t.domande.forEach(d=>{k++;const li=el('li',null,'qd'),p=el('p'),g=el('div',null,'gr qsn'),x=el('button','☆','qstella'),c=el('div',null,'qc');
      p.id='qt-'+d.q;p.append(el('span',String(k),'qn'),el('span',d.testo,'qtx'));g.setAttribute('role','group');g.setAttribute('aria-labelledby',p.id);
      [['si','Sì'],['no','No'],['','Salta']].forEach(([v,s])=>{const b=el('button',s);b.type='button';b.setAttribute('aria-pressed','false');
        b.onclick=()=>{if(v)R[d.q]=v;else delete R[d.q];[...g.children].forEach(y=>y.setAttribute('aria-pressed',y==b));li.classList.toggle('fatta',!!v);li.classList.toggle('saltata',!v);aggiorna()};g.append(b)});
      // la stella: «conta di piu' per me» (peso +1), una per domanda accanto ai pulsanti
      x.type='button';x.setAttribute('aria-pressed','false');x.setAttribute('aria-label',`Conta di più per me: ${d.testo}`);x.title='Conta di più per me';
      x.onclick=()=>{W[d.q]=!W[d.q];x.setAttribute('aria-pressed',W[d.q]);x.textContent=W[d.q]?'★':'☆';li.classList.toggle('pesa',W[d.q]);aggiorna()};c.append(g,x);li.append(p,c);o.append(li)});return s});
  $('qdom').replaceChildren(sc,...dom);
  // avanzamento: domande affrontate (risposte o saltate) per tema e in tutto; MIE.avanza lo passa alla pagina (barra fissa del test)
  const conta=()=>{let f=0;dom.forEach(s=>{const q=s.querySelectorAll('.qd'),x=s.querySelectorAll('.qd.fatta,.qd.saltata').length;f+=x;
    s.querySelector('.qconta').textContent=`${x} di ${q.length}`;s.classList.toggle('finito',x==q.length)});MIE.avanza(Object.keys(R).length,f)};
  const breve=q=>testa(P.temi.flatMap(t=>t.domande).find(d=>d.q==q).breve),detto=r=>r=='si'?'sì':'no',cmp=(a,b)=>cognome(a.c).localeCompare(cognome(b.c),'it');
  // l'anello resta vuoto finche' il risultato non compare sullo schermo, poi si riempie una volta sola
  const riempi=()=>{const a=ris.querySelector('.qanello.attesa');if(!a||visto)return;const r=a.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight-r.height*.6)return;visto=true;requestAnimationFrame(()=>requestAnimationFrame(()=>a.classList.remove('attesa')))};
  if(MIE.riempi)removeEventListener('scroll',MIE.riempi);MIE.riempi=riempi;addEventListener('scroll',riempi,{passive:true});if(!('requestAnimationFrame' in window))visto=true;
  function aggiorna(){
    conta();$('gmia').hidden=!mieRisposte();if(MIE.vedi)MIE.griglia();
    const date=Object.entries(R),n=date.length;
    if(n<MINIMO){ris.replaceChildren(el('p',n?`Hai risposto a ${quanti(n,'domanda','domande')}: il confronto compare dalla quinta.`:'Il confronto compare dopo almeno cinque risposte.','m'));return}
    // la scelta: solo chi puo' arrivare al ballottaggio (predefinita) o tutti i candidati
    const tre=B?.fase==3,fl=B?el('div',null,'qfiltro'):null;
    if(B){const g=el('div',null,'gr');g.setAttribute('role','group');g.setAttribute('aria-label','Candidati da confrontare');
      [[true,tre?'I due al ballottaggio':'Chi può arrivare al ballottaggio'],[false,'Tutti i candidati']].forEach(([v,t])=>{const b=el('button',t);b.type='button';b.setAttribute('aria-pressed',solo==v);
        b.onclick=()=>{if(solo==v)return;solo=v;aggiorna();ris.querySelector('.qfiltro [aria-pressed=true]')?.focus()};g.append(b)});
      fl.append(el('span','Confronta con','qk'),g)}
    const L=C.filter(c=>!solo||B.ids.has(c.id)).map(c=>{let a=0,t=0,u=0;const det=[];for(const[q,v]of date){const r=P.risposte[c.id]?.[q]?.r;if(!r)continue;const w=peso(q);t+=w;if(r==v){a+=w;u++}det.push([q,v,r])}
      return{c,det,u,pc:t?Math.round(100*a/t):0}});
    const ok=L.filter(x=>x.det.length>=MINIMO).sort((a,b)=>b.pc-a.pc||b.det.length-a.det.length||cmp(a,b)),
      pochi=L.filter(x=>x.det.length<MINIMO).sort((a,b)=>b.det.length-a.det.length||cmp(a,b)),scelti=P.temi.filter(t=>T[t.id]);
    if(!ok.length){ris.replaceChildren(...[fl,el('p','Nessun candidato ha ancora abbastanza domande in comune con le tue risposte: prova a rispondere ad altre domande.','m')].filter(Boolean));return}
    const pari=ok.filter(x=>x!=ok[0]&&x.pc==ok[0].pc),top=el('div',null,'qtop'),tt=el('div');
    tt.append(el('span','Sei più d’accordo con','qk'),el('strong',ok[0].c.nome),PARTITI[ok[0].c.id]?.[1]?logo(ok[0].c.id):'',el('span',`${ok[0].c.partito}${pari.length?` · a pari merito con ${pari.map(x=>cognome(x.c)).join(', ')}`:''}`,'m'));
    top.style.setProperty('--c',`var(${COL[ok[0].c.id]||'--line2'})`);const o0=ok[0],an=el('span',null,'qanello'+(visto?'':' attesa')),tb=el('div',null,'qtre');an.append(foto(o0.c),anello(Math.round(100*o0.u/n),Math.round(100*(o0.det.length-o0.u)/n)));
    tb.append(treParti(o0,n),el('span',`Sulle tue ${n} risposte: ${contiTre(o0,n)}`,'m'));
    top.append(an,tt,el('b',o0.pc+'%'),el('span',`d’accordo sulle ${quanti(o0.det.length,'domanda','domande')} in cui ${cognome(o0.c)} ha preso posizione`,'m qsotto'),tb);
    const az=el('div',null,'qaz'),sb=el('button','Scarica l’immagine','bot'),vg=el('button','Vedi le tue risposte nella griglia','bot');sb.type=vg.type='button';az.append(sb,vg);
    const dati=()=>({ok,n,scelti,pari,pochi,solo:solo&&(tre?3:1)});sb.onclick=async()=>{try{await consegna(await immagineRisultato(dati()),'con-chi-sono-d-accordo','Con chi sono più d’accordo')}catch(e){console.error(e)}};
    vg.onclick=()=>{MIE.vedi=true;$('gmiac').checked=true;MIE.griglia();$('posizioni').scrollIntoView()};
    const fuori=B?C.filter(c=>!B.ids.has(c.id)).length:0,
      nota=solo?(tre?` Qui solo i due candidati al ballottaggio; gli altri ${fuori} con «Tutti i candidati».`:` Qui solo chi arriva al ballottaggio in almeno una simulazione su 100 (previsione ${pre('del',lungo(B.data))}); gli altri ${fuori} con «Tutti i candidati».`):'';
    const legenda=()=>{const p=el('p',null,'m qleg');p.append(el('span','Le barre, sulle tue risposte:'));[['si','d’accordo'],['no','in disaccordo'],['vu','il candidato non ha preso posizione']].forEach(([k,t])=>{const s=el('span');s.append(simbolo(k),t);p.append(s)});return p};
    const out=[...(fl?[fl]:[]),top,az,el('h3',solo?(tre?'I due candidati al ballottaggio':'Chi può arrivare al ballottaggio'):'Tutti i candidati'),el('p',`Hai risposto a ${quanti(n,'domanda','domande')}. La percentuale conta solo le domande su cui il candidato ha preso posizione${date.some(([q])=>peso(q)>1)?`, con più peso ${[scelti.length?'ai temi scelti ('+scelti.map(t=>minuscola(t.t)).join(', ')+')':'',Object.values(W).some(Boolean)?'alle domande che contano di più':''].filter(Boolean).join(' e ')}`:''}. Tocca un nome per il confronto domanda per domanda.${nota}`,'m'),legenda()];
    ok.forEach(({c,det,u,pc})=>{const d=el('details',null,'qr'),s=el('summary'),nm=el('div'),corpo=el('div',null,'qdet');
      const bar=treParti({u,det},n);nm.append(el('strong',c.nome),el('span',c.partito,'m qpa'),contiBrevi({u,det},n));bar.style.setProperty('--c',`var(${COL[c.id]||'--line2'})`);
      s.append(foto(c),nm,el('b',pc+'%'),bar);
      // il dettaglio tema per tema: quante risposte coincidono e, sotto, ogni domanda
      P.temi.forEach(t=>{const x=det.filter(([q])=>temaDi[q]==t);if(!x.length)return;const g=el('div'),h=el('p',null,'qpt'),ul=el('ul');
        h.append(el('strong',t.t),el('span',`d’accordo su ${x.filter(([,v,r])=>v==r).length} di ${x.length}`));
        x.forEach(([q,v,r])=>{const li=el('li',null,r==v?'si':'no');li.append(el('span',r==v?'✓':'✗','qs'),el('span',breve(q)+' '),el('span',`tu ${detto(v)} · ${cognome(c)} ${detto(r)}`,'qtu'));ul.append(li)});
        g.append(h,ul);corpo.append(g)});
      d.append(s,corpo);out.push(d)});
    if(pochi.length)out.push(el('p',`Meno di ${MINIMO} domande in comune, nessun confronto: ${pochi.map(x=>`${cognome(x.c)} (${x.det.length})`).join(', ')}.`,'m qpochi'));
    const b=el('button','Ricomincia','bot');b.type='button';b.onclick=()=>{questionario(P,C,B);$('quiz').scrollIntoView()};out.push(b);
    ris.replaceChildren(...out);riempi();pulsanteCopia(sb,'Copia l’immagine',()=>immagineRisultato(dati()));conIcona(sb,'scarica')}
  aggiorna();$('test').hidden=false}
// il risultato in un'immagine 1080x1350 da condividere: il candidato piu' vicino in grande, poi gli altri con la barra.
// Pensata per essere letta piccola sui social: pochi livelli di testo, numeri grandi, barre lunghe sulla stessa scala della prima.
async function immagineRisultato({ok,n,scelti,pari,pochi=[],solo=0}){
  await document.fonts?.ready;const S=getComputedStyle(document.documentElement),v=k=>S.getPropertyValue(k).trim(),V={bg:v('--bg'),card:v('--card'),su:v('--su'),fg:v('--fg'),mut:v('--mut'),line:v('--line'),line2:v('--line2'),acc:v('--acc'),trk:v('--trk')},SERIF=v('--serif'),SANS=v('--sans');
  const W=1080,H=1350,M=72,cv=el('canvas'),x=cv.getContext('2d');cv.width=W;cv.height=H;
  const img=s=>new Promise(ok=>{const i=new Image;i.onload=()=>ok(i);i.onerror=()=>ok(null);i.src=s});
  const scrivi=(t,X,Y,f,c,al)=>{x.font=f;x.fillStyle=c;x.textAlign=al||'left';x.fillText(t,X,Y);x.textAlign='left';return x.measureText(t).width};
  const largo=(t,f)=>{x.font=f;return x.measureText(t).width};
  const righe=(t,f,w)=>{x.font=f;const r=[];t.split(' ').forEach(p=>{const u=r.at(-1);if(u!=null&&x.measureText(u+' '+p).width<w)r[r.length-1]=u+' '+p;else r.push(p)});return r};
  const taglia=(t,f,w)=>{x.font=f;if(x.measureText(t).width<=w)return t;while(t.length>1&&x.measureText(t+'…').width>w)t=t.slice(0,-1);return t.trimEnd()+'…'};
  const colore=c=>COL[c.id]?v(COL[c.id]):V.line2;
  const tondo=(i,cx,cy,r,c,nudo)=>{x.save();if(!nudo){x.beginPath();x.arc(cx,cy,r+Math.max(4,r/14),0,7);x.fillStyle=colore(c);x.fill()}x.beginPath();x.arc(cx,cy,r+1,0,7);x.fillStyle=V.bg;x.fill();x.beginPath();x.arc(cx,cy,r,0,7);x.clip();
    if(i)x.drawImage(i,cx-r,cy-r,2*r,2*r);else{x.fillStyle=V.card;x.fillRect(cx-r,cy-r,2*r,2*r);scrivi(c.nome.split(/[ -]/).map(q=>q[0]).join('').slice(0,2),cx,cy+r*.3,`600 ${Math.round(r*.8)}px ${SANS}`,V.fg,'center')}x.restore()};
  // le barre sulle risposte date: d'accordo a colore pieno, in disaccordo a righe, vuoto dove il candidato non ha preso posizione
  const righine=(()=>{const p=el('canvas');p.width=p.height=9;const g=p.getContext('2d');g.strokeStyle=V.mut;g.lineWidth=2.6;g.beginPath();for(let k=-9;k<=18;k+=9){g.moveTo(k,9);g.lineTo(k+9,0)}g.stroke();return x.createPattern(p,'repeat')})();
  const barra=(X,Y,w,h,q,c)=>{x.fillStyle=V.trk;x.beginPath();x.roundRect(X,Y,w,h,h/2);x.fill();x.save();x.beginPath();x.roundRect(X,Y,w,h,h/2);x.clip();
    const wa=w*q.u/n,wd=w*(q.det.length-q.u)/n,sp=wa&&wd?3:0;x.fillStyle=colore(c);x.fillRect(X,Y,wa,h);x.fillStyle=righine;x.fillRect(X+wa+sp,Y,Math.max(0,wd-sp),h);x.restore()};
  const LG=PARTITI[ok[0].c.id]?.[1]?await img(IMG+'logo-'+PARTITI[ok[0].c.id][1]+'.webp'):null;
  const altri=ok.slice(1,9),F=await Promise.all([ok[0],...altri,...pari.slice(0,2)].map(o=>o.c.id=='faure'?null:img(IMG+o.c.id+'.webp')));
  x.fillStyle=V.bg;x.fillRect(0,0,W,H);['#3558d4','#fff','#e1000f'].forEach((c,i)=>{x.fillStyle=c;x.fillRect(i*W/3,0,W/3+1,12)});
  // testata: occhiello, titolo, quante risposte e i temi scelti come etichette
  scrivi('PRESIDENZIALI FRANCESI 2027 · IL MIO TEST',M,80,`700 22px ${SANS}`,V.acc);scrivi('Con chi sono più d’accordo',M,152,`600 62px ${SERIF}`,V.fg);
  let y=204,fs=`400 25px ${SANS}`;const xa=M+scrivi(`Ho risposto a ${n} domande su ${TOT}.`,M,y,fs,V.mut);
  if(scelti.length){const fe=`600 21px ${SANS}`,intro='Per me contano di più:',cw=scelti.map(t=>largo(t.t,fe)+30),tutto=largo(intro,fs)+14+cw.reduce((a,b)=>a+b+10,0);
    let cx=xa+16;if(cx+tutto>W-M){cx=M;y+=48}cx+=scrivi(intro,cx,y,fs,V.mut)+14;
    scelti.forEach((t,i)=>{if(cx+cw[i]>W-M){cx=M;y+=48}x.strokeStyle=V.line2;x.lineWidth=1.5;x.beginPath();x.roundRect(cx,y-28,cw[i],40,20);x.stroke();scrivi(t.t,cx+15,y,fe,V.fg);cx+=cw[i]+10})}
  // il primo: foto grande, nome, percentuale e la stessa barra degli altri
  const o=ok[0],X=M+292,wt=W-M-36-X,fn=`600 52px ${SERIF}`,nr=righe(o.c.nome,fn,wt).slice(0,2);
  const pr=pari.length?righe(`A pari merito con ${pari.map(q=>q.c.nome).join(', ')}`,`600 22px ${SANS}`,wt):[];
  const hh=Math.max(280,58+nr.length*56+34+96+84+(pr.length?pr.length*32:0)+30);
  // spazio per gli altri; chi ha troppe poche domande in comune compare in una riga sotto, se c'e' posto; con pochi nomi il blocco centrale scende verso il centro
  const piede=H-178,fq=`400 20px ${SANS}`,np=pochi.length?righe(`Meno di ${MINIMO} domande in comune, nessun confronto: ${pochi.map(q=>cognome(q.c)).join(', ')}.`,fq,W-2*M).slice(0,2):[];
  const disp=piede-(y+34+hh+58)-10,nh=np.length*28+(np.length?30:0),conNota=np.length&&(!altri.length||(disp-nh)/altri.length>=62),
    rh=altri.length?Math.min(84,(disp-(conNota?nh:0))/altri.length):0,usato=altri.length?rh*altri.length:-58,y0=y+34+Math.max(0,Math.min(70,(disp-usato-(conNota?nh:0))/2));
  x.fillStyle=V.card;x.beginPath();x.roundRect(M,y0,W-2*M,hh,16);x.fill();
  const fy=y0+hh/2,cx0=M+144,co=colore(o.c);
  // alone del colore del candidato dietro la foto e anello che si riempie fino alla percentuale d'accordo
  x.save();x.beginPath();x.roundRect(M,y0,W-2*M,hh,16);x.clip();const g=x.createRadialGradient(cx0,fy,0,cx0,fy,300);g.addColorStop(0,co+'40');g.addColorStop(1,co+'00');x.fillStyle=g;x.fillRect(M,y0,W-2*M,hh);x.restore();
  const chiaro=(h,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(h.slice(i,i+2),16)*(1-t)+255*t).toString(16).padStart(2,'0')).join(''),sf=x.createLinearGradient(cx0-116,fy-116,cx0+116,fy+116);sf.addColorStop(0,chiaro(co,.45));sf.addColorStop(1,co);
  x.lineWidth=5;x.strokeStyle=V.trk;x.beginPath();x.arc(cx0,fy,116,0,7);x.stroke();
  const fa=o.u/n,fd=(o.det.length-o.u)/n,giro=f=>-Math.PI/2+2*Math.PI*f;
  if(fd){x.save();x.lineWidth=11;x.strokeStyle=righine;x.beginPath();x.arc(cx0,fy,116,giro(fa)+(fa?.05:0),giro(fa+fd));x.stroke();x.restore()}
  if(fa){x.save();x.lineWidth=11;x.strokeStyle=sf;x.lineCap='round';x.shadowColor=co;x.shadowBlur=16;x.beginPath();x.arc(cx0,fy,116,giro(0),giro(fa));x.stroke();x.restore()}
  tondo(F[0],cx0,fy,100,o.c,1);pari.slice(0,2).forEach((q,i)=>tondo(F[altri.length+1+i],M+214-i*52,fy+88,30,q.c));
  let ty=y0+58;scrivi('SONO PIÙ D’ACCORDO CON',X,ty,`700 20px ${SANS}`,V.mut);ty+=8;
  nr.forEach(l=>{ty+=52;scrivi(l,X,ty,fn,V.fg);ty+=4});ty+=32;let px=X;
  if(LG){const h=26,w=Math.min(110,LG.width*h/LG.height);x.fillStyle='#fff';x.beginPath();x.roundRect(X,ty-26,w+12,h+8,4);x.fill();x.drawImage(LG,X+6,ty-22,w,h);px=X+w+24}
  scrivi(taglia(o.c.partito,`400 23px ${SANS}`,wt-(px-X)),px,ty,`400 23px ${SANS}`,V.mut);
  ty+=92;const pw=scrivi(o.pc+'%',X-4,ty,`700 92px ${SANS}`,V.acc);
  scrivi('d’accordo dove si è espresso',X+pw+20,ty-38,`600 25px ${SANS}`,V.fg);scrivi(`${o.u} su ${quanti(o.det.length,'domanda','domande')}`,X+pw+20,ty-8,`400 23px ${SANS}`,V.mut);
  // la stessa barra delle righe sotto, con la legenda: vale per tutte
  ty+=30;barra(X,ty,wt,14,o,o.c);ty+=48;{const fl=`400 20px ${SANS}`;let lx=X;
    [[colore(o.c),`d’accordo ${o.u}`],[righine,`in disaccordo ${o.det.length-o.u}`],[V.trk,`senza posizione ${n-o.det.length}`]].forEach(([c,t])=>{x.fillStyle=c;x.beginPath();x.roundRect(lx,ty-15,22,16,4);x.fill();lx+=30+scrivi(t,lx+30,ty,fl,V.mut)+22})}
  pr.forEach(l=>{ty+=36;scrivi(l,X,ty,`600 22px ${SANS}`,V.fg)});
  // gli altri: nome e partito sopra, barra lunga sotto, percentuale a destra; nessuna linea in mezzo, il ritmo lo danno le barre
  y=y0+hh+58;
  if(altri.length){const X1=M+80,BX=W-M-128,r=Math.min(27,rh/2-7);
    scrivi(solo==3?'L’ALTRO CANDIDATO AL BALLOTTAGGIO':solo?'GLI ALTRI CHE POSSONO ARRIVARE AL BALLOTTAGGIO':'GLI ALTRI CANDIDATI',M,y,`700 20px ${SANS}`,V.mut);scrivi('D’ACCORDO',W-M,y,`700 20px ${SANS}`,V.mut,'right');y+=12;
    altri.forEach((q,i)=>{const cy=y+rh*i+rh/2,fn2=`600 28px ${SANS}`,fp=`400 21px ${SANS}`;
      tondo(F[i+1],M+29,cy,r,q.c);const nome=taglia(q.c.nome,fn2,BX-X1);const nw=scrivi(nome,X1,cy-4,fn2,V.fg);
      const cnt=` · ${q.u} su ${q.det.length}`,spazio=BX-X1-nw-14;if(spazio>largo('…'+cnt,fp))scrivi(taglia(q.c.partito,fp,spazio-largo(cnt,fp))+cnt,X1+nw+14,cy-4,fp,V.mut);
      barra(X1,cy+9,BX-X1,14,q,q.c);scrivi(q.pc+'%',W-M,cy+21,`700 36px ${SANS}`,V.fg,'right')});y+=rh*altri.length+40}
  if(conNota)np.forEach((l,i)=>scrivi(l,M,y+i*28,fq,V.mut));
  // piede: l'avvertenza resta sempre visibile, poi l'invito e l'indirizzo
  const f=`400 21px ${SANS}`,av='Non è un consiglio di voto.';let yz=H-130;const aw=scrivi(av,M,yz,`700 21px ${SANS}`,V.fg);
  righe(`Il confronto riguarda ${TOT} proposte e solo le posizioni dichiarate dai candidati dal 1° gennaio 2026.`,f,W-2*M).forEach((l,i)=>{if(!i&&aw+8+largo(l,f)<W-2*M){scrivi(l,M+aw+8,yz,f,V.mut)}else{yz+=28;scrivi(l,M,yz,f,V.mut)}});
  x.fillStyle=V.line;x.fillRect(M,H-78,W-2*M,1);scrivi('Fai anche tu il test',M,H-38,`600 24px ${SANS}`,V.fg);scrivi('angrisanidj.github.io/modello-francia/test.html',W-M,H-38,`400 21px ${SANS}`,V.mut,'right');
  return new Promise(ok=>cv.toBlob(ok,'image/png'))}
// la stessa griglia in un'immagine 1080x1350 per i social, disegnata nel browser con le foto della pagina
async function immagineGriglia(P,C,T){
  await document.fonts?.ready;const S=getComputedStyle(document.documentElement),v=k=>S.getPropertyValue(k).trim(),V={bg:v('--bg'),card:v('--card'),fg:v('--fg'),mut:v('--mut'),line:v('--line'),line2:v('--line2'),acc:v('--acc'),pro:v('--pro'),contro:v('--contro')},SERIF=v('--serif'),SANS=v('--sans');
  const W=1080,H=1350,M=72,cv=el('canvas'),x=cv.getContext('2d');cv.width=W;cv.height=H;
  const img=s=>new Promise(ok=>{const i=new Image;i.onload=()=>ok(i);i.onerror=()=>ok(null);i.src=s});
  const scrivi=(t,X,Y,f,c,al)=>{x.font=f;x.fillStyle=c;x.textAlign=al||'left';x.fillText(t,X,Y);x.textAlign='left'};
  const righe=(t,f,w)=>{x.font=f;const r=[];t.split(' ').forEach(p=>{const u=r.at(-1);if(u!=null&&x.measureText(u+' '+p).width<w)r[r.length-1]=u+' '+p;else r.push(p)});return r};
  const tondo=(i,cx,cy,r,col,c)=>{x.save();x.beginPath();x.arc(cx,cy,r+5,0,7);x.fillStyle=col;x.fill();x.beginPath();x.arc(cx,cy,r+1,0,7);x.fillStyle=V.bg;x.fill();x.beginPath();x.arc(cx,cy,r,0,7);x.clip();
    if(i)x.drawImage(i,cx-r,cy-r,2*r,2*r);else{x.fillStyle=V.card;x.fillRect(cx-r,cy-r,2*r,2*r);scrivi(c==TU?'Tu':c.nome.split(/[ -]/).map(q=>q[0]).join('').slice(0,2),cx,cy+6,`600 16px ${SANS}`,V.fg,'center')}x.restore()};
  const segno=(r,cx,cy,k)=>{const q=k/10;x.beginPath();x.lineCap=x.lineJoin='round';   // pieno verde con la spunta, anello rosso con la croce, trattino
    if(r=='si'){x.arc(cx,cy,k,0,7);x.fillStyle=V.pro;x.fill();x.beginPath();x.moveTo(cx-4.5*q,cy+.3*q);x.lineTo(cx-1.5*q,cy+3.3*q);x.lineTo(cx+4.5*q,cy-3.1*q);x.strokeStyle=V.bg;x.lineWidth=2.6*q;x.stroke()}
    else if(r=='no'){x.arc(cx,cy,k-1.25*q,0,7);x.strokeStyle=V.contro;x.lineWidth=2.5*q;x.stroke();x.beginPath();x.moveTo(cx-3.6*q,cy-3.6*q);x.lineTo(cx+3.6*q,cy+3.6*q);x.moveTo(cx+3.6*q,cy-3.6*q);x.lineTo(cx-3.6*q,cy+3.6*q);x.lineWidth=2.2*q;x.stroke()}
    else{x.fillStyle=V.line2;x.fillRect(cx-8,cy-1.5,16,3)}x.lineCap='butt'};
  if(MIE.vedi&&mieRisposte())C=[TU,...C];
  const F=await Promise.all(C.map(c=>c.id=='faure'||c==TU?null:img(IMG+c.id+'.webp'))),Q=T.domande,n=Q.length;
  x.fillStyle=V.bg;x.fillRect(0,0,W,H);['#3558d4','#fff','#e1000f'].forEach((c,i)=>{x.fillStyle=c;x.fillRect(i*W/3,0,W/3+1,12)});
  scrivi('PRESIDENZIALI 2027 · CHI PROPONE COSA',M,78,`700 22px ${SANS}`,V.acc);scrivi(T.t,M,150,`600 66px ${SERIF}`,V.fg);
  let lx=M;const ly=200;x.font=`400 24px ${SANS}`;[['si','Lo propone'],['no','Lo respinge'],['nd','Non si esprime']].forEach(([r,s])=>{segno(r,lx+12,ly-8,12);scrivi(s,lx+32,ly,`400 24px ${SANS}`,V.mut);x.font=`400 24px ${SANS}`;lx+=x.measureText(s).width+80});
    // intestazioni: con sette o otto colonne una parola troppo lunga va a capo con il trattino, in sillaba (Regolariz-zare);
  // una riga che non entra lo stesso (gia' spezzata nei dati) rimpicciolisce il carattere solo nella sua colonna
  const voc=c=>/[aeiouàèéìòù]/i.test(c||''),spezza=(p,f,w)=>{x.font=f;if(x.measureText(p).width<=w)return[p];let k=0;
    for(let i=p.length-3;i>2;i--){if(x.measureText(p.slice(0,i)+'-').width>w)continue;if(!k)k=i;if((voc(p[i-1])&&!voc(p[i])&&voc(p[i+1]))||(!voc(p[i-1])&&p[i-1]==p[i])){k=i;break}}
    return k?[p.slice(0,k)+'-',...spezza(p.slice(k),f,w)]:[p]};
  const capo=(t,f,w)=>{if(t.includes('\n'))return t.split('\n');x.font=f;const r=[];t.split(' ').flatMap(p=>n>6?spezza(p,f,w):[p]).forEach(p=>{const u=r.at(-1);if(u!=null&&!u.endsWith('-')&&x.measureText(u+' '+p).width<=w)r[r.length-1]=u+' '+p;else r.push(p)});return r};
  const ff=`400 21px ${SANS}`,fr=righe(`${C[0]==TU?'La prima riga riporta le mie risposte al test «Con chi sono più d’accordo». ':''}Proposte dichiarate dal ${lungo(P.dal)} in programmi, siti della campagna e interviste. Ogni risposta ha la sua fonte, nella pagina dei candidati. Aggiornato ${pre('al',lungo(P.aggiornato))}.`,ff,W-2*M),yf=H-112-(fr.length-1)*28;
  const X0=M+262,X1=W-M,w=(X1-X0)/n,y0=262,hT=118,h=(yf-46-y0-hT)/C.length,fh=`600 ${n>6?17:19}px ${SANS}`;
  Q.forEach((d,i)=>{const cx=X0+w*i+w/2,r=capo(d.breve,fh,w-10),g=n>6?17:19;x.font=fh;const k=Math.min(1,(w-4)/Math.max(...r.map(l=>x.measureText(l).width))),fc=`600 ${Math.max(14,Math.floor(g*k))}px ${SANS}`;
    r.forEach((l,j)=>scrivi(l,cx,y0+hT-14-(r.length-1-j)*(n>6?20:22),fc,V.fg,'center'))});
  x.fillStyle=V.line2;x.fillRect(M,y0+hT,W-2*M,1);
  C.forEach((c,k)=>{const y=y0+hT+h*k+h/2;if(k%2==0){x.fillStyle=V.card;x.fillRect(M-12,y-h/2,W-2*M+24,h)}
    tondo(F[k],M+20,y,Math.min(17,h/2-8),c==TU?V.acc:COL[c.id]?v(COL[c.id]):V.line2,c);scrivi(c.nome,M+48,y+7,`600 21px ${SANS}`,c==TU?V.acc:V.fg);
    Q.forEach((d,i)=>segno(c==TU?MIE.R[d.q]:P.risposte[c.id]?.[d.q]?.r,X0+w*i+w/2,y,14))});
  if(C[0]==TU){x.fillStyle=V.acc;x.fillRect(M-12,y0+hT+h-1,W-2*M+24,2)}
  const p=Q.findIndex((d,i)=>i&&d.q[0]!=Q[i-1].q[0]);if(p>0){x.fillStyle=V.line2;x.fillRect(X0+w*p,y0+20,1,hT-20+h*C.length)}
  let yy=yf;fr.forEach(l=>{scrivi(l,M,yy,ff,V.mut);yy+=28});
  x.fillStyle=V.line;x.fillRect(M,H-78,W-2*M,1);scrivi('Il modello sulle presidenziali francesi',M,H-40,`600 23px ${SANS}`,V.fg);scrivi('angrisanidj.github.io/modello-francia',W-M,H-40,`400 23px ${SANS}`,V.mut,'right');
  return new Promise(ok=>cv.toBlob(ok,'image/png'))}
// Ritorno alla pagina principale: un pulsante fisso compare quando il link in alto esce dallo schermo. Se si arriva
// dalla pagina principale si torna indietro nella cronologia, cosi' si ritrova il punto da cui si era partiti.
(()=>{const b=$('indietro'),h=$('testa');if(!b||!h)return;b.hidden=false;
  const dalla=document.referrer&&new URL(document.referrer,location.href).origin==location.origin&&/\/(index\.html)?$/.test(new URL(document.referrer).pathname);
  [b,h].forEach(a=>a.addEventListener('click',e=>{if(dalla&&history.length>1){e.preventDefault();history.back()}}));
  if('IntersectionObserver' in window)new IntersectionObserver(([v])=>b.classList.toggle('vis',!v.isIntersecting)).observe(h);else b.classList.add('vis')})();
