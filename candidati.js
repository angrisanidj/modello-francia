// pagina dei candidati: le schede vengono da dati/candidati.json (compilato a mano, con le fonti), i numeri da dati/pubblico.json
// file vecchi e nuovi mescolati nella memoria del browser (subito dopo un caricamento): si riscaricano e la pagina riparte, una volta sola
const riparti=async e=>{if(!['TypeError','ReferenceError'].includes(e.name))return false;try{if(Date.now()-(sessionStorage.riparto||0)<6e5)return false;sessionStorage.riparto=Date.now()}catch{return false}
  await Promise.allSettled([location.pathname,...[...document.querySelectorAll('script[src],link[rel=stylesheet]')].map(x=>x.src||x.href).filter(u=>u.startsWith(location.origin))].map(u=>fetch(u,{cache:'reload'})));location.reload();return true};
const prendi=f=>fetch(f,{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error(f);return r.json()}).catch(e=>{throw Error(f+': '+e.message)});
const cognome=c=>({'le-pen':'Le Pen','villepin':'Villepin','dupont-aignan':'Dupont-Aignan'})[c.id]||c.nome.split(' ').slice(1).join(' ');
function foto(c){
  const iniz=()=>{const s=el('span',c.nome.split(/[ -]/).map(x=>x[0]).join('').slice(0,2),'foto');s.style.setProperty('--c',`var(${COL[c.id]||'--line2'})`);s.setAttribute('aria-hidden','true');return s};
  if(c.id=='faure')return iniz();                                                 // nessuna foto con una licenza certa
  const i=el('img',null,'foto');i.src=IMG+c.id+'.webp';i.alt='';i.width=i.height=64;i.loading='lazy';i.style.setProperty('--c',`var(${COL[c.id]||'--line2'})`);i.onerror=()=>i.replaceWith(iniz());return i}
function ext(t,u,classe){const a=el('a',t,classe);a.href=u;a.target='_blank';a.rel='noopener noreferrer';return a}
const testata=c=>{const d=el('div',null,'chi'),t=el('div');t.append(el('span',c.nome,'n'),el('span',c.partito,'p'));d.append(foto(c),t);return d};
const fonte=(u,chi)=>{const a=ext('Fonte',u,'fnt');a.setAttribute('aria-label',`Fonte: ${chi}`);return a};
function frase(c,k,nome){
  const t=c.temi[k],p=el('span',t?t.t+' ':c.rivisto?'Non abbiamo individuato proposte specifiche su questo tema per le elezioni del 2027.':'Sintesi del programma non ancora disponibile.',t?null:'vuoto');if(t)p.append(fonte(t.u,`${c.nome}, ${nome}`));return p}
function scheda(c,J,T){
  const s=el('article',null,'card scheda');s.id=c.id;const sx=el('div'),dx=el('div',null,'prog'),capo=el('div',null,'capo'),n=el('div');
  n.append(el('h3',c.nome),el('p',c.partito,'m'));if(PARTITI[c.id]?.[1])n.append(logo(c.id));capo.append(foto(c),n);sx.append(capo);
  const eta=c.nascita?`Nat${c.f?'a':'o'} nel ${c.nascita}`:'',prec=c.precedenti?(c.precedenti.length?`si è già candidat${c.f?'a':'o'} nel ${c.precedenti.join(', ').replace(/, (?=[^,]*$)/,' e ')}`:'alla prima candidatura all’Eliseo'):'';
  if(c.incarico||eta)sx.append(el('p',[c.incarico,[eta,prec].filter(Boolean).join(', ')].filter(Boolean).map(x=>x.replace(/\.$/,'')).join('. ')+'.'));
  const f=el('dl',null,'fatti'),v=(t,d,i)=>{const b=el('div',null,i?'intero':null);b.append(el('dt',t),el('dd',d));f.append(b)};
  v('Candidatura annunciata',c.data?lungo(c.data):'Data da confermare',c.media!=null||c.passa==null);if(c.media!=null)v('Media dei sondaggi',num(c.media)+'%');if(c.passa!=null)v('Probabilità di ballottaggio',su100(c.passa)+' su 100');sx.append(f);
  const come=el('p',c.come?c.come+' ':'');come.append(fonte(c.fonte,`annuncio di ${c.nome}`));sx.append(come);if(c.nota){const q=el('p',c.nota+' ','m');q.append(fonte(c.nota_fonte,`situazione di ${c.nome}`));sx.append(q)}
  const az=el('div',null,'az');if(c.video){az.append(ext(`Guarda il video (${c.canale})`,c.video,'bot'));sx.append(az)}
  dx.append(el('h4','Le proposte programmatiche'));const d=el('dl');Object.entries(T).forEach(([k,t])=>{const b=el('dd');b.append(frase(c,k,t));const r=el('div');r.append(el('dt',t),b);d.append(r)});dx.append(d);
  if(c.programma_url){const a=el('div',null,'az');a.append(ext(({completo:'Leggi il programma',parziale:'Leggi le prime proposte'})[c.programma_stato]||'Visita il sito della campagna elettorale',c.programma_url,'bot'));dx.append(a)}
  s.append(sx,dx);return s}
