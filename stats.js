const rate=(wins,games)=>games?(wins/games).toLocaleString('ro-RO',{style:'percent',maximumFractionDigits:1}):'—';

function playerStats(){
  const players=new Map();
  function get(name){
    const key=playerNameKey(name);
    if(!players.has(key))players.set(key,{name,rating:1000,peak:1000,series:[1000],games:[],wins:0,
      streak:0,best:0,scored:0,received:0,known:0,margin:0,gain:0,medals:[0,0,0]});
    return players.get(key);
  }
  function record(player,rating){
    player.rating=rating;
    player.peak=Math.max(player.peak,rating);
    player.series.push(rating);
  }
  const {base,edits}=eloReplay();
  for(const [name,r] of Object.entries(base)){
    const p=get(name);
    p.series=[];
    p.peak=r.e;
    record(p,r.e);
  }
  let edit=0;
  const titles=[];
  for(let i=0;i<=E.log.length;i++){
    while(edits[edit]?.at===i){
      const change=edits[edit++];
      record(get(change.name),change.value??1000);
    }
    const m=E.log[i];
    if(!m)break;
    if(m.podium)titles.push(m.podium);
    for(const [side,name,delta] of [[0,m.a,m.da],[1,m.b,m.db]]){
      const p=get(name);
      record(p,p.rating+delta);
      const won=name===m.w;
      p.games.push({match:m,won});
      p.wins+=Number(won);
      p.streak=won?p.streak+1:0;
      p.best=Math.max(p.best,p.streak);
      p.gain=Math.max(p.gain,delta);
      const scores=m.scores??(m.t===state?.tid?state.results[m.id]?.scores:null);
      if(raliuOdds.validScore(scores)){
        p.known++;
        p.scored+=scores[side];
        p.received+=scores[1-side];
        p.margin=Math.max(p.margin,scores[side]-scores[1-side]);
      }
    }
  }
  const current=tournamentResult(state);
  if(current)titles.push(current);
  for(const t of titles)t.places.forEach((name,i)=>get(name).medals[i]++);
  return {players,titles};
}

function sheet(title){
  const dialog=el('dialog',null,'stats-sheet',document.body);
  dialog.setAttribute('aria-label',title);
  const header=el('div',null,'page-heading',dialog);
  el('h2',title,null,header);
  button('închide','',header,()=>dialog.close());
  dialog.onclose=()=>dialog.remove();
  dialog.showModal();
  return dialog;
}

function openProfile(name,rank){
  const p=playerStats().players.get(playerNameKey(name));
  if(!p)return;
  const panel=sheet('#'+rank+' · '+name);
  const totals=el('div',null,'metrics',panel);
  const games=p.games.length;
  for(const [value,label] of [[p.rating,'elo'],[p.peak,'elo maxim'],[rate(p.wins,games),'victorii %'],
    [games,'meciuri'],[p.wins,'victorii'],[games-p.wins,'înfrângeri']])metric(totals,value,label);
  if(!games)return;
  el('h3','evoluție elo',null,panel);
  const graph=el('canvas',null,'elo-graph',panel);
  graph.width=960;
  graph.height=200;
  const values=p.series;
  const low=values.reduce((a,b)=>Math.min(a,b)),span=Math.max(1,p.peak-low);
  const ctx=graph.getContext('2d');
  ctx.strokeStyle=getComputedStyle(graph).color;
  ctx.lineWidth=5;
  ctx.lineJoin='round';
  values.forEach((v,i)=>ctx.lineTo(5+950*i/(values.length-1),190-180*(v-low)/span));
  ctx.stroke();
  const readout=el('output',null,'muted',panel);
  const slider=el('input',null,'rating-slider',panel);
  Object.assign(slider,{type:'range',max:values.length-1,value:values.length-1});
  slider.setAttribute('aria-label','evoluție elo');
  slider.oninput=()=>{
    readout.textContent=(slider.value==='0'?'start':'actualizare '+slider.value)+' · '+values[slider.value]+' elo';
    graph.style.setProperty('--pos',100*slider.value/(values.length-1)+'%');
  };
  slider.oninput();
  el('h3','formă recentă',null,panel);
  const form=el('div',null,'recent-form',panel);
  for(const {won,match:m} of p.games.slice(-10)){
    const badge=el('span',won?'V':'Î',won?'up':'down',form);
    badge.title=m.a+' '+(m.scores?.join('-')??'vs.')+' '+m.b;
  }
  const info=el('div',null,'metrics',panel);
  metric(info,p.streak,'victorii la rând');
  metric(info,p.best,'cea mai bună serie');
  metric(info,p.medals[0],'titluri');
  statLine(panel,'podiumuri',p.medals.map((count,i)=>'loc '+(i+1)+' · '+count).join(' / '));
  if(p.known){
    el('h3','puncte · '+p.known+' cu scor',null,panel);
    const points=el('div',null,'metrics',panel);
    metric(points,p.scored,'marcate');
    metric(points,p.received,'primite');
    metric(points,p.scored-p.received,'diferență');
  }
  el('h3','ultimele meciuri',null,panel);
  for(const {match:m} of p.games.slice(-10).reverse())renderMatchResult(panel,m.a,m.b,m.w,m.scores);
}

