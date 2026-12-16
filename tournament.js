const entries=()=>names.value.split(/\r?\n/).map(n=>n.trim()).filter(Boolean);
// grupe de ~3: 10 -> 4+3+3, 7 -> 4+3, 12 -> 3+3+3+3
function sizes(n){let g=Math.max(1,Math.floor(n/3)),base=Math.floor(n/g),extra=n%g;return Array.from({length:g},(_,i)=>base+(i<extra?1:0))}
function desc(n){let c={};sizes(n).forEach(k=>c[k]=(c[k]||0)+1);return Object.keys(c).sort((a,b)=>b-a).map(k=>c[k]+(c[k]===1?' grupă':' grupe')+' de '+k).join(' + ')}
function count(){let n=entries().length;$('count').textContent=n+' jucători'+(n>1?' • '+desc(n):'');$('start').disabled=n<2}

function shuffle(list,random=Math.random){for(let i=list.length-1;i>0;i--){let j=Math.floor(random()*(i+1));[list[i],list[j]]=[list[j],list[i]]}return list}
function split(players){let bag=shuffle(players.slice());return sizes(players.length).map(k=>bag.splice(0,k))}
// tabloul eliminatoriu; încearcă să evite meciuri între jucători din aceeași grupă
function seed(q,random=Math.random){let size=2**Math.ceil(Math.log2(q.length)),best;for(let t=0;t<200;t++){let bag=shuffle(q.slice(),random),pairs=[];for(let i=0;i<size/2;i++)pairs.push([bag.pop(),i<size-q.length?null:bag.pop()]);best=pairs;if(pairs.every(([a,b])=>!b||a.g!==b.g))break}return shuffle(best,random).map(p=>p.map(x=>x&&x.n))}
let lastTournamentId, lastMatchCount, transitionTimer;
function updateMatchTransition(){
 const count=state?.history.length;
 if(lastTournamentId!==state?.tid || count!==lastMatchCount){
  clearTimeout(transitionTimer);
  transitionTimer=undefined;
  if(state && state.tid===lastTournamentId && count===lastMatchCount+1){
   transitionTimer=setTimeout(()=>{
    transitionTimer=undefined;
    if(tab==='t' && $('board').querySelector('.match-transition'))render();
   },1000);
  }
 }
 lastTournamentId=state?.tid;
 lastMatchCount=count;
}

const letters=i=>String.fromCharCode(65+i);
const fx=g=>g.flatMap((a,i)=>g.slice(i+1).map(b=>[a,b]));
const gdone=()=>state.groups.every((g,gi)=>fx(g).every((_,i)=>state.results['g'+gi+'-'+i]));
// ordinea meciurilor dintr-o grupă: cine tocmai a jucat se odihnește dacă se poate, iar câștigătorul stă cel mai mult
function order(gi){let g=state.groups[gi],f=fx(g).map(([a,b],i)=>({a,b,i,id:'g'+gi+'-'+i})),seq=f.filter(m=>state.results[m.id]).sort((x,y)=>state.history.indexOf(x.id)-state.history.indexOf(y.id)),rest=f.filter(m=>!state.results[m.id]),gp={};g.forEach(n=>gp[n]=0);seq.forEach(m=>{gp[m.a]++;gp[m.b]++});
let last=seq[seq.length-1];
while(rest.length){let lw=last&&state.results[last.id]&&state.results[last.id].winner,score=m=>[m.a,m.b].reduce((t,n)=>t+(last&&(n===last.a||n===last.b)?(n===lw?3:1):0)+gp[n]*.1,0);
rest.sort((x,y)=>score(x)-score(y)||x.i-y.i);let m=rest.shift();seq.push(m);gp[m.a]++;gp[m.b]++;last=m}
return seq}
function table(gi,tournament=state){let g=tournament.groups[gi],t=new Map(g.map(n=>[n,{n,j:0,w:0,d:0,sc:0,beat:[]}]));
fx(g).forEach(([a,b],i)=>{let r=tournament.results['g'+gi+'-'+i];if(!r)return;let w=r.winner,l=w===a?b:a;t.get(w).w++;t.get(w).j++;t.get(l).j++;t.get(w).beat.push(l);if(r.scores){let d=Math.abs(r.scores[0]-r.scores[1]);t.get(w).d+=d;t.get(l).d-=d;t.get(w).sc++;t.get(l).sc++}});
let arr=[...t.values()].sort((x,y)=>y.w-x.w||y.d-x.d),K=tournament.groups.length===1?1:tournament.adv,pk=(tournament.tb&&tournament.tb[gi])||[],out=[];out.tie=null;
for(let i=0,j;i<arr.length;i=j){j=i;while(j<arr.length&&arr[j].w===arr[i].w&&arr[j].d===arr[i].d)j++;let run=arr.slice(i,j);
if(run.length===2&&(run[0].beat.includes(run[1].n)||run[1].beat.includes(run[0].n))){if(run[1].beat.includes(run[0].n))run.reverse()}
else if(run.length>1){let p=run.filter(r=>pk.includes(r.n)).sort((x,y)=>pk.indexOf(x.n)-pk.indexOf(y.n)),q=run.filter(r=>!pk.includes(r.n));run=p.concat(q);if(i<K&&j>K&&p.length<K-i)out.tie={run:q,slot:i+p.length+1}}
out.push(...run)}
return out}
const gfin=gi=>fx(state.groups[gi]).every((_,i)=>state.results['g'+gi+'-'+i]);