function tema(C,k,t){const s=el('div',null,'card');s.append(el('h3',t));const g=el('div',null,'tema');g.style.marginTop='16px';C.forEach(c=>{const d=el('div'),p=el('p');p.append(frase(c,k,t));d.append(testata(c),p);g.append(d)});s.append(g);return s}
Promise.all([prendi('dati/candidati.json'),prendi('dati/pubblico.json').catch(()=>null),prendi('dati/posizioni.json').catch(e=>{console.error(e);return null})]).then(([D,J,P])=>{
  const C=D.candidati,A=J?.medie?.[J.riferimento]||{},Q=Object.fromEntries((J?.fase>0&&J.fase<3?J.previsioni?.[J.riferimento+'/'+(J.rn||'le-pen')]:null)?.map(x=>[x.id,x.passa])||[]);
  if(J&&(J.fase==3||Date.now()>=+new Date(J.calendario.primo+'T18:00Z')))document.querySelector('h1').textContent='I candidati all’Eliseo';   // dopo il primo turno nessuno si candida piu'
  C.forEach(c=>{c.media=A[c.id]??null;c.passa=Q[c.id]??null;c.f=['le-pen','arthaud','polony'].includes(c.id)});
  const ordina={s:(a,b)=>(b.media??-1)-(a.media??-1)||(b.passa??-1)-(a.passa??-1)||(a.data||'9').localeCompare(b.data||'9'),d:(a,b)=>(a.data||'9').localeCompare(b.data||'9'),n:(a,b)=>cognome(a).localeCompare(cognome(b),'it')};
  let vista='c';const voci=[['c','I candidati'],...Object.entries(D.temi)];
  const disegna=()=>{
    const L=[...C].sort(ordina[$('ord').value]);[...$('vista').children].forEach((b,i)=>b.setAttribute('aria-pressed',voci[i][0]==vista));
    $('schede').replaceChildren(...(vista=='c'?L.map(c=>scheda(c,J,D.temi)):[tema(L,vista,D.temi[vista])]));
    $('volti').replaceChildren(...L.map(c=>{const a=el('a');a.href='#'+c.id;a.append(foto(c),cognome(c));a.onclick=()=>{if(vista!='c'){vista='c';disegna()}};return a}))};
  $('vista').replaceChildren(...voci.map(([k,t])=>{const b=el('button',t);b.type='button';b.onclick=()=>{vista=k;disegna()};return b}));$('ord').onchange=disegna;disegna();
  const riga=(c,t)=>{const d=el('div'),p=el('p',t+' ');d.id=c.id;p.append(fonte(c.fonte,c.nome));d.append(testata(c),p);return d};
  $('rit').replaceChildren(...D.ritirati.map(c=>riga(c,`${c.dal?`Candidatura annunciata ${pre('il',lungo(c.dal))}, ritirata ${pre('il',lungo(c.ritiro))}`:`Fuori dalla corsa ${pre('dal',lungo(c.ritiro))}`}. ${c.testo}`)));$('non').replaceChildren(...D.non_dichiarati.map(c=>riga(c,c.testo)));
  dateVoto(J?.calendario);if(P){griglie(P,[...C].sort(ordina.s));questionario(P,C)}
  $('stato').textContent=`${C.length} candidati. Ultima verifica delle candidature: ${lungo(D.controllo)}. Programmi verificati a partire ${pre('dal',lungo(C.map(c=>c.rivisto).filter(Boolean).sort()[0]))}.`+(J?` Media dei sondaggi e probabilità aggiornate ${pre('al',lungo(J.data))}, scenario «${J.scenari[J.riferimento]}».`:'');$('tutto').hidden=false;
  // un indirizzo con #candidato apre la sua scheda anche dalla vista per tema, e si rimette a posto quando arrivano i caratteri
  const vaiA=()=>{const id=decodeURIComponent(location.hash.slice(1));if(!id)return;if(id=='posizioni'||id=='griglia')$('griglia').open=true;if(id=='test'||id=='quiz')$('quiz').open=true;if(vista!='c'&&C.some(c=>c.id==id)){vista='c';disegna()}document.getElementById(id)?.scrollIntoView({behavior:'instant'})};
  addEventListener('hashchange',()=>{if(vista!='c')vaiA()});vaiA();document.fonts?.ready.then(vaiA);
}).catch(async e=>{console.error(e);if(await riparti(e))return;$('stato').textContent='Impossibile caricare le schede dei candidati. Riprova tra poco.'});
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
    const n=[el('strong',c.nome),el('div',d.testo,'m'),el('div',r?ESITO[r.r]:'Non si esprime','es')];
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
  const T=()=>P.temi.find(t=>t.id==tema);conIcona($('gsalva'),'salva');$('gsalva').onclick=async()=>{try{await consegna(await immagineGriglia(P,C,T()),'chi-propone-cosa-'+tema,'Chi propone cosa: '+T().t)}catch(e){console.error(e)}};
  pulsanteCopia($('gsalva'),'Copia l’immagine',()=>immagineGriglia(P,C,T()));
  $('gpiede').textContent=`Posizioni verificate ${pre('al',lungo(P.aggiornato))}. Ogni pallino ha la sua fonte; il trattino non significa che il candidato sia indifferente, ma che non ne ha parlato in modo esplicito.`;
  MIE.griglia=disegna;$('gmiac').onchange=e=>{MIE.vedi=e.target.checked;disegna()};
  disegna();$('posizioni').hidden=false}
