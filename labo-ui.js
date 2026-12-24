/* Laboratoire de simulation : interface. Les parties tournent dans des Web Workers, jamais dans la page. */
(()=>{'use strict';
const q=i=>document.getElementById(i),e=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const N=n=>Math.round(n).toLocaleString('fr-FR'),P=(v,d=1)=>(100*v).toFixed(d).replace('.',',')+'\u00a0%',PT=v=>(v>=0?'+':'−')+Math.abs(100*v).toFixed(1).replace('.',',')+'\u00a0pts';
const HK='bac_labo_hist';let hist=[];try{hist=JSON.parse(localStorage.getItem(HK))||[]}catch(x){}
let ref=null,cur=null,open='optimisee',run=null,imported=null,pending=null,live=null;
// ---- sauvegarde de reprise (IndexedDB)
const db=new Promise((ok)=>{try{const r=indexedDB.open('boite-a-chats-labo',1);r.onupgradeneeded=()=>r.result.createObjectStore('j');r.onsuccess=()=>ok(r.result);r.onerror=()=>ok(null)}catch(x){ok(null)}});
const tx=async(m,f)=>{const d=await db;if(!d)return null;return new Promise(ok=>{const t=d.transaction('j',m),r=f(t.objectStore('j'));t.oncomplete=()=>ok(r&&r.result);t.onerror=t.onabort=()=>ok(null)})};
const put=(k,v)=>tx('readwrite',s=>s.put(v,k)),get=k=>tx('readonly',s=>s.get(k)),wipe=()=>tx('readwrite',s=>s.clear());
const allJ=async()=>{const d=await db;if(!d)return{};return new Promise(ok=>{const o={},r=d.transaction('j').objectStore('j').openCursor();r.onsuccess=()=>{const c=r.result;if(c){o[c.key]=c.value;c.continue()}else ok(o)};r.onerror=()=>ok({})})};
// ---- données
const mydata=()=>imported||JSON.parse(dump());
const names=()=>LABO.readData(mydata()).names;
const has3=x=>(x.parties||[]).some(g=>g.joueurs.length===3);
const PH={calib:'Calibrage de tes adversaires',habits:'Mesure de leurs habitudes',eval:'Calcul',train:'Recherche des meilleurs réglages',sel:'Choix du meilleur réglage',val:'Validation des stratégies',rob:'Test de solidité'};
// ---- lancement
async function start(meta){
 if(run)return;live=null;const memo=meta.resume?await allJ():{};if(!meta.resume){await wipe();await put('meta',meta)}
 const nw=Math.max(1,Math.min(8,(navigator.hardwareConcurrency||2)-1)),W=[],Q=[],cb={};let n=0;
 run={stop:false,phase:'calib',done:0,all:1,t0:0,d0:0};
 const pump=()=>{if(run&&!run.stop)for(const w of W)if(!w.busy&&Q.length){w.busy=true;w.postMessage(Q.shift())}};
 const kill=()=>{W.forEach(w=>w.terminate());run=null};run.kill=kill;
 for(let i=0;i<nw;i++){const w=new Worker('labo-moteur.js?v=2');w.onmessage=m=>{w.busy=false;const f=cb[m.data.n];delete cb[m.data.n];f(m.data.r);pump()};w.onerror=()=>{kill();pending=meta;msg('Le calcul s\'est arrêté. Tu peux le reprendre.');draw()};W.push(w)}
 try{run.lock=await navigator.wakeLock.request('screen')}catch(x){}
 const exec=t=>memo[t.id]?Promise.resolve(memo[t.id]):new Promise(ok=>{const k=n++;cb[k]=r=>{put(t.id,r);if(run&&!run.t0){run.t0=Date.now();run.d0=run.done}ok(r)};Q.push({n:k,t});pump()});
 draw();let last=0;
 LABO.lab(meta.data,{exec,total:meta.total,seed:meta.seed,size:meta.size,onPhase:p=>{if(run){run.phase=p;tick()}},progress:(d,a,k,tot)=>{if(!run)return;run.done=d;run.all=a;if(tot)live=tot;if(Date.now()-last>250){last=Date.now();tick()}}})
 .then(async r=>{const pr=run;if(!pr)return;r.secondes=pr.t0?(Date.now()-pr.t0)/1000:0;r.noms=LABO.readData(meta.data).names;hist.unshift(r);hist=hist.slice(0,10);try{localStorage.setItem(HK,JSON.stringify(hist))}catch(x){}
  if(pr.lock)pr.lock.release().catch(()=>{});kill();pending=null;await wipe();cur=r;msg('Simulation terminée : '+N(r.parties)+' parties de validation jouées.');draw();render();draw()})
 .catch(x=>{if(run)kill();msg('Erreur pendant le calcul : '+x.message);draw()});
}
let note='';const msg=t=>{note=t;if(q('lmsg'))q('lmsg').textContent=t};
function tick(){if(!run||!q('lbar'))return;const f=run.done/run.all;q('lbar').style.width=100*f+'%';const s=run.t0?(Date.now()-run.t0)/1000:0,v=s>1?(run.done-run.d0)/s:0,left=v?(run.all-run.done)/v:0;
 q('lph').textContent=PH[run.phase]||'';q('lnum').textContent=`${N(run.done)} parties sur ${N(run.all)} (${P(f,0)})`+(v?`, ${N(v)} par seconde, encore ${left>90?Math.round(left/60)+' min':Math.max(1,Math.round(left))+' s'}`:'');
 q('lprog').setAttribute('aria-valuenow',Math.round(100*f));
 if(live&&q('llive')){const g=live[0][0];q('llive').innerHTML=g?`<p class="leg">En direct, ${N(g*live.length)} parties de validation :</p>`+bars(LABO.STRATS.map((s,j)=>{const m=LABO.summary(s,live[j],j);return m}),true):''}}
// ---- graphiques et tableaux
function bars(st,small){const a=st.slice().sort((x,y)=>y.taux-x.taux),mx=Math.max(.6,...a.map(s=>s.taux+.03)),b=st.find(s=>s.id==='actuelle');
 return `<div class="lch" style="--ref:${b?100*b.taux/mx:0}%">${a.map((s,i)=>`<button class="lb${i?'':' top'}" data-l="open" data-id="${s.id}"${small?' disabled':''} title="${e(s.nom)} : ${P(s.taux,2)} ± ${P(s.ic,2)}"><span class="ln1"><b>${e(s.nom)}</b><i>${P(s.taux)} <small>± ${P(s.ic,2)}</small></i></span><span class="ltr"><span class="lfi" style="width:${100*s.taux/mx}%"></span><span class="lci" style="left:${100*(s.taux-s.ic)/mx}%;width:${Math.max(.6,200*s.ic/mx)}%"></span></span></button>`).join('')}</div>`}
const rowT=(t,v)=>`<tr><th scope="row">${t}</th><td>${v}</td></tr>`;
function detail(s,nm){const g=s.parties,c=s.contOK+s.contKO,bl=s.bluffPasse+s.bluffVrai+s.bluffVu,A=e(nm[0]),B=e(nm[1]);
 return `<table class="ltb"><caption>${e(s.nom)}</caption>${rowT('Parties jouées',N(g))}${rowT('Victoires',N(s.victoires))}${rowT('Taux de victoire (95 %)',`${P(s.taux,2)} ± ${P(s.ic,2)}`)}${rowT('Défaites',N(g-s.victoires))}${rowT('Écart avec l\'ancienne',s.id==='actuelle'?'référence':`${PT(s.ecart)} ± ${(100*s.ecartIc).toFixed(2).replace('.',',')}`)}
 ${rowT('Manches gagnées',N(s.manches-s.manchesPerdues))}${rowT('Manches perdues (= vies perdues)',`${N(s.manchesPerdues)}, ${(s.manchesPerdues/g).toFixed(2).replace('.',',')} par partie`)}
 ${rowT('Contestations réussies',`${N(s.contOK)} (${P(s.contOK/c,0)})`)}${rowT('Contestations ratées',N(s.contKO))}
 ${rowT('Bluffs réussis',bl?`${N(s.bluffPasse+s.bluffVrai)} (${P((s.bluffPasse+s.bluffVrai)/bl,0)})`:'0')}${rowT('Bluffs détectés',N(s.bluffVu))}${rowT('Tours par partie',(s.tours/g).toFixed(1).replace('.',','))}
 ${rowT('Cartes montrées par partie',(s.preuves/g).toFixed(1).replace('.',','))}
 <tr class="sep"><th colspan="2">Contre ${A}</th></tr>${rowT(A+' gagne la partie',P(s.gagneA/g))}${rowT('Duels finaux gagnés',s.duelA?`${P(s.duelAg/s.duelA)} sur ${N(s.duelA)}`:'–')}${rowT('Tu contredis avec raison',P(s.monA_OK/(s.monA_OK+s.monA_KO||1)))}${rowT('Contradictions subies, dont justes',`${N(s.sonA_OK+s.sonA_KO)}, ${P(s.sonA_OK/(s.sonA_OK+s.sonA_KO||1))}`)}
 <tr class="sep"><th colspan="2">Contre ${B}</th></tr>${rowT(B+' gagne la partie',P(s.gagneB/g))}${rowT('Duels finaux gagnés',s.duelB?`${P(s.duelBg/s.duelB)} sur ${N(s.duelB)}`:'–')}${rowT('Tu contredis avec raison',P(s.monB_OK/(s.monB_OK+s.monB_KO||1)))}${rowT('Contradictions subies, dont justes',`${N(s.sonB_OK+s.sonB_KO)}, ${P(s.sonB_OK/(s.sonB_OK+s.sonB_KO||1))}`)}</table>`}
const fx=v=>String(Math.round(v*1000)/1000).replace('.',',');
const PD=[['m','Goût de la surenchère : 0 = contredit dès que c\'est mieux'],['mar','Seuil de contestation, à 3'],['mar2','Seuil de contestation, à 2'],['agg','Saut des annonces : 0 = petits sauts'],['trVM','Confiance dans les annonces vivants et morts (cartes en plus)'],['trB','Confiance dans les annonces de vides (cartes en plus)'],['w','Exploite les habitudes de contradiction : 0 à 1'],['rx','Montre des preuves si la chance est sous'],['bf','Fréquence de bluff, quand c\'est possible'],['bmin','Bluffe seulement si la chance d\'être vrai dépasse'],['nshow','Part des preuves utiles montrées'],['disc','Cartes échangées en premier : 0 = l\'état le plus rare en main, 1 = les vides, 2 = l\'état le plus fréquent'],['lr','Vitesse d\'apprentissage des habitudes : 0 à 1']];
const params=r=>`<table class="ltb">${PD.map((d,i)=>rowT(`${d[1]} <small>(${d[0]})</small>`,d[0]==='disc'?Math.floor(r.opti[i]):fx(r.opti[i]))).join('')}</table>`;
function verdict(r,nm){const a=r.strategies.slice().sort((x,y)=>y.taux-x.taux),t=a[0],c=r.strategies[0],R=r.rob;
 const sure=t.id==='actuelle'?'':t.ecart-t.ecartIc>0?`${PT(t.ecart)} par rapport à l'ancienne stratégie (± ${(100*t.ecartIc).toFixed(1).replace('.',',')})`:'écart trop petit pour être sûr';
 return `<div class="say"><strong>${e(t.nom)} : ${P(t.taux)} de victoires</strong>L'ancienne stratégie : ${P(c.taux)}. ${t.id==='actuelle'?'Aucune stratégie ne fait mieux.':'Avantage : '+sure+'.'}<br>${N(r.parties)} parties de validation réellement jouées, plus ${N(r.entrainement)} pour le calibrage et l'entraînement.</div>`}
function exploit(r,nm){const R=r.rob;if(!R)return'';const g=(i,j)=>R[i][j],o=g(0,1);
 const x=[['Ils croient tes annonces : quand tu annonces un état que tu n\'as pas, ils surenchérissent dedans',o.taux-g(0,4).taux],['Montrer des preuves et échanger ses mauvaises cartes',o.taux-g(0,5).taux],['Ils contredisent surtout les annonces risquées et laissent passer les sûres',o.taux-g(0,6).taux]];
 return `<h2>Ce qu'elle exploite</h2><p class="leg">Points de victoire perdus si on retire cette partie de la stratégie.</p><table class="ltb">${x.map(v=>rowT(v[0],PT(v[1]))).join('')}</table>
 <h2>Et si tes adversaires réagissent ?</h2><p class="leg">Écart avec l'ancienne stratégie, dans trois situations.</p><div class="lsc"><table class="ltb l3"><tr><th scope="col">Stratégie</th><th scope="col">Comme avant</th><th scope="col">Ils apprennent</th><th scope="col">Ils ne te croient jamais</th></tr>${[1,2,3,4].map(j=>`<tr><th scope="row">${e(g(0,j).nom)}</th>${[0,1,2].map(i=>`<td>${PT(g(i,j).ecart)}</td>`).join('')}</tr>`).join('')}</table></div><p class="leg">Marge d'erreur : environ ± ${(100*g(0,1).ecartIc).toFixed(1).replace('.',',')} pt.</p>`}
function model(r,nm){if(!r.check)return'';return `<details><summary>Les adversaires simulés ressemblent-ils aux vrais ?</summary>${r.check.map((c,i)=>{const d=c.reel;if(!d)return'';const f=(k,n,m)=>`<td>${n?P(k/n,0)+` <small>(${k}/${n})</small>`:'–'}</td><td>${P(m,0)}</td>`,nb=d.st[0]+d.st[1]+d.st[2],M=c.modele;
 return `<table class="ltb l3"><caption>${e(nm[i])}</caption><tr><th></th><th scope="col">Réel</th><th scope="col">Simulé</th></tr>${[['Contredit une annonce risquée',d.dbt[0],d.see[0],M.dbt[0]],['Contredit une annonce moyenne',d.dbt[1],d.see[1],M.dbt[1]],['Contredit une annonce sûre',d.dbt[2],d.see[2],M.dbt[2]],['Contredit avec raison',d.dok,d.dn,M.juste],['Ses annonces contredites étaient fausses',d.cf,d.cn,M.faux],['Annonce des vivants',d.st[0],nb,M.st[0]],['Annonce des morts',d.st[1],nb,M.st[1]],['Annonce des vides',d.st[2],nb,M.st[2]],['Fait des annonces risquées',d.risk[0],nb,M.risk[0]]].map(v=>`<tr><th scope="row">${v[0]}</th>${f(v[1],v[2],v[3])}</tr>`).join('')}</table>`}).join('')}</details>`}
const LIM=`<details><summary>Limites et règles simulées</summary><ul class="tips"><li>Les adversaires sont calibrés sur vos vraies parties, mais il y en a encore peu. La marge d'erreur affichée ne compte pas ce doute : le vrai gain peut être plus petit.</li><li>De vrais joueurs changent de tactique. Regarde le tableau « Et si tes adversaires réagissent ? ».</li><li>Règles jouées en entier : 52 cartes, 6 cartes puis une de moins par manche, plateau, surenchères, jokers Heisenberg, preuves, échanges limités à la pioche, contestations, vies, éliminations.</li><li>Les Physichats ne sont pas simulés : vous jouez sans, et l'appli n'a pas le texte de leurs pouvoirs.</li><li>Après une manche, le perdant commence. S'il est éliminé, c'est le joueur d'avant, comme dans vos parties enregistrées.</li><li>Les ${1} stratégies jouent avec les mêmes donnes et contre les mêmes adversaires. Les parties de validation n'ont jamais servi à l'entraînement.</li></ul></details>`.replace('Les 1 stratégies','Les 7 stratégies');
function draw(){const L=q('labo');if(!L||L.hidden)return;const nm=cur&&cur.noms?cur.noms:names(),x=mydata(),ok=has3(x),r=cur||ref;
 const list=[...hist.map((h,i)=>[i,h]),...(ref?[['ref',ref]]:[])];
 L.innerHTML=`<h2 style="margin-top:4px">Laboratoire de simulation</h2>
 ${run?`<div class="say other"><strong id="lph"></strong><span id="lnum"></span><div id="lprog" class="lpg" role="progressbar" aria-valuemin="0" aria-valuemax="100"><i id="lbar"></i></div><p class="leg">Garde cette page ouverte. Si elle se ferme, tu pourras reprendre.</p><button class="btn wide" data-l="pause">Mettre en pause</button><div id="llive"></div></div>`
 :`${pending?`<div class="say other"><strong>Une simulation est en pause</strong>${N(pending.total)} parties de validation prévues.<button class="btn main wide" data-l="resume">Reprendre</button><button class="btn wide" data-l="drop">Abandonner</button></div>`:''}`}
 <p class="leg" id="lmsg" role="status">${e(note)}</p>
 ${r?`${verdict(r,nm)}<h2>Classement des stratégies</h2><p class="leg">Taux de victoire à 3 joueurs. Trait clair : marge à 95 %. Ligne pointillée : l'ancienne stratégie. Touche une barre pour le détail.</p>${bars(r.strategies)}
 ${detail(r.strategies.find(s=>s.id===open)||r.strategies[0],nm)}
 <h2>Réglages de la stratégie optimisée</h2>${params(r)}${exploit(r,nm)}${model(r,nm)}${LIM}`:'<p>Aucun résultat pour le moment.</p>'}
 <h2>Relancer les simulations</h2><p class="leg">${ok?`Données utilisées : ${e(LABO.readData(x).names.join(' et '))}, ${x.parties.length} partie${x.parties.length>1?'s':''} enregistrée${x.parties.length>1?'s':''}${imported?' (fichier chargé)':''}.`:'Il n\'y a pas encore de partie à 3 dans cet appareil. Joue une partie, ou charge un export.'}</p>
 <div class="picks" role="group" aria-label="Nombre de parties">${[200000,500000,2000000].map(n=>`<button class="pick" data-l="size" data-n="${n}" aria-pressed="${n===size}">${n===2000000?'2 millions':N(n)}</button>`).join('')}</div>
 <label class="lsd">Graine (même graine = mêmes résultats)<input id="lseed" type="number" inputmode="numeric" min="1" max="99999999" value="${seed}"></label>
 <button class="btn main wide" data-l="go" ${run||!ok?'disabled':''}>Lancer les simulations</button><label class="btn wide lfile">Charger un export<input type="file" id="lfile" accept=".json,application/json"></label>
 <h2>Historique des expériences</h2>${list.length?list.map(([k,h])=>{const b=h.strategies.slice().sort((a,c)=>c.taux-a.taux)[0];return `<button class="seat" data-l="show" data-k="${k}" aria-pressed="${h===r}"><b>${k==='ref'?'Calcul de référence':new Date(h.date).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'})}</b><span>${e(b.nom)}, ${P(b.taux)}, ${N(h.parties)} parties, graine ${h.seed}</span><em>${h===r?'Affiché':'Voir'}</em></button>`}).join(''):'<p class="leg">Aucune expérience.</p>'}`;
 tick()}
let size=2000000,seed=777;
document.addEventListener('click',ev=>{const b=ev.target.closest('[data-l]');if(!b||b.disabled)return;const a=b.dataset.l;
 if(a==='tab'){const lab=b.dataset.t==='labo';q('labo').hidden=!lab;document.body.classList.toggle('inlab',lab);document.querySelectorAll('[data-l=tab]').forEach(t=>t.setAttribute('aria-pressed',t===b));draw();scrollTo(0,0);return}
 if(a==='open'){open=b.dataset.id;const y=scrollY;draw();scrollTo(0,y);return}
 if(a==='size'){seed=+q('lseed').value||seed;size=+b.dataset.n}
 if(a==='show'){cur=b.dataset.k==='ref'?null:hist[+b.dataset.k];if(b.dataset.k==='ref')cur=null;draw();scrollTo(0,0);return}
 if(a==='go'){seed=Math.max(1,Math.min(99999999,Math.floor(+q('lseed').value)||1));msg('');pending=null;start({total:size,seed,size:size<1e6?{calib:3000,gen:10,sel:800,rob:1000}:{},data:mydata()});return}
 if(a==='pause'&&run){const k=run.kill;k();get('meta').then(m=>{pending=m;msg('En pause. Rien n\'est perdu.');draw()});return}
 if(a==='resume'){const m=pending;pending=null;msg('');start(Object.assign({},m,{resume:true}));return}
 if(a==='drop'){pending=null;wipe()}
 const y=scrollY;draw();scrollTo(0,y)});
document.addEventListener('change',ev=>{if(ev.target.id==='lfile'){const f=ev.target.files[0];if(f)f.text().then(t=>{const x=JSON.parse(t);if(!has3(x))throw 0;LABO.readData(x);imported=x;msg('Export chargé pour le laboratoire. Tes profils ne changent pas.');draw()}).catch(()=>{msg('Ce fichier n\'est pas un export avec une partie à 3.');draw()})}if(ev.target.id==='lseed')seed=+ev.target.value||seed});
fetch('labo-reference.json',{cache:'no-cache'}).then(r=>r.json()).then(r=>{ref=r;draw()}).catch(()=>{});
get('meta').then(m=>{if(m&&!run){pending=m;draw()}});
if(/labo/.test(location.hash))document.querySelector('[data-t=labo]').click();
})();
