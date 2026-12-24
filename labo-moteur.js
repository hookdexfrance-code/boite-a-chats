/* Boîte à Chats : moteur de simulation à 3 joueurs. Même code dans le navigateur (Web Worker) et dans Node. */
(function(root){'use strict';
const TOT=[20,20,8,4],NB=65,BS=new Int8Array(NB),BK=new Int8Array(NB);
{let q=0;for(let k=1;k<=26;k++){BS[q]=0;BK[q++]=k;BS[q]=1;BK[q++]=k;if(k%2===0){BS[q]=2;BK[q++]=k/2}}}
// ---- chances exactes (loi hypergéométrique), calculées une fois
const DU=53,DK=33,DH=19,DX=20,T=new Float64Array(DU*DK*DH*DX);
{const lf=[0];for(let i=1;i<60;i++)lf[i]=lf[i-1]+Math.log(i);const C=(n,k)=>k<0||k>n?0:Math.exp(lf[n]-lf[k]-lf[n-k]);
 for(let u=1;u<DU;u++)for(let K=0;K<DK&&K<=u;K++)for(let H=1;H<DH&&H<=u;H++){let s=0;for(let k=H;k>=0;k--){s+=C(K,k)*C(u-K,H-k)/C(u,H);T[((u*DK+K)*DH+H)*DX+k]=Math.min(1,s)}}}
function tail(u,K,H,k){if(k<=0)return 1;if(H<=0||u<=0||K<=0)return 0;const a=Math.floor(k),f=k-a,b=((u*DK+K)*DH+H)*DX;
 const x=a<=0?1:a>H?0:T[b+a];if(f===0)return x;const y=a+1>H?0:T[b+a+1];return x*(1-f)+y*f}
// ---- hasard reproductible
function Rng(a,b,c){let s0=(a^0x9E3779B9)>>>0,s1=(b^0x243F6A88)>>>0,s2=(c^0xB7E15162)>>>0,s3=1;
 const f=()=>{const t=(((s0+s1)|0)+s3)|0;s3=(s3+1)|0;s0=s1^(s1>>>9);s1=(s2+(s2<<3))|0;s2=(s2<<21)|(s2>>>11);s2=(s2+t)|0;return(t>>>0)/4294967296};
 for(let i=0;i<14;i++)f();return f}
// ---- appli actuelle (version 8), recopiée telle quelle
const LT=[[.652,.296,.19,.149,.079,.023,.005,.001,.001,.001],[.829,.569,.416,.362,.222,.104,.029,.011,.005,.001],[.96,.89,.804,.753,.566,.374,.126,.057,.039,.005]];
const SET=[[[.25,.33,.35,.83,.35],[.25,.33,.35,.83,.8],[.46,.19,.69,.61,9]],[[.31,.17,.56,.72,.15],[.45,.09,.37,.77,.55],[.29,.22,.56,.79,9]]],BT=[.54,.51,.34];
const kind=y=>y[0]>.6?0:y[2]>.6?2:1;
// ---- paramètres d'une stratégie
const PN=['m','mar','mar2','agg','trVM','trB','w','rx','bf','bmin','nshow','disc','lr'];
const LO=[0,-.4,-.4,-.1,0,0,0,0,0,.05,0,0,0],HI=[1,.4,.4,.8,1.3,1.3,1,1.05,1,.95,1,2.99,1];
const STRATS=[
 {id:'actuelle',nom:'Ancienne (version 8)',app:true},
 {id:'prudente',nom:'Prudente',p:[.1,0,0,0,.3,.15,0,.9,0,.9,1,0,0]},
 {id:'agressive',nom:'Agressive',p:[.7,0,0,.45,.6,.6,0,.5,.5,.25,1,0,0]},
 {id:'probabiliste',nom:'Probabiliste',p:[0,0,0,0,0,0,0,.8,0,.9,1,0,0]},
 {id:'hybride',nom:'Hybride',p:[.35,0,0,.1,.35,.25,.5,.8,.2,.7,1,0,0]},
 {id:'adaptative',nom:'Adaptative',p:[0,0,0,.05,.4,.3,1,.8,0,.9,1,0,1]},
 {id:'optimisee',nom:'Optimisée',p:null}];
// ---- compteurs de mes résultats
const F=['parties','victoires','manches','manchesPerdues','contOK','contKO','bluffPasse','bluffVrai','bluffVu','tours','gagneA','gagneB','monA_OK','monA_KO','monB_OK','monB_KO','sonA_OK','sonA_KO','sonB_OK','sonB_KO','duelA','duelAg','duelB','duelBg','annonces','preuves','echanges','s1','s2','d1','d2','series'];
const I={};F.forEach((n,i)=>I[n]=i);
const newObs=()=>({see:[0,0,0],dbt:[0,0,0],risk:[0,0,0],st:[0,0,0],dn:0,dok:0,cn:0,cf:0,bn:new Array(10).fill(0),bd:new Array(10).fill(0)});
const zone=p=>p<.35?0:p<.65?1:2;
// ---- une partie complète. me = place 0, adversaires places 1 et 2
const h=new Int32Array(12),dc=new Int32Array(12),pub=new Int32Array(4),hid=new Int32Array(3),last=new Int32Array(3),deck=new Int8Array(52),sup=new Float64Array(3),life=new Int32Array(3),isBl=[0];
let U_,H_,tot;const base=new Int32Array(3),KK=new Int32Array(3);
function view(p){const o=p*4;U_=52-pub[0]-pub[1]-pub[2]-pub[3];H_=0;for(let i=0;i<3;i++)if(i!==p&&life[i]>0)H_+=hid[i];
 for(let c=0;c<4;c++)U_-=h[o+c]+dc[o+c];for(let s=0;s<3;s++){base[s]=h[o+s]+h[o+3]+pub[s]+pub[3];KK[s]=TOT[s]+4-base[s]-dc[o+s]-dc[o+3]}}
const pr=(b,x)=>tail(U_,KK[BS[b]],H_,BK[b]-base[BS[b]]-x);
function pubP(b,add){const s=BS[b],o=pub[s]+pub[3]+add,t=pub[0]+pub[1]+pub[2]+pub[3]+add;let H=0;for(let i=0;i<3;i++)if(life[i]>0)H+=hid[i];return tail(52-t,TOT[s]+4-o,H-add,BK[b]-o)}
function game(G){ // G:{seed,gi,vies,strat,ty,tb,D,opp:[,A,B],st,obs}
 const st=G.st,obs=G.obs,R=Rng(G.seed,G.gi,77),S=G.strat;let na=3,hs=6,start=G.gi%3,round=0;life.fill(G.vies);if(st)st[I.parties]++;
 while(na>1){
  const Q=Rng(G.seed,G.gi*16+round,5);round++;
  for(let i=0;i<52;i++)deck[i]=i<20?0:i<40?1:i<48?2:3;
  h.fill(0);dc.fill(0);pub.fill(0);hid.fill(0);last.fill(-1);tot=na*hs;
  for(let i=51;i>0;i--){const j=Math.floor(Q()*(i+1)),t=deck[i];deck[i]=deck[j];deck[j]=t}
  let dp=0;for(let i=0;i<3;i++)if(life[i]>0){for(let j=0;j<hs;j++)h[i*4+deck[dp++]]++;hid[i]=hs}
  const meIn=life[0]>0;if(st&&meIn)st[I.manches]++;
  let cur=-1,who=-1,p=start,lastPub=0,myBluff=0,anyBl=false,loser;
  for(;;){
   if(st)st[I.tours]++;
   const o=p*4;view(p);let best=-1,bp=0,doubt=false,bluff=false,nsh=-1,disc=0;
   let nx=(p+1)%3;while(life[nx]<=0)nx=(nx+1)%3;
   sup[0]=sup[1]=sup[2]=0;
   if(p===0&&S.app){ // ---- conseil de l'appli
    const two=na===2,w=[0,0,0];let n=0;for(let i=1;i<3;i++)if(life[i]>0){n++;const y=G.ty[i],k=kind(y);for(let t=0;t<3;t++)w[t]+=two?+(t===k):y[t]}
    const z=SET[two?0:1],tn=c=>(w[0]*z[0][c]+w[1]*z[1][c]+w[2]*z[2][c])/n,m=tn(0),ag=tn(1),tr=tn(2),safe=tn(3);
    for(let i=1;i<3;i++)if(life[i]>0&&last[i]>=0){const s=last[i];sup[s]+=tr*(two?1:Math.max(.2,Math.min(1.2,(G.tb.y[s]+15*BT[s])/(G.tb.n[s]+15)/BT[s])))}
    let bv=-9;for(let b=cur+1;b<NB;b++){if(BK[b]>tot)continue;const q=pr(b,sup[BS[b]]),v=q+ag*(b-cur)/65;if(v>bv&&pr(b,0)>0){bv=v;best=b;bp=q}}
    const pc=cur<0?1:pr(cur,sup[BS[cur]]);doubt=cur>=0&&(pr(cur,0)<=0||best<0||1-pc>bp+m*(1-bp));
    const min=z[kind(G.ty[nx])][4];
    const roll=R();if(!doubt&&min<=1&&roll<.5){let v0=-9,c=-1;for(let b=cur+1;b<NB;b++){const s=BS[b];if(BK[b]>tot||s===BS[best]||h[s])continue;const q=pr(b,0);if(q<min)continue;const v=q+ag*(b-cur)/65;if(v>v0){v0=v;c=b}}if(c>=0){best=c;bluff=true}}
    if(!doubt){const s=BS[best],raw=pr(best,0);const bl=bluff||(h[s]===0&&raw<1-1e-9);nsh=!bl&&raw<safe?Math.min(h[s]+h[3],hid[0]-h[s]-h[3]):0}
    if(G.trace)G.trace({hand:[...h.slice(0,4)],table:[...pub],disc:[...dc.slice(0,4)],cur,last:[...last],life:[...life],hs,roll,ty:JSON.parse(JSON.stringify(G.ty)),tb:JSON.parse(JSON.stringify(G.tb)),hid:[...hid],all:[...h],allDisc:[...dc],dp,deck:[...deck],out:{doubt,best,bluff,nsh}});
   }else if(p===0){ // ---- stratégies à paramètres
    const a=S.p,ag=a[3],w=a[6];for(let i=1;i<3;i++)if(life[i]>0&&last[i]>=0)sup[last[i]]+=last[i]===2?a[5]:a[4];
    const D=G.D[nx];disc=Math.floor(a[11]);
    const plan=(s,raw)=>raw<a[7]?Math.round(a[10]*Math.min(h[s]+h[3],hid[0]-h[s]-h[3])):0;
    const surv=(b,q)=>{if(w===0)return 0;const add=h[BS[b]]===0?0:plan(BS[b],pr(b,0)),z=Math.min(9,Math.floor(pubP(b,add)*10));return 1-D[z]*(1-q)};
    let bv=-9,bs=0;for(let b=cur+1;b<NB;b++){if(BK[b]>tot)continue;const q=pr(b,sup[BS[b]]);if(q<=0&&best>=0)continue;const sv=surv(b,q),v=(1-w)*q+w*sv+ag*(b-cur)/65;if(v>bv){bv=v;best=b;bp=q;bs=sv}}
    if(cur>=0){const pc=pr(cur,sup[BS[cur]]);doubt=best<0||1-pc>(1-w)*(bp+a[0]*(1-bp))+w*bs-(na===2?a[2]:a[1])}
    if(!doubt&&a[8]>0&&(G.roll=R())<a[8]){let v0=-9,c=-1;for(let b=cur+1;b<NB;b++){const s=BS[b];if(BK[b]>tot||s===BS[best]||h[s])continue;const q=pr(b,0);if(q<a[9])continue;const v=(1-w)*q+w*surv(b,q)+ag*(b-cur)/65;if(v>v0){v0=v;c=b}}if(c>=0){best=c;bluff=true}}
    if(!doubt)nsh=bluff||h[BS[best]]===0?0:plan(BS[best],pr(best,0));
    if(G.trace)G.trace({hand:[...h.slice(0,4)],table:[...pub],disc:[...dc.slice(0,4)],cur,last:[...last],life:[...life],hs,D:[null,[...G.D[1]],[...G.D[2]]],nx,out:{doubt,best,bluff,nsh}});
   }else{ // ---- adversaire calibré : [m,agg,confiance,bruit,bluff,minBluff,preuve,suit,biaisVides]
    const a=G.opp[p];for(let i=0;i<3;i++)if(i!==p&&life[i]>0&&last[i]>=0)sup[last[i]]+=i===0?a[2]*G.tm[p]:a[2];
    let bv=-9;for(let b=cur+1;b<NB;b++){if(BK[b]>tot)continue;let q=pr(b,sup[BS[b]]);if(q>0&&q<1)q=Math.min(1,Math.max(0,q+(BS[b]===2?a[8]:0)+a[3]*(R()+R()+R()-1.5)*2));const v=q+a[1]*(b-cur)/65;if(v>bv){bv=v;best=b;bp=q}}
    if(cur>=0){let pc=pr(cur,sup[BS[cur]]);if(pc>0&&pc<1)pc=Math.min(1,Math.max(0,pc+(BS[cur]===2?a[8]:0)+a[3]*(R()+R()+R()-1.5)*2));doubt=best<0||1-pc>bp+a[0]*(1-bp)}
    if(!doubt){
     if(cur>=0&&R()<a[7]){let c=cur+1;while(c<NB&&BS[c]!==BS[cur])c++;if(c<NB&&BK[c]<=tot&&pr(c,sup[BS[c]])>.12){best=c;bp=pr(c,sup[BS[c]])}}
     if(R()<a[4]){let v0=-9,c=-1;for(let b=cur+1;b<NB;b++){const s=BS[b];if(BK[b]>tot||s===BS[best]||h[o+s]>1)continue;const q=pr(b,0);if(q<a[5])continue;const v=q+a[1]*(b-cur)/65;if(v>v0){v0=v;c=b}}if(c>=0){best=c;bluff=true}}
     const s=BS[best];nsh=!bluff&&bp<a[6]?Math.min(h[o+s]+h[o+3],hid[p]-h[o+s]-h[o+3]):0}
   }
   // ---- observation des adversaires
   if(p>0&&cur>=0){const z=Math.min(9,Math.floor(pubP(cur,0)*10));
    if(G.ty){const y=G.ty[p];let q=0;for(let t=0;t<3;t++){y[t]=Math.max(.01,y[t]*(doubt?LT[t][z]:1-LT[t][z]));q+=y[t]}for(let t=0;t<3;t++)y[t]/=q}
    if(G.learn)G.learn(p,z,doubt);
    if(obs){const O=obs[p],z3=zone(lastPub);O.see[z3]++;O.bn[z]++;if(doubt){O.dbt[z3]++;O.bd[z]++}}}
   if(doubt){ // ---- on révèle tout et on compte
    const s=BS[cur];let c=pub[s]+pub[3];for(let i=0;i<3;i++)if(life[i]>0)c+=h[i*4+s]+h[i*4+3];
    const ok=c>=BK[cur];loser=ok?p:who;if(G.tb){G.tb.n[s]++;if(ok)G.tb.y[s]++}
    if(obs){if(p>0){obs[p].dn++;if(!ok)obs[p].dok++}if(who>0){obs[who].cn++;if(!ok)obs[who].cf++}}
    if(st){if(p===0){st[ok?I.contKO:I.contOK]++;st[(who===1?I.monA_OK:I.monB_OK)+(ok?1:0)]++}
     if(who===0){st[(p===1?I.sonA_OK:I.sonB_OK)+(ok?1:0)]++;if(myBluff)st[ok?I.bluffVrai:I.bluffVu]++}
     if(loser===0)st[I.manchesPerdues]++}
    break}
   if(st&&who===0&&myBluff)st[I.bluffPasse]++;
   const s=BS[best];lastPub=pubP(best,0);
   if(obs&&p>0){obs[p].risk[zone(lastPub)]++;obs[p].st[s]++}
   if(p===0){myBluff=h[s]===0&&pr(best,0)<1-1e-9?1:0;if(myBluff)anyBl=true;if(st)st[I.annonces]++}
   cur=best;who=p;last[p]=s;
   // ---- preuves puis échange (jamais plus que de cartes montrées, ni que la pioche)
   if(nsh>0){let sw=Math.min(nsh,hid[p]-h[o+s]-h[o+3],52-dp);
    for(let j=0;j<nsh;j++){const c=h[o+s]?s:3;h[o+c]--;pub[c]++;hid[p]--}
    for(let j=0;j<sw;j++){let c=-1;for(let x=0;x<3;x++){if(x===s||!h[o+x])continue;if(c<0||(disc===0?h[o+x]<h[o+c]:disc===1?x===2:h[o+x]>h[o+c]))c=x}h[o+c]--;dc[o+c]++}
    for(let j=0;j<sw;j++)h[o+deck[dp++]]++;
    if(st&&p===0){st[I.preuves]+=nsh;st[I.echanges]+=sw}}
   p=nx;
  }
  const two=na===2,oth=two?(life[1]>0?1:2):0,duel=two&&life[0]>0;
  life[loser]--;hs=Math.max(1,hs-1);if(G.sc===1&&meIn)for(let i=1;i<3;i++)G.tm[i]=anyBl?G.tm[i]*.75:Math.min(1,G.tm[i]*1.15+.02);
  if(life[loser]>0)start=loser;else{na--;start=(loser+2)%3;while(life[start]<=0)start=(start+2)%3; // règle vue dans vos parties : le joueur d'avant commence
   if(na===1&&st&&duel){st[oth===1?I.duelA:I.duelB]++;if(loser!==0)st[oth===1?I.duelAg:I.duelBg]++}}
 }
 const win=life[0]>0?0:life[1]>0?1:2;if(st){if(win===0)st[I.victoires]++;else st[win===1?I.gagneA:I.gagneB]++}
 return win}
// ---- série de parties contre les mêmes personnes
function serie(ctx,S,opp,seed,ng,st,obs,sc=0){
 const ty=[null,ctx.types[0].slice(),ctx.types[1].slice()],tb={y:ctx.table.y.slice(),n:ctx.table.n.slice()},lr=S.p?S.p[12]:0,n0=5+95*(1-lr);
 const D0=ctx.D,N=[null,new Array(10).fill(0),new Array(10).fill(0)],X=[null,new Array(10).fill(0),new Array(10).fill(0)],D=[null,D0[0].slice(),D0[1].slice()];
 const learn=S.p&&lr>.02?(p,z,d)=>{N[p][z]++;if(d)X[p][z]++;D[p][z]=(n0*D0[p-1][z]+X[p][z])/(n0+N[p][z])}:null;
 let w=0;const G={seed,gi:0,vies:ctx.vies,strat:S,ty,tb,D,learn,opp:[null,opp[0],opp[1]],st,obs,sc,tm:sc===2?[0,0,0]:[1,1,1]};
 for(let g=0;g<ng;g++){G.gi=g;if(game(G)===0)w++}
 return w}
// ---- tirage a priori d'un adversaire
function prior(R){return[R()*.9,-.05+.6*R(),1.2*R(),.01+.17*R(),R()<.4?0:.6*R(),.1+.8*R(),R()<.6?0:.9*R(),R()<.35?0:R(),-.05+.3*R()]}
const D_=[.8,.7,.6,.5,.35,.2,.1,.04,.02,.01];
// ---- tâches (exécutées dans les workers)
function run(t){const ctx=t.ctx;
 if(t.k==='calib'){const out=[];for(let i=t.a;i<t.b;i++){const R=Rng(t.seed,i,3),A=prior(R),B=prior(R),obs=[null,newObs(),newObs()];
   for(let s=0;s<t.ng/5;s++)serie(ctx,STRATS[0],[A,B],(t.seed^0x5555)+i*1000+s,5,null,obs);
   out.push([like(obs[1],ctx.data[0]),like(obs[2],ctx.data[1])])}return out}
 if(t.k==='habits'){const obs=[null,newObs(),newObs()];for(let i=t.a;i<t.b;i++)serie(ctx,STRATS[0],[ctx.postA[i%ctx.postA.length],ctx.postB[(i*7)%ctx.postB.length]],t.seed+i,10,null,obs);return[obs[1],obs[2]]}
 const res=t.S.map(()=>new Array(F.length).fill(0)),pa=ctx.postA,pb=ctx.postB;
 for(let i=t.a;i<t.b;i++){const R=Rng(t.seed,i,9);const opp=[pa[Math.floor(R()*pa.length)],pb[Math.floor(R()*pb.length)]];let w0=0;
  for(let j=0;j<t.S.length;j++){const st=res[j],w=serie(ctx,t.S[j],opp,(t.seed*7919+i)|0,t.ng,st,null,t.sc||0);if(j===0)w0=w;const d=w-w0;st[I.s1]+=w;st[I.s2]+=w*w;st[I.d1]+=d;st[I.d2]+=d*d;st[I.series]++}}
 return res}
// ---- vraisemblance des vraies statistiques
const L=(k,n,a,b)=>{const r=(a+.5)/(b+1);return k*Math.log(r)+(n-k)*Math.log(1-r)};
function like(o,d){let l=0;for(let z=0;z<3;z++)l+=L(d.dbt[z],d.see[z],o.dbt[z],o.see[z]);const sd=o.dbt[0]+o.dbt[1]+o.dbt[2],ss=o.see[0]+o.see[1]+o.see[2],nb=o.st[0]+o.st[1]+o.st[2];
 l+=L(d.oldD,d.oldN,sd,ss)+L(d.dok,d.dn,o.dok,o.dn)+L(d.cf,d.cn,o.cf,o.cn);
 for(let z=0;z<3;z++)l+=d.risk[z]*Math.log((o.risk[z]+.5)/(nb+1.5))+d.st[z]*Math.log((o.st[z]+.5)/(nb+1.5));return l}
// ---- lecture de l'export
function readData(x){const gs=(x.parties||[]).filter(g=>g.joueurs.length===3),g=gs[gs.length-1],pf=x.profils||[];
 const names=g?g.joueurs.slice(1):pf.slice(0,2).map(p=>p.prenom);while(names.length<2)names.push('Adversaire '+(names.length+1));
 const z=o=>o?[o.risquee,o.moyenne,o.sure]:[0,0,0],sum=a=>a.reduce((p,q)=>p+q,0);
 const one=n=>{const p=pf.find(q=>q.prenom.toLowerCase()===n.toLowerCase());if(!p)return{see:[0,0,0],dbt:[0,0,0],risk:[0,0,0],st:[0,0,0],oldN:0,oldD:0,dn:0,dok:0,cn:0,cf:0,ty:[.25,.5,.25]};
  const d=p.detail||{},see=z(d.annonces_vues),dbt=z(d.a_contredit),t=[p.credule,p.normal,p.mefiant].map(v=>Math.max(1,v)),q=sum(t);
  return{see,dbt,risk:z(d.ses_annonces),st:[d.vivants||0,d.morts||0,d.vides||0],oldN:Math.max(0,p.tours_observes-sum(see)),oldD:Math.max(0,p.a_contredit-sum(dbt)),dn:p.a_contredit,dok:p.contredit_avec_raison,cn:p.annonces_contredites,cf:p.annonces_fausses,ty:t.map(v=>v/q)}};
 const table={y:[0,0,0],n:[0,0,0]};(x.parties||[]).forEach(g=>g.manches.forEach(m=>{const t=m.tours[m.tours.length-1];if(m.annonce_vraie==null||!t||!t.contredit)return;const s=/vivant/.test(t.contredit)?0:/mort/.test(t.contredit)?1:2;table.n[s]++;if(m.annonce_vraie)table.y[s]++}));
 const data=names.map(one);return{names,data,types:data.map(d=>d.ty),table,vies:g?g.vies:2}}
// ---- chef d'orchestre : calibrage, entraînement, validation. exec(tâche) rend une promesse ; tout est rejouable
const SIZE={calib:4000,calibG:100,pop:48,gen:14,tr:200,sel:1500,rob:2000};
async function lab(x,opt){const{exec,progress,seed=20261224,total=2000000,onPhase=()=>{}}=opt,rd=readData(x),sz=Object.assign({},SIZE,opt.size);
 const ctx={data:rd.data,types:rd.types,table:rd.table,vies:rd.vies,D:[D_,D_],postA:null,postB:null};
 const nVal=Math.ceil(total/(STRATS.length*10*100))*100,G={calib:sz.calib*sz.calibG,habits:12000*2,train:sz.pop*sz.gen*sz.tr*10,sel:9*sz.sel*10,val:nVal*10*STRATS.length,rob:sz.rob*10*17};
 const all=Object.values(G).reduce((a,b)=>a+b);let done=0;const go=async(tasks)=>Promise.all(tasks.map(async t=>{const r=await exec(t);done+=t.games;progress(done,all,t.k);return r}));
 const cut=(n,c,f)=>{const o=[];for(let a=0;a<n;a+=c)o.push(f(a,Math.min(n,a+c)));return o};
 // 1. calibrage sur les vraies données
 onPhase('calib');const lk=(await go(cut(sz.calib,50,(a,b)=>({k:'calib',id:'c'+a,ctx,seed,a,b,ng:sz.calibG,games:(b-a)*sz.calibG})))).flat();
 const cand=[];for(let i=0;i<sz.calib;i++){const R=Rng(seed,i,3);cand.push([prior(R),prior(R)])}
 const post=(c)=>{const mx=Math.max(...lk.map(l=>l[c])),w=lk.map(l=>Math.exp(l[c]-mx)),S=w.reduce((a,b)=>a+b),R=Rng(seed,c,21),out=[];const u0=R();let k=0,acc=w[0]/S;for(let j=0;j<120;j++){const u=(j+u0)/120;while(acc<u&&k<w.length-1)acc+=w[++k]/S;out.push(cand[k][c])}
  for(let j=119;j>0;j--){const q=Math.floor(R()*(j+1));[out[j],out[q]]=[out[q],out[j]]}return{out,ess:S*S/w.reduce((a,b)=>a+b*b,0)}};
 const A=post(0),B=post(1);const half=(o,v)=>o.filter((_,i)=>(i%2===1)===v);
 const cT=Object.assign({},ctx,{postA:half(A.out,false),postB:half(B.out,false)}),cV=Object.assign({},ctx,{postA:half(A.out,true),postB:half(B.out,true)});
 const addO=(a,b)=>{for(const k in a)if(Array.isArray(a[k]))a[k]=a[k].map((v,i)=>v+b[k][i]);else a[k]+=b[k];return a};
 const hab=(await go(cut(1200,100,(a,b)=>({k:'habits',id:'h'+a,ctx:cT,seed:seed+11,a,b,games:(b-a)*10})))).reduce((a,b)=>[addO(a[0],b[0]),addO(a[1],b[1])]);
 const chk=(await go(cut(1200,100,(a,b)=>({k:'habits',id:'k'+a,ctx:cV,seed:seed+12,a,b,games:(b-a)*10})))).reduce((a,b)=>[addO(a[0],b[0]),addO(a[1],b[1])]);
 const D=hab.map(o=>o.bn.map((n,i)=>(o.bd[i]+5*D_[i])/(n+5)));cT.D=D;cV.D=D;
 // 2. entraînement : évolution des paramètres (entropie croisée), graines et adversaires réservés à l'entraînement
 onPhase('train');const R=Rng(seed,1,55),gs=()=>Math.sqrt(-2*Math.log(R()+1e-12))*Math.cos(6.283185307*R());
 let mu=STRATS[4].p.map((v,i)=>(v+STRATS[5].p[i])/2),sd=LO.map((l,i)=>(HI[i]-l)*.3),hall=[];const hist=[];
 for(let g=0;g<sz.gen;g++){const pop=[];if(g===0)for(const j of[1,2,3,4,5])pop.push(STRATS[j].p.slice());while(pop.length<sz.pop)pop.push(mu.map((v,i)=>Math.min(HI[i],Math.max(LO[i],v+sd[i]*gs()))));
  const sc=await go(pop.map((p,i)=>({k:'eval',id:'t'+g+'_'+i,ctx:cT,seed:seed+100+g,S:[{p}],a:0,b:sz.tr,ng:10,games:sz.tr*10})));
  const rk=pop.map((p,i)=>({p,s:sc[i][0][I.victoires]/(sz.tr*10)})).sort((a,b)=>b.s-a.s),el=rk.slice(0,12);
  const m2=mu.map((_,i)=>el.reduce((a,e)=>a+e.p[i],0)/12),s2=mu.map((_,i)=>Math.sqrt(el.reduce((a,e)=>a+(e.p[i]-m2[i])**2,0)/12));
  mu=mu.map((v,i)=>.2*v+.8*m2[i]);sd=sd.map((v,i)=>Math.max((HI[i]-LO[i])*.015,.3*v+.7*s2[i]));hall.push(...rk.slice(0,3));hist.push([rk[0].s,rk.reduce((a,e)=>a+e.s,0)/rk.length])}
 onPhase('sel');hall=hall.slice(-24).sort((a,b)=>b.s-a.s).slice(0,8).map(e=>e.p);hall.push(mu.slice());
 const pick=await go(hall.map((p,i)=>({k:'eval',id:'s'+i,ctx:cT,seed:seed+500,S:[{p}],a:0,b:sz.sel,ng:10,games:sz.sel*10})));
 let bi=0;pick.forEach((r,i)=>{if(r[0][I.victoires]>pick[bi][0][I.victoires])bi=i});const opti=hall[bi].map(v=>Math.round(v*1000)/1000);
 // 3. validation : nouvelles graines, autres tirages d'adversaires, mêmes donnes pour toutes les stratégies
 onPhase('val');const SS=STRATS.map(s=>s.app?s:{p:s.p||opti});const tot=STRATS.map(()=>new Array(F.length).fill(0));
 await Promise.all(cut(nVal,20,(a,b)=>({k:'eval',id:'v'+a,ctx:cV,seed:seed+9000,S:SS,a,b,ng:10,games:(b-a)*10*SS.length})).map(async t=>{const r=await exec(t);r.forEach((v,j)=>v.forEach((q,i)=>tot[j][i]+=q));done+=t.games;progress(done,all,'val',tot)}));
 // 4. solidité : que se passe-t-il si les adversaires réagissent, et d'où vient l'avantage ?
 onPhase('rob');const w=(k,v)=>{const p=opti.slice();p[PN.indexOf(k)]=v;return{p}},RS=[STRATS[0],{p:opti},w('bf',.5),w('bf',.25),w('bf',0)],XT=(opt.extra||[]).map(p=>({p})),rob=[];
 for(const sc of[0,1,2]){const S=(sc===0?RS.concat([w('nshow',0),w('w',0)]):RS).concat(XT),ac=S.map(()=>new Array(F.length).fill(0));(await go(cut(sz.rob,50,(a,b)=>({k:'eval',id:'r'+sc+'_'+a,ctx:cV,seed:seed+20000,S,a,b,ng:10,sc,games:(b-a)*10*S.length})))).forEach(x=>x.forEach((v,j)=>v.forEach((q,i)=>ac[j][i]+=q)));
  rob.push(ac.map((t,j)=>{const m=summary({id:'',nom:['Ancienne','Optimisée','Optimisée, bluff 1 fois sur 2','Optimisée, bluff 1 fois sur 4','Optimisée sans bluff','Optimisée sans preuves','Optimisée sans lire les contradictions'][j]},t);return{nom:m.nom,taux:m.taux,ic:m.ic,ecart:m.ecart,ecartIc:m.ecartIc}}))}
 return{rob,date:new Date().toISOString(),seed,vies:rd.vies,parties:tot.reduce((a,t)=>a+t[I.parties],0),entrainement:G.calib+G.habits+G.train+G.sel,solidite:G.rob,ess:[A.ess,B.ess],opti,D,hist,sel:pick[bi][0][I.victoires]/(sz.sel*10),
  check:chk.map((o,c)=>({modele:{dbt:o.dbt.map((d,i)=>d/o.see[i]),risk:o.risk.map(r=>r/(o.st[0]+o.st[1]+o.st[2])),st:o.st.map(r=>r/(o.st[0]+o.st[1]+o.st[2])),juste:o.dok/o.dn,faux:o.cf/o.cn},reel:rd.data[c]})),
  strategies:STRATS.map((s,j)=>summary(s,tot[j],j))}}
function summary(s,t,j){const o={id:s.id,nom:s.nom};F.forEach((n,i)=>o[n]=t[i]);const n=t[I.series],m=t[I.s1]/n,v=(t[I.s2]/n-m*m)/n,d=t[I.d1]/n,dv=(t[I.d2]/n-d*d)/n;
 o.taux=m/10;o.ic=1.96*Math.sqrt(v)/10;o.ecart=d/10;o.ecartIc=1.96*Math.sqrt(Math.max(0,dv))/10;return o}
const API={run,lab,game,prior,Rng,STRATS,PN,LO,HI,F,I,readData,summary,tail,BS,BK};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else root.LABO=API;
if(typeof importScripts==='function')onmessage=e=>postMessage({n:e.data.n,r:run(e.data.t)});
})(typeof self!=='undefined'?self:globalThis);