// «Con chi sei più d'accordo?»: le stesse domande della griglia. Si confrontano solo le domande con una risposta sì/no da entrambe le parti;
// peso 1, +1 se il tema e' tra quelli scelti, +1 se la domanda «conta di più»; sotto MINIMO domande in comune il candidato non entra in classifica. Nulla esce dalla pagina.
const minuscola=s=>s[0].toLowerCase()+s.slice(1),MINIMO=5,MIE={R:{},vedi:false,griglia:()=>{}},TU={id:'_tu',nome:'Le tue risposte'};   // MIE: le risposte del lettore, anche per la sua riga nella griglia
const mieRisposte=()=>Object.keys(MIE.R).length>0;
function questionario(P,C){
  const R=MIE.R,W={},T={},ris=$('qris'),temaDi={};let k=0;for(const q in R)delete R[q];P.temi.forEach(t=>t.domande.forEach(d=>temaDi[d.q]=t));
  const peso=q=>1+(T[temaDi[q].id]?1:0)+(W[q]?1:0),sc=el('div',null,'qscelta'),gt=el('div',null,'gr');
  gt.setAttribute('role','group');gt.setAttribute('aria-label','Temi che contano di più');
  gt.append(...P.temi.map(t=>{const b=el('button',t.t);b.type='button';b.setAttribute('aria-pressed','false');b.onclick=()=>{T[t.id]=!T[t.id];b.setAttribute('aria-pressed',!!T[t.id]);aggiorna()};return b}));
  sc.append(el('h3','Quali temi contano di più per te?'),el('p','Scegline quanti vuoi, anche nessuno: le loro domande pesano di più nel confronto.','m'),gt);
  const dom=P.temi.map(t=>{const s=el('div',null,'qtema'),o=el('ol',null,'qlista');o.start=k+1;s.append(el('h3',t.t),o);
    t.domande.forEach(d=>{k++;const li=el('li',null,'qd'),p=el('p'),g=el('div',null,'gr'),l=el('label',null,'qpeso'),x=el('input');
      p.id='qt-'+d.q;p.append(el('span',k+'. ','qn'),d.testo);g.setAttribute('role','group');g.setAttribute('aria-labelledby',p.id);
      [['si','Sì'],['no','No'],['','Salta']].forEach(([v,s])=>{const b=el('button',s);b.type='button';b.setAttribute('aria-pressed','false');
        b.onclick=()=>{if(v)R[d.q]=v;else delete R[d.q];[...g.children].forEach(y=>y.setAttribute('aria-pressed',y==b));aggiorna()};g.append(b)});
      x.type='checkbox';x.onchange=()=>{W[d.q]=x.checked;aggiorna()};l.append(x,'Conta di più per me');li.append(p,g,l);o.append(li)});return s});
  $('qdom').replaceChildren(sc,...dom);
  const breve=q=>testa(P.temi.flatMap(t=>t.domande).find(d=>d.q==q).breve),detto=r=>r=='si'?'sì':'no',cmp=(a,b)=>cognome(a.c).localeCompare(cognome(b.c),'it');
  function aggiorna(){
    $('gmia').hidden=!mieRisposte();if(MIE.vedi)MIE.griglia();
    const date=Object.entries(R),n=date.length;
    if(n<MINIMO){ris.replaceChildren(el('p',n?`Hai risposto a ${quanti(n,'domanda','domande')}: il confronto compare dalla quinta.`:'Il confronto compare dopo almeno cinque risposte.','m'));return}
    const L=C.map(c=>{let a=0,t=0,u=0;const det=[];for(const[q,v]of date){const r=P.risposte[c.id]?.[q]?.r;if(!r)continue;const w=peso(q);t+=w;if(r==v){a+=w;u++}det.push([q,v,r])}
      return{c,det,u,pc:t?Math.round(100*a/t):0}});
    const ok=L.filter(x=>x.det.length>=MINIMO).sort((a,b)=>b.pc-a.pc||b.det.length-a.det.length||cmp(a,b)),
      pochi=L.filter(x=>x.det.length<MINIMO).sort((a,b)=>b.det.length-a.det.length||cmp(a,b)),scelti=P.temi.filter(t=>T[t.id]);
    if(!ok.length){ris.replaceChildren(el('p','Nessun candidato ha ancora abbastanza domande in comune con le tue risposte: prova a rispondere ad altre domande.','m'));return}
    const pari=ok.filter(x=>x!=ok[0]&&x.pc==ok[0].pc),top=el('div',null,'qtop'),tt=el('div');
    tt.append(el('span','Sei più d’accordo con','qk'),el('strong',ok[0].c.nome),el('span',`${ok[0].c.partito}${pari.length?` · a pari merito con ${pari.map(x=>cognome(x.c)).join(', ')}`:''}`,'m'));
    top.style.setProperty('--c',`var(${COL[ok[0].c.id]||'--line2'})`);top.append(foto(ok[0].c),tt,el('b',ok[0].pc+'%'),el('span',`d’accordo su ${ok[0].u} di ${quanti(ok[0].det.length,'domanda','domande')} in comune`,'m qsotto'));
    const az=el('div',null,'qaz'),sb=el('button','Scarica l’immagine','bot'),vg=el('button','Vedi le tue risposte nella griglia','bot');sb.type=vg.type='button';az.append(sb,vg);
    const dati=()=>({ok,n,scelti,pari});sb.onclick=async()=>{try{await consegna(await immagineRisultato(dati()),'con-chi-sono-d-accordo','Con chi sono più d’accordo')}catch(e){console.error(e)}};
    vg.onclick=()=>{MIE.vedi=true;$('gmiac').checked=true;MIE.griglia();$('posizioni').scrollIntoView()};
    const out=[top,az,el('h3','Tutti i candidati'),el('p',`Hai risposto a ${quanti(n,'domanda','domande')}. La percentuale indica quanto le posizioni dichiarate da ciascun candidato coincidono con le tue${date.some(([q])=>peso(q)>1)?`, con più peso ${[scelti.length?'ai temi scelti ('+scelti.map(t=>minuscola(t.t)).join(', ')+')':'',Object.values(W).some(Boolean)?'alle domande che contano di più':''].filter(Boolean).join(' e ')}`:''}. Tocca un nome per vedere il confronto tema per tema e domanda per domanda.`,'m')];
    ok.forEach(({c,det,u,pc})=>{const d=el('details',null,'qr'),s=el('summary'),nm=el('div'),bar=el('div',null,'qbar'),i=el('i'),ul=el('ul');
      nm.append(el('strong',c.nome),el('span',`d’accordo su ${u} di ${quanti(det.length,'domanda','domande')} in comune`,'m'));i.style.width=pc+'%';i.style.setProperty('--c',`var(${COL[c.id]||'--line2'})`);bar.append(i);
      s.append(foto(c),nm,el('b',pc+'%'),bar);
      det.forEach(([q,v,r])=>{const li=el('li',null,r==v?'si':'no');li.append(el('span',r==v?'✓ ':'✗ ','qs'),`${breve(q)}: tu ${detto(v)}, ${cognome(c)} ${detto(r)}`);ul.append(li)});
      const pt=el('p',null,'qpt');pt.append(...P.temi.flatMap(t=>{const x=det.filter(([q])=>temaDi[q]==t);return x.length?[el('span',`${t.t}: ${x.filter(([,v,r])=>v==r).length} su ${x.length}`)]:[]}));
      d.append(s,pt,ul);out.push(d)});
    if(pochi.length)out.push(el('p',`Meno di ${MINIMO} domande in comune, nessun confronto: ${pochi.map(x=>`${cognome(x.c)} (${x.det.length})`).join(', ')}.`,'m qpochi'));
    const b=el('button','Ricomincia','bot');b.type='button';b.onclick=()=>{questionario(P,C);$('quiz').scrollIntoView()};out.push(b);
    ris.replaceChildren(...out);pulsanteCopia(sb,'Copia l’immagine',()=>immagineRisultato(dati()));conIcona(sb,'salva')}
  aggiorna();$('test').hidden=false}