function statLine(parent,label,value){
  const row=el('div',null,'stat-line',parent);
  el('span',label,null,row);
  return el('strong',value,null,row);
}

function renderStats(parent,mode){
  const {players,titles}=playerStats();
  const rows=[...players.values()].filter(p=>p.games.length);
  if(mode==='recorduri'){
    el('h2','recorduri individuale',null,parent);
    for(const [label,score] of [['elo maxim',p=>p.peak],['victorii consecutive',p=>p.best],
      ['cele mai multe victorii',p=>p.wins],['cele mai multe meciuri',p=>p.games.length],
      ['cea mai mare diferență de puncte',p=>p.margin],['elo câștigat într-un meci',p=>p.gain],
      ['cele mai multe titluri',p=>p.medals[0]]]){
      const best=rows.reduce((v,p)=>Math.max(v,score(p)),0);
      if(best)statLine(parent,label,rows.filter(p=>score(p)===best).map(p=>p.name).join(', ')+' · '+best);
    }
  }else if(mode==='palmares'){
    el('h2','turnee încheiate · '+titles.length,null,parent);
    const table=el('table',null,'summary-table',parent);
    const header=el('tr',null,null,table);
    for(const label of ['jucător','loc 1','loc 2','loc 3'])el('th',label,null,header);
    rows.sort((a,b)=>b.medals[0]-a.medals[0]||b.medals[1]-a.medals[1]||b.medals[2]-a.medals[2]);
    for(const p of rows.filter(p=>p.medals.some(Boolean))){
      const row=el('tr',null,null,table);
      for(const value of [p.name,...p.medals])el('td',value,null,row);
    }
    el('p','se includ turneele cu podium verificabil. meciurile 1v1 sunt separate.','muted',parent);
  }else{
    const picks=E.log.filter(m=>m.favorite);
    el('h2','favoritul înainte de meci',null,parent);
    accuracy(parent,picks.filter(m=>m.favorite===m.w).length,picks.length);
    el('p','calcul pe baza elo de dinaintea partidei. meciurile fără favorit clar sunt excluse.','muted',parent);
    el('h2','favoritul la începutul turneului',null,parent);
    const results=el('div',null,null,parent);
    void evaluateTitles(results,titles.filter(t=>t.opening));
    el('h2','ultimele predicții de meci',null,parent);
    for(const m of picks.slice(-10).reverse()){
      const ok=m.favorite===m.w;
      statLine(parent,m.a+' '+(m.scores?.join('-')??'vs.')+' '+m.b,m.favorite+(ok?' ✓':' ×')).className=ok?'up':'down';
    }
  }
}

function accuracy(parent,correct,total){
  const metrics=el('div',null,'metrics',parent);
  metric(metrics,rate(correct,total),'precizie');
  metric(metrics,correct,'corecte');
  metric(metrics,total,'evaluate');
}

