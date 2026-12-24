// pagina del test «Con chi sei più d'accordo?»: domande e posizioni da dati/posizioni.json, candidati da dati/candidati.json.
// Griglia, questionario e immagini stanno in posizioni.js (comune con la pagina dei candidati). Qui la riga «Le tue risposte» e' accesa da subito.
// sul computer le regole stanno in un riquadro accanto al titolo, aperto da subito; sul telefono restano chiuse
condividi('Con chi sei più d’accordo? Il test sulle presidenziali francesi 2027');
if(matchMedia('(min-width:900px)').matches)document.getElementById('regole').open=true;
Promise.all([prendi('dati/candidati.json'),prendi('dati/posizioni.json'),prendi('dati/pubblico.json').catch(()=>null)]).then(([D,P,J])=>{
  const C=D.candidati,A=J?.medie?.[J.riferimento]||{};
  TOT=P.temi.reduce((s,t)=>s+t.domande.length,0);document.querySelectorAll('.nq').forEach(e=>e.textContent=TOT);dateVoto(J?.calendario);
  MIE.vedi=true;$('gmiac').checked=true;
  // barra fissa in basso: quante domande sono state affrontate e, dalla quinta risposta, il pulsante che porta al risultato.
  // Compare solo mentre si scorrono le domande e sparisce quando il risultato e' sullo schermo. Nulla viene salvato.
  const barra=$('qbarra'),vai=$('qvai');
  MIE.avanza=(n,f)=>{$('qfatte').textContent=f;$('qriemp').style.width=(100*f/TOT)+'%';const pronto=n>=MINIMO;vai.disabled=!pronto;vai.classList.toggle('pieno',pronto);
    vai.textContent=pronto?'Vedi il risultato ↓':n?`Ancora ${quanti(MINIMO-n,'risposta','risposte')}`:`Risultato dopo ${MINIMO} risposte`;
    vai.title=pronto?'':'Il risultato compare dopo almeno cinque risposte (sì o no)'};
  vai.onclick=()=>{const r=$('qris');r.scrollIntoView({block:'start'});r.focus({preventScroll:true})};
  // chi puo' arrivare al ballottaggio secondo la previsione ufficiale (scenario di riferimento, con la correzione): almeno una simulazione su 100, come nella home;
  // in fase 3 i due qualificati; senza previsioni (fase 0 o file non letto) nessuna scelta e tutti i candidati
  const B=(()=>{if(!J?.fase)return null;if(J.fase==3){const b=Object.values(J.ballottaggio||{})[0]?.[0];return b?{ids:new Set([b.a,b.b]),fase:3,data:J.data}:null}
    const p=J.previsioni?.[J.riferimento+'/'+J.rn];return p?.length?{ids:new Set(p.filter(x=>x.passa>=1).map(x=>x.id)),fase:J.fase,data:J.data}:null})();
  griglie(P,[...C].sort((a,b)=>(A[b.id]??-1)-(A[a.id]??-1)||cognome(a).localeCompare(cognome(b),'it')));questionario(P,C,B);
  if('IntersectionObserver' in window){let dentro=false,fine=false;const mostra=()=>{const v=dentro&&!fine;barra.classList.toggle('vis',v);document.body.classList.toggle('qconbarra',v)};
    new IntersectionObserver(([e])=>{dentro=e.isIntersecting;mostra()},{rootMargin:'0px 0px -35% 0px'}).observe($('qdom'));
    new IntersectionObserver(([e])=>{fine=e.isIntersecting;mostra()},{rootMargin:'0px 0px -25% 0px'}).observe($('qris'))}
  $('stato').textContent=`${quanti(C.length,'candidato','candidati')}, ${quanti(TOT,'domanda','domande')}. Posizioni verificate ${pre('al',lungo(P.aggiornato))}.`;
  const vaiA=()=>{const id=decodeURIComponent(location.hash.slice(1));if(!id)return;if(id=='posizioni'||id=='griglia')$('griglia').open=true;if(id=='regole'||id=='fonti')$(id).open=true;document.getElementById(id)?.scrollIntoView({behavior:'instant'})};
  addEventListener('hashchange',vaiA);vaiA();document.fonts?.ready.then(vaiA);
}).catch(async e=>{console.error(e);if(await riparti(e))return;$('stato').textContent='Impossibile caricare il test. Riprova tra poco.'});