function crown(board,w,s2){
 const card=el('section',null,'surface champion');
 const heading=el('div',null,'section-heading',card);
 heading.append(icon('trophy'));
 el('h2','turneu încheiat',null,heading);
 const podium=el('div',null,'metrics',card);
 metric(podium,w,'locul 1');
 if(s2)metric(podium,s2,'locul 2');
 if(state.results['3rd'])metric(podium,state.results['3rd'].winner,'locul 3');
 board.prepend(card);
}
let showOdds=true;try{showOdds=localStorage.getItem('raliu-odds')!=='0'}catch{}
function fixture(parent,a,b,status){
 const row=el('div',null,'fixture',parent);
 const players=el('div',null,'fixture-players',row);
 el('span',a,null,players);
 el('span',b,null,players);
 el('span',status,'fixture-status',row);
}

function render(){
 const d={},focused=document.activeElement?.dataset?.k;
 document.querySelectorAll('#board input[data-k]').forEach(i=>{if(i.value)d[i.dataset.k]=i.value});
 drafts=d;render0();
 if(focused){const field=[...document.querySelectorAll('#board input[data-k]')].find(i=>i.dataset.k===focused);if(field)field.focus()}
}
function render0(){updateMatchTransition();let board=$('board');board.replaceChildren();$('setup').hidden=!!state;if(!state){count();return}
const overview=el('section',null,'surface tournament-overview',board);
const totals=el('div',null,'metrics',overview);
let G=state.groups;
metric(totals,state.players.length,'jucători');
metric(totals,G.length,'grupe');
metric(totals,state.target??11,'primul la');
metric(totals,state.history.length,'meciuri jucate');
const nav=el('div',null,'row tournament-actions',overview);
const live=el('section',null,'live-slot',board);
live.hidden=true;
live.setAttribute('aria-label','meci curent');
button('anulează ultimul rezultat','',nav,()=>journal.send('undo',{tid:state.tid,id:state.history.at(-1)})).disabled=!state.history.length;
let nb=button('turneu nou','',nav,()=>{if(state.history.length&&!nb.dataset.sure){nb.dataset.sure='1';nb.textContent='sigur? apasă din nou';setTimeout(()=>{nb.dataset.sure='';nb.textContent='turneu nou'},4000);return}names.value=state.players.join('\n');journal.send('end',{tid:state.tid})});
button('anulează turneul','danger',nav,()=>{
 const {tid,players}=state;
 if(!confirm('anulezi turneul? toate rezultatele lui vor fi eliminate din istoric, clasament și palmares. meciurile 1v1 se păstrează.'))return;
 names.value=players.join('\n');
 journal.send('undo',{tid,id:'tournament'});
});
const oddsSwitch=button('cote live','odds-switch',nav,()=>{
 showOdds=!showOdds;
 try{localStorage.setItem('raliu-odds',showOdds?'1':'0')}catch{}
 render();
 document.getElementById('odds-switch')?.focus({preventScroll:true});
});
oddsSwitch.id='odds-switch';
oddsSwitch.setAttribute('role','switch');
oddsSwitch.setAttribute('aria-checked',String(showOdds));
el('span',null,'odds-track',oddsSwitch).setAttribute('aria-hidden','true');
renderForecast(board,state,E);
el('h2','faza grupelor','board-heading',board);
const groupGrid=el('div',null,'group-grid',board);
let K=G.length===1?1:state.adv,gok=gi=>gfin(gi)&&!table(gi).tie,cur=G.findIndex((g,gi)=>!gok(gi)),done=cur<0;
G.forEach((g,gi)=>{let s=el('section',null,'surface group-card',groupGrid),rows=table(gi);el('h2','grupa '+letters(gi),null,s);
let t=el('table',null,'',s),h=el('tr',null,'',el('thead',null,'',t));['jucător','J','V','+/−'].forEach(x=>el('th',x,null,h));
let tb=el('tbody',null,'',t);rows.forEach((r,i)=>{let tr=el('tr',null,gok(gi)&&G.length>1&&i<K?'winner':'',tb);el('td',r.n,null,tr);el('td',r.j,null,tr);el('td',r.w,null,tr);el('td',r.sc?(r.d>0?'+'+r.d:r.d):'–',null,tr)});
const schedule=order(gi);
const played=schedule.filter(m=>state.results[m.id]).length;
schedule.forEach((m,i)=>{
 const result=state.results[m.id];
 if(result){
  renderMatchResult(el('div',null,'fixture fixture-completed',s),m.a,m.b,result.winner,result.scores);
 }else if(gi===cur && i===played){
  live.hidden=false;
  match(live,m.a,m.b,m.id,'se joacă acum · grupa '+letters(gi)+' · meci '+(i+1));
  fixture(s,m.a,m.b,'în joc');
 }else{
  fixture(s,m.a,m.b,'în așteptare');
 }
});
if(gfin(gi)&&rows.tie){let c=el('article',null,'',s),T=rows.tie;el('small','egalitate','badge',c);el('p','egalitate perfectă între '+T.run.map(r=>r.n).join(', ')+' — alege cine ocupă locul '+T.slot+' în grupă:',null,c);T.run.forEach(r=>button(r.n,'player',c,()=>journal.send('tie',{tid:state.tid,group:gi,name:r.n})))}
});
if(!done)return;
if(G.length===1){crown(board,table(0)[0].n);return}
if(!state.pairs)return;
el('h2','faza eliminatorie','board-heading',board);
const bracket=el('div',null,'bracket',board);
let pairs=state.pairs,round=0,block=false,nw=false;
while(pairs.length){let next=[];let rd=el('details',null,'surface rh',bracket);rd.open=true;el('summary',pairs.length===1?'finală':pairs.length===2?'semifinale':pairs.length===4?'sferturi de finală':pairs.length===8?'optimi de finală':'turul '+(round+1),null,rd);
pairs.forEach(([a,b],i)=>{let id=round+'-'+i,bye=round===0&&b===null,winner;
if(bye){winner=a;let c=el('article',null,'',rd);el('small','meci '+(i+1),'badge',c);el('p',a+' trece automat în turul următor.',null,c)}
else if(block && !state.results[id]){
 const previous=i*2+1;
 fixture(rd,a||'câștigător meci '+previous,b||'câștigător meci '+(previous+1),'în așteptare');
}
else{
 const active=!state.results[id]&&a&&b&&!nw;
 if(active){
  nw=true;
  live.hidden=false;
  match(live,a,b,id,'se joacă acum · '+rd.firstChild.textContent+' · meci '+(i+1));
  fixture(rd,a,b,'în joc');
 }else match(rd,a,b,id,'meci '+(i+1));
 winner=state.results[id]?.winner;
 if(!winner)block=true;
}
next.push(winner);if(pairs.length===1&&winner)crown(board,winner,winner===a?b:a)});
if(pairs.length===2 && !(round===0&&pairs.some(([,b])=>b===null))){
 const bronze=el('details',null,'surface rh bronze',bracket);
 bronze.open=true;
 el('summary','mica finală',null,bronze);
 if(block){
  fixture(bronze,'învins semifinala 1','învins semifinala 2','în așteptare');
 }else{
  const losers=pairs.map(([a,b],i)=>state.results[round+'-'+i].winner===a?b:a);
  if(state.results['3rd'])match(bronze,losers[0],losers[1],'3rd','rezultat');
  else{
   live.hidden=false;
   match(live,losers[0],losers[1],'3rd','se joacă acum · mica finală');
   fixture(bronze,losers[0],losers[1],'în joc');
   block=true;
  }
 }
}
if(next.length===1)break;pairs=[];for(let j=0;j<next.length;j+=2)pairs.push(next.slice(j,j+2));round++}}