// il risultato in un'immagine 1080x1350 da condividere: il candidato piu' vicino in grande, poi gli altri con la barra
async function immagineRisultato({ok,n,scelti,pari}){
  await document.fonts?.ready;const S=getComputedStyle(document.documentElement),v=k=>S.getPropertyValue(k).trim(),V={bg:v('--bg'),card:v('--card'),fg:v('--fg'),mut:v('--mut'),line:v('--line'),line2:v('--line2'),acc:v('--acc')},SERIF=v('--serif'),SANS=v('--sans');
  const W=1080,H=1350,M=72,cv=el('canvas'),x=cv.getContext('2d');cv.width=W;cv.height=H;
  const img=s=>new Promise(ok=>{const i=new Image;i.onload=()=>ok(i);i.onerror=()=>ok(null);i.src=s});
  const scrivi=(t,X,Y,f,c,al)=>{x.font=f;x.fillStyle=c;x.textAlign=al||'left';x.fillText(t,X,Y);x.textAlign='left'};
  const righe=(t,f,w)=>{x.font=f;const r=[];t.split(' ').forEach(p=>{const u=r.at(-1);if(u!=null&&x.measureText(u+' '+p).width<w)r[r.length-1]=u+' '+p;else r.push(p)});return r};
  const colore=c=>COL[c.id]?v(COL[c.id]):V.line2;
  const tondo=(i,cx,cy,r,c)=>{x.save();x.beginPath();x.arc(cx,cy,r+Math.max(4,r/12),0,7);x.fillStyle=colore(c);x.fill();x.beginPath();x.arc(cx,cy,r+1,0,7);x.fillStyle=V.bg;x.fill();x.beginPath();x.arc(cx,cy,r,0,7);x.clip();
    if(i)x.drawImage(i,cx-r,cy-r,2*r,2*r);else{x.fillStyle=V.card;x.fillRect(cx-r,cy-r,2*r,2*r);scrivi(c.nome.split(/[ -]/).map(q=>q[0]).join('').slice(0,2),cx,cy+r*.3,`600 ${Math.round(r*.8)}px ${SANS}`,V.fg,'center')}x.restore()};
  const altri=ok.slice(1,9),F=await Promise.all([ok[0],...altri].map(o=>o.c.id=='faure'?null:img(IMG+o.c.id+'.webp')));
  x.fillStyle=V.bg;x.fillRect(0,0,W,H);['#3558d4','#fff','#e1000f'].forEach((c,i)=>{x.fillStyle=c;x.fillRect(i*W/3,0,W/3+1,12)});
  scrivi('PRESIDENZIALI FRANCESI 2027 · IL MIO TEST',M,78,`700 22px ${SANS}`,V.acc);scrivi('Con chi sono più d’accordo',M,148,`600 60px ${SERIF}`,V.fg);
  let y=196;righe(`Ho risposto a ${n} domande su 26${scelti.length?`. Per me contano di più: ${scelti.map(t=>minuscola(t.t)).join(', ')}`:''}.`,`400 24px ${SANS}`,W-2*M).forEach(l=>{scrivi(l,M,y,`400 24px ${SANS}`,V.mut);y+=32});
  const o=ok[0],y0=y+14,hh=300;x.fillStyle=V.card;x.beginPath();x.roundRect(M,y0,W-2*M,hh,14);x.fill();x.fillStyle=colore(o.c);x.fillRect(M,y0+20,6,hh-40);
  tondo(F[0],M+48+100,y0+hh/2,100,o.c);const X=M+330;
  scrivi('SONO PIÙ D’ACCORDO CON',X,y0+70,`700 20px ${SANS}`,V.mut);
  const nr=righe(o.c.nome,`600 48px ${SERIF}`,W-M-X-24);nr.slice(0,2).forEach((l,i)=>scrivi(l,X,y0+124+i*52,`600 48px ${SERIF}`,V.fg));let yy=y0+124+(Math.min(nr.length,2)-1)*52;
  scrivi(o.pc+'%',X,yy+92,`700 76px ${SANS}`,V.acc);x.font=`700 76px ${SANS}`;const pw=x.measureText(o.pc+'%').width;
  righe(`d’accordo su ${o.u} di ${o.det.length} domande${pari.length?` · a pari merito con ${pari.map(q=>cognome(q.c)).join(', ')}`:''}`,`400 22px ${SANS}`,W-M-X-pw-40).slice(0,3).forEach((l,i)=>scrivi(l,X+pw+18,yy+56+i*28,`400 22px ${SANS}`,V.mut));
  y=y0+hh+60;if(altri.length){scrivi('GLI ALTRI CANDIDATI',M,y,`700 20px ${SANS}`,V.mut);y+=22;
    const rh=Math.min(70,(H-170-y)/altri.length),bx=M+330,bw=W-M-110-bx;
    altri.forEach((q,i)=>{const cy=y+rh*i+rh/2;tondo(F[i+1],M+26,cy,24,q.c);scrivi(q.c.nome,M+66,cy+8,`600 25px ${SANS}`,V.fg);
      x.fillStyle=V.line;x.beginPath();x.roundRect(bx,cy-6,bw,12,6);x.fill();x.fillStyle=colore(q.c);x.beginPath();x.roundRect(bx,cy-6,Math.max(12,bw*q.pc/100),12,6);x.fill();
      scrivi(q.pc+'%',W-M,cy+10,`700 28px ${SANS}`,V.fg,'right')})}
  const f=`400 20px ${SANS}`;let yz=H-116;righe('Non è un consiglio di voto: il confronto riguarda 26 proposte e solo le posizioni dichiarate dai candidati dal 1° gennaio 2026.',f,W-2*M).forEach(l=>{scrivi(l,M,yz,f,V.mut);yz+=26});
  x.fillStyle=V.line;x.fillRect(M,H-78,W-2*M,1);scrivi('Fai anche tu il test',M,H-40,`600 23px ${SANS}`,V.fg);scrivi('angrisanidj.github.io/modello-francia/candidati.html#test',W-M,H-40,`400 21px ${SANS}`,V.mut,'right');
  return new Promise(ok=>cv.toBlob(ok,'image/png'))}
