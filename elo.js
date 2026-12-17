// ---- elo (separat de turneu, rămâne salvat în browser) ----
const ek='raliu-elo-v1';let E={r:{},log:[]};try{E=JSON.parse(localStorage.getItem(ek))||E}catch{}
const nk=n=>Object.keys(E.r).find(k=>k.toLowerCase()===n.toLowerCase())||n;
function applyEloMatch(match, fixedDelta) {
 const player=name=>{
  const key=nk(name);
  return E.r[key]||(E.r[key]={e:1000,g:0,w:0,c:0});
 };
 const a=player(match.a), b=player(match.b), won=match.w===match.a;
 const target=match.target??11;
 const margin=match.scores ? Math.min(Math.abs(match.scores[0]-match.scores[1]),target) : 0;
 const chance=1/(1+10**((b.e-a.e)/400));
 const delta=fixedDelta??Math.round(32*(1+margin/target)*((won?1:0)-chance));
 const favorite=Object.hasOwn(match,'favorite')||match.da!==undefined?match.favorite:
   raliuOdds.calculate(match.a,match.b,a,b,null).fav;
 const entry={...match,favorite,da:delta,db:-delta,pa:a.c,pb:b.c};
 a.e+=delta;b.e-=delta;a.g++;b.g++;(won?a:b).w++;a.c=delta;b.c=-delta;
 return entry;
}

function eloReplay() {
 if(E.replay)return E.replay;
 // Legacy snapshots provide deltas and final ratings, but no rating-edit timeline.
 const base=structuredClone(E.r), edits=[];
 const keys=new Map(Object.keys(base).map(key=>[playerNameKey(key),key]));
 for(let i=E.log.length-1;i>=0;i--){
  const m=E.log[i];
  for(const [name,delta,previous] of [[m.a,m.da,m.pa],[m.b,m.db,m.pb]]){
   const normalized=playerNameKey(name);
   let key=keys.get(normalized);
   if(key===undefined){
    key=name;keys.set(normalized,key);
    base[key]={e:1000,g:0,w:0,c:0};
    edits.unshift({at:i+1,name:key,value:null});
   }else if(base[key].g===0 && base[key].s===1){
    edits.unshift({at:i+1,name:key,value:base[key].e});
    delete base[key].s;
   }
   const record=base[key];
   record.e-=delta;
   record.g=Math.max(0,record.g-1);
   record.w=Math.min(record.g,Math.max(0,record.w-Number(name===m.w)));
   record.c=previous;
  }
 }
 return E.replay={base,edits};
}

function adjustElo(name,value) {
 const key=nk(name);
 if(value===null)delete E.r[key];
 else {
  const record=E.r[key]||(E.r[key]={g:0,w:0});
  Object.assign(record,{e:value,s:1,c:0});
 }
}

function elo(id,a,b,w,sc,time){
 eloReplay();
 E.log.push(applyEloMatch({t:state.tid,id,a,b,w,scores:sc,playedAt:time,target:state.target??11}));
}

function replayEloWithout(drop,edited,replacement) {
 const {base,edits}=eloReplay();
 const original=E.log;
 const replayed=structuredClone(base), previous=structuredClone(base);
 E.r=replayed;
 E.log=[];
 const newEdits=[];
 let editIndex=0;
 for(let i=0;i<=original.length;i++){
  while(edits[editIndex]?.at===i){
   const {name,value}=edits[editIndex++];
   adjustElo(name,value);
   E.r=previous;adjustElo(name,value);E.r=replayed;
   newEdits.push({at:E.log.length,name,value});
  }
  if(i===original.length)break;
  const m=original[i];
  const replayMatch=m.t===state?.tid && (m.target===undefined || m.scores===undefined)
    ? {...m,target:m.target??state.target??11,scores:m.scores??state.results[m.id]?.scores??null}
    : m;
  const ratings=[E.r[nk(m.a)]?.e??1000,E.r[nk(m.b)]?.e??1000];
  E.r=previous;
  const unchanged=(E.r[nk(m.a)]?.e??1000)===ratings[0]&&(E.r[nk(m.b)]?.e??1000)===ratings[1];
  applyEloMatch(replayMatch,m.da);
  E.r=replayed;
  if(m===edited)E.log.push(applyEloMatch(replacement));
  else if(!drop(m))E.log.push(applyEloMatch(replayMatch,unchanged?m.da:undefined));
 }
 E.replay={base,edits:newEdits};
}

function eloUndo(id){
 const index=E.log.findLastIndex(match=>match.t===state.tid&&match.id===id);
 if(index<0)return;
 const entry=E.log[index];
 replayEloWithout(match=>match===entry);
}
function eloRender(){
 const view=$('eloview');
 view.replaceChildren();
 const rows=Object.entries(E.r).filter(([,record])=>record.g||record.s).sort((a,b)=>b[1].e-a[1].e);
 const layout=el('div',null,'elo-layout',view);
 const rankings=el('section',null,'surface rankings',layout);
 el('h2','clasament',null,rankings);
 if(!rows.length){
  emptyState(rankings,'chart','niciun jucător în clasament','rezultatele apar aici după primul meci.');
 }else{
  const leaderboard=el('ol',null,'leaderboard',rankings);
  rows.forEach(([name,record],index)=>{
   const item=el('li',null,journal.unlocked?'ranking-row admin-unlocked':'ranking-row',leaderboard);
   el('span',index+1,'rank',item);
   const person=el('div',null,'rank-player',item);
   button(name,'profile-link',person,()=>openProfile(name,index+1));
   el('span',record.g+' meciuri · '+record.w+' victorii','muted',person);
   const rating=el('div',null,'rating',item);
   el('strong',record.e,null,rating);
   el('span',record.c>0?'+'+record.c:record.c<0?'−'+(-record.c):'–',
      record.c>0?'up':record.c<0?'down':'muted',rating);
   if(journal.unlocked)iconButton('trash','șterge din clasament: '+name,item,()=>journal.admin(rev=>journal.send('remove',{name},rev)));
  });
 }
 const tools=el('div',null,'elo-tools',layout);
 const about=el('section',null,'surface',tools);
 el('h2','statistici',null,about);
 const totals=el('div',null,'metrics',about);
 metric(totals,rows.length,'jucători');
 metric(totals,E.log.length,'meciuri');
 if(rows.length)metric(totals,rows[0][1].e,'elo maxim');
 el('p','toți jucătorii pornesc de la 1000 elo. diferența de scor influențează punctele câștigate.',null,about);
 if(!journal.unlocked)return;
 const manage=el('details',null,'surface elo-management',tools);
 el('summary','gestionează elo',null,manage);
 const form=el('form',null,'elo-form',manage);
 const name=el('input',null,null,el('label','nume',null,form));
 const rating=el('input',null,null,el('label','elo',null,form));
 Object.assign(name,{type:'text',required:true});
 Object.assign(rating,{type:'number',inputMode:'numeric',min:'100',max:'3000',step:'1',required:true});
 el('button','setează elo','primary',form);
 form.onsubmit=e=>{
  e.preventDefault();
  const player=name.value.trim(),value=Math.round(+rating.value);
  if(!player||!value)return;
  journal.admin(rev=>journal.send('set',{name:player,value},rev));
 };
 if(!rows.length)return;
 const reset=button('resetează elo','danger',manage,()=>{
  if(!reset.dataset.sure){
   reset.dataset.sure='1';
   reset.textContent='confirmă resetarea';
   setTimeout(()=>{reset.dataset.sure='';reset.textContent='resetează elo'},4000);
   return;
  }
  journal.admin(rev=>journal.send('reset',{},rev));
 });
}