const titlePicks=new Map();
async function evaluateTitles(parent,titles){
  let correct=0,total=0;
  el('p','4.000 de simulări cu elo și meciurile directe de la start. diferențele sub 2 puncte procentuale între primii doi sunt excluse.','muted',parent);
  const status=el('span','se calculează…','muted',parent);
  const details=el('div',null,null,parent);
  for(const t of titles.slice().reverse()){
    const {ratings,wins}=t.opening;
    if(t.players.length===2&&ratings[0]===ratings[1]&&(wins['0-1']??0)===(wins['1-0']??0))continue;
    const key=JSON.stringify(t);
    if(!titlePicks.has(key)){
      const sample=titleSampler({...t,results:{}},null,t.opening);
      const counts=new Map(t.players.map(n=>[n,0]));
      for(let i=0;i<4000;){
        await new Promise(resolve=>setTimeout(resolve,0));
        if(!parent.isConnected)return;
        const start=performance.now();
        do{
          const winner=sample();
          counts.set(winner,counts.get(winner)+1);
          i++;
        }while(i<4000&&performance.now()-start<10);
      }
      const ranking=[...counts].sort((a,b)=>b[1]-a[1]);
      titlePicks.set(key,ranking[0][1]-ranking[1][1]<80?null:ranking[0][0]);
    }
    const favorite=titlePicks.get(key);
    if(!favorite)continue;
    total++;
    correct+=Number(favorite===t.places[0]);
    if(total<=5)statLine(details,'favorit · '+favorite,'campion · '+t.places[0]);
  }
  status.remove();
  accuracy(parent,correct,total);
  parent.append(details);
  if(!total)el('span','încă nu există turnee cu predicții evaluabile.','muted',parent);
}

function openDuel(panel,players=[],targetPoints=11){
  panel.replaceChildren();
  const setup=el('form',null,'duel-setup',panel);
  setup.oninput=()=>{setup.dataset.edited='1'};
  const grid=el('div',null,'setup-grid',setup);
  function card(title,symbol){
    const section=el('section',null,'surface',grid);
    const heading=el('div',null,'section-heading',section);
    heading.append(icon(symbol));
    el('h2',title,null,heading);
    return section;
  }
  const names=el('div',null,'duel-names',card('jucători','users'));
  const list=el('datalist',null,null,setup);
  list.id='duel-players';
  const fields=['primul jucător','al doilea jucător'].map((label,index)=>{
    const input=el('input',null,null,el('label',label,null,names));
    input.setAttribute('list',list.id);
    input.value=players[index]??'';
    input.required=true;
    input.autocomplete='off';
    return input;
  });
  const rules=card('reguli de joc','options');
  const line=el('div',null,'field-row',rules);
  el('label','primul la câte puncte?',null,line).htmlFor='duel-target';
  const goal=el('input',null,null,line);
  Object.assign(goal,{id:'duel-target',type:'number',min:2,step:1,value:targetPoints,required:true});
  el('span','rezultatul contează în clasamentul elo.','muted',rules);
  const actions=el('div',null,'setup-actions',setup);
  const error=el('div',null,'error',actions);
  error.setAttribute('role','alert');
  el('button','începe meciul ','primary',actions).append(icon('next'));
  setup.onsubmit=e=>{
    e.preventDefault();
    const [a,b]=fields.map(field=>field.value.trim());
    const target=goal.valueAsNumber;
    if(!safePlayer(a)||!safePlayer(b)||playerNameKey(a)===playerNameKey(b)||!raliuOdds.validTarget(target)){
      error.textContent='alege doi jucători diferiți și o țintă întreagă de cel puțin 2.';
      return;
    }
    setup.hidden=true;
    const game=el('div',null,null,panel);
    const message=el('div',null,'error',game);
    message.setAttribute('role','alert');
    let saving=false;
    match(game,a,b,'duel','se joacă acum · 1v1 · primul la '+target,{target,async save(winner,scores){
      if(saving)return;
      saving=true;
      const saved=await journal.send('score',{tid:'1v1',id:String(target),a,b,winner,scores});
      saving=false;
      if(!saved){
        message.textContent='verifică sincronizarea și încearcă din nou.';
        return;
      }
      panel.replaceChildren();
      const result=el('section',null,'surface duel-result',panel);
      el('h2','rezultat înregistrat',null,result);
      renderMatchResult(result,a,b,winner,scores);
      statLine(result,a,E.r[nk(a)].e+' elo');
      statLine(result,b,E.r[nk(b)].e+' elo');
      const again=el('div',null,'setup-actions',panel);
      button('încă un meci','primary',again,()=>{
        openDuel(panel,[a,b],target);
        refreshDuel();
      });
    }});
    button('modifică jucătorii sau ținta','',game,()=>{
      if(saving)return;
      game.remove();
      setup.hidden=false;
      fields[0].focus();
    });
  };
}

function refreshDuel(){
  const list=$('duel-players');
  if(list){
    list.replaceChildren();
    for(const name of Object.keys(E.r).sort())el('option',name,null,list).value=name;
  }
  duelPanel.querySelector('.match-card')?.dispatchEvent(new Event('refresh-duel'));
}