// la stessa griglia in un'immagine 1080x1350 per i social, disegnata nel browser con le foto della pagina
async function immagineGriglia(P,C,T){
  await document.fonts?.ready;const S=getComputedStyle(document.documentElement),v=k=>S.getPropertyValue(k).trim(),V={bg:v('--bg'),card:v('--card'),fg:v('--fg'),mut:v('--mut'),line:v('--line'),line2:v('--line2'),acc:v('--acc')},SERIF=v('--serif'),SANS=v('--sans');
  const W=1080,H=1350,M=72,cv=el('canvas'),x=cv.getContext('2d');cv.width=W;cv.height=H;
  const img=s=>new Promise(ok=>{const i=new Image;i.onload=()=>ok(i);i.onerror=()=>ok(null);i.src=s});
  const scrivi=(t,X,Y,f,c,al)=>{x.font=f;x.fillStyle=c;x.textAlign=al||'left';x.fillText(t,X,Y);x.textAlign='left'};
  const righe=(t,f,w)=>{x.font=f;const r=[];t.split(' ').forEach(p=>{const u=r.at(-1);if(u!=null&&x.measureText(u+' '+p).width<w)r[r.length-1]=u+' '+p;else r.push(p)});return r};
  const tondo=(i,cx,cy,r,col,c)=>{x.save();x.beginPath();x.arc(cx,cy,r+5,0,7);x.fillStyle=col;x.fill();x.beginPath();x.arc(cx,cy,r+1,0,7);x.fillStyle=V.bg;x.fill();x.beginPath();x.arc(cx,cy,r,0,7);x.clip();
    if(i)x.drawImage(i,cx-r,cy-r,2*r,2*r);else{x.fillStyle=V.card;x.fillRect(cx-r,cy-r,2*r,2*r);scrivi(c==TU?'Tu':c.nome.split(/[ -]/).map(q=>q[0]).join('').slice(0,2),cx,cy+6,`600 16px ${SANS}`,V.fg,'center')}x.restore()};
  const segno=(r,cx,cy,k)=>{x.beginPath();if(r=='si'){x.arc(cx,cy,k,0,7);x.fillStyle=V.acc;x.fill()}else if(r=='no'){x.arc(cx,cy,k-1.5,0,7);x.strokeStyle=V.acc;x.lineWidth=3;x.stroke()}else{x.fillStyle=V.line2;x.fillRect(cx-8,cy-1.5,16,3)}};
  if(MIE.vedi&&mieRisposte())C=[TU,...C];
  const F=await Promise.all(C.map(c=>c.id=='faure'||c==TU?null:img(IMG+c.id+'.webp'))),Q=T.domande,n=Q.length;
  x.fillStyle=V.bg;x.fillRect(0,0,W,H);['#3558d4','#fff','#e1000f'].forEach((c,i)=>{x.fillStyle=c;x.fillRect(i*W/3,0,W/3+1,12)});
  scrivi('PRESIDENZIALI 2027 · CHI PROPONE COSA',M,78,`700 22px ${SANS}`,V.acc);scrivi(T.t,M,150,`600 66px ${SERIF}`,V.fg);
  let lx=M;const ly=200;x.font=`400 24px ${SANS}`;[['si','Lo propone'],['no','Lo respinge'],['nd','Non si esprime']].forEach(([r,s])=>{segno(r,lx+12,ly-8,11);scrivi(s,lx+32,ly,`400 24px ${SANS}`,V.mut);x.font=`400 24px ${SANS}`;lx+=x.measureText(s).width+80});
  const X0=M+262,X1=W-M,w=(X1-X0)/n,y0=262,hT=118,h=(H-196-y0-hT)/C.length,fh=`600 ${n>6?17:19}px ${SANS}`;
  Q.forEach((d,i)=>{const cx=X0+w*i+w/2,r=d.breve.includes('\n')?d.breve.split('\n'):righe(d.breve,fh,w-8);r.forEach((l,j)=>scrivi(l,cx,y0+hT-14-(r.length-1-j)*(n>6?20:22),fh,V.fg,'center'))});
  x.fillStyle=V.line2;x.fillRect(M,y0+hT,W-2*M,1);
  C.forEach((c,k)=>{const y=y0+hT+h*k+h/2;if(k%2==0){x.fillStyle=V.card;x.fillRect(M-12,y-h/2,W-2*M+24,h)}
    tondo(F[k],M+20,y,Math.min(17,h/2-8),c==TU?V.acc:COL[c.id]?v(COL[c.id]):V.line2,c);scrivi(c.nome,M+48,y+7,`600 21px ${SANS}`,c==TU?V.acc:V.fg);
    Q.forEach((d,i)=>segno(c==TU?MIE.R[d.q]:P.risposte[c.id]?.[d.q]?.r,X0+w*i+w/2,y,11))});
  if(C[0]==TU){x.fillStyle=V.acc;x.fillRect(M-12,y0+hT+h-1,W-2*M+24,2)}
  const p=Q.findIndex((d,i)=>i&&d.q[0]!=Q[i-1].q[0]);if(p>0){x.fillStyle=V.line2;x.fillRect(X0+w*p,y0+20,1,hT-20+h*C.length)}
  const f=`400 21px ${SANS}`,fr=righe(`${C[0]==TU?'La prima riga riporta le mie risposte al test «Con chi sono più d’accordo». ':''}Proposte dichiarate dal ${lungo(P.dal)} in programmi, siti della campagna e interviste. Ogni risposta ha la sua fonte, nella pagina dei candidati. Aggiornato ${pre('al',lungo(P.aggiornato))}.`,f,W-2*M);let yy=H-112-(fr.length-1)*28;fr.forEach(l=>{scrivi(l,M,yy,f,V.mut);yy+=28});
  x.fillStyle=V.line;x.fillRect(M,H-78,W-2*M,1);scrivi('Il modello sulle presidenziali francesi',M,H-40,`600 23px ${SANS}`,V.fg);scrivi('angrisanidj.github.io/modello-francia',W-M,H-40,`400 23px ${SANS}`,V.mut,'right');
  return new Promise(ok=>cv.toBlob(ok,'image/png'))}
// Ritorno alla pagina principale: un pulsante fisso compare quando il link in alto esce dallo schermo. Se si arriva
// dalla pagina principale si torna indietro nella cronologia, cosi' si ritrova il punto da cui si era partiti.
(()=>{const b=$('indietro'),h=$('testa');if(!b||!h)return;b.hidden=false;
  const dalla=document.referrer&&new URL(document.referrer,location.href).origin==location.origin&&/\/(index\.html)?$/.test(new URL(document.referrer).pathname);
  [b,h].forEach(a=>a.addEventListener('click',e=>{if(dalla&&history.length>1){e.preventDefault();history.back()}}));
  if('IntersectionObserver' in window)new IntersectionObserver(([v])=>b.classList.toggle('vis',!v.isIntersecting)).observe(h);else b.classList.add('vis')})();
