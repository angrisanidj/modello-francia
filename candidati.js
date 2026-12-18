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
Promise.all([prendi('dati/candidati.json'),prendi('dati/pubblico.json').catch(()=>null)]).then(([D,J])=>{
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
  dateVoto(J?.calendario);
  $('stato').textContent=`${C.length} candidati. Ultima verifica delle candidature: ${lungo(D.controllo)}. Programmi verificati a partire ${pre('dal',lungo(C.map(c=>c.rivisto).filter(Boolean).sort()[0]))}.`+(J?` Media dei sondaggi e probabilità aggiornate ${pre('al',lungo(J.data))}, scenario «${J.scenari[J.riferimento]}».`:'');$('tutto').hidden=false;
  // un indirizzo con #candidato apre la sua scheda anche dalla vista per tema, e si rimette a posto quando arrivano i caratteri
  const vaiA=()=>{const id=decodeURIComponent(location.hash.slice(1));if(!id)return;if(vista!='c'&&C.some(c=>c.id==id)){vista='c';disegna()}document.getElementById(id)?.scrollIntoView({behavior:'instant'})};
  addEventListener('hashchange',()=>{if(vista!='c')vaiA()});vaiA();document.fonts?.ready.then(vaiA);
}).catch(async e=>{console.error(e);if(await riparti(e))return;$('stato').textContent='Impossibile caricare le schede dei candidati. Riprova tra poco.'});
// Ritorno alla pagina principale: un pulsante fisso compare quando il link in alto esce dallo schermo. Se si arriva
// dalla pagina principale si torna indietro nella cronologia, cosi' si ritrova il punto da cui si era partiti.
(()=>{const b=$('indietro'),h=$('testa');if(!b||!h)return;b.hidden=false;
  const dalla=document.referrer&&new URL(document.referrer,location.href).origin==location.origin&&/\/(index\.html)?$/.test(new URL(document.referrer).pathname);
  [b,h].forEach(a=>a.addEventListener('click',e=>{if(dalla&&history.length>1){e.preventDefault();history.back()}}));
  if('IntersectionObserver' in window)new IntersectionObserver(([v])=>b.classList.toggle('vis',!v.isIntersecting)).observe(h);else b.classList.add('vis')})();
