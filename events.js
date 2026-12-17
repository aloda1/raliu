// Replay only known operations. Public events never provide a rating or a snapshot.
function safePlayer(n) {
  return typeof n === 'string' && n.length > 0 && n.trim() === n &&
    !Object.hasOwn(Object.prototype, n) && n !== 'prototype';
}

function prepareBracket() {
  if (!state || state.groups.length < 2 || state.pairs || !gdone()) return;
  const qualifiers = [];
  for (let gi = 0; gi < state.groups.length; gi++) {
    const rows = table(gi);
    if (rows.tie) return;
    qualifiers.push(...rows.slice(0,state.adv).map(r => ({n:r.n,g:gi})));
  }
  state.pairs = drawQualifiers(qualifiers,state.tid);
}

function drawQualifiers(qualifiers,tid) {
  // The same tournament must produce the same shuffle on every phone.
  let seedValue = 7;
  for (const c of String(tid)) seedValue = (Math.imul(seedValue,31) + c.charCodeAt(0)) >>> 0;
  const random = () => ((seedValue = (Math.imul(seedValue,1664525)+1013904223) >>> 0) / 4294967296);
  return seed(qualifiers, random);
}

// Keep the original cascade for replaying already committed deletion events.
function replayLegacyDeletion({tid,id}) {
  if (typeof tid!=='string' || typeof id!=='string' ||
      !E.log.some(match=>match.t===tid&&match.id===id)) return false;
  const removed=new Set([id]);
  if (state?.tid===tid && Object.hasOwn(state.results,id)) {
    validateBackup({app:'raliu',v:1,tournament:state,elo:E});
    const selectedRound=Number(id.split('-')[0]);
    for(const key of state.history.slice(state.history.indexOf(id)+1)){
      if(key.startsWith('g'))continue;
      const round=Number(key.split('-')[0]);
      if(id.startsWith('g') || id==='3rd' || key==='3rd' || round>selectedRound)removed.add(key);
    }
    for (const matchId of removed)delete state.results[matchId];
    state.history=state.history.filter(matchId=>!removed.has(matchId));
    if(id.startsWith('g')){
      state.pairs=null;
      if(state.tb)delete state.tb[Number(id.slice(1).split('-')[0])];
    }
  } else {
    const tournamentMatches=E.log.filter(match=>match.t===tid);
    const rounds=tournamentMatches.filter(match=>/^\d+-/.test(match.id));
    const lastRound=rounds.reduce((max,match)=>Math.max(max,Number(match.id.split('-')[0])),-1);
    const highest=rounds.filter(match=>Number(match.id.split('-')[0])===lastRound);
    const bronze=tournamentMatches.some(match=>match.id==='3rd');
    const finalRound=bronze&&highest.length===1 ? lastRound : lastRound+1;
    const selectedRound=Number(id.split('-')[0]);
    for(const match of tournamentMatches){
      if(match.id.startsWith('g'))continue;
      const round=Number(match.id.split('-')[0]);
      if(id.startsWith('g') ||
         (id==='3rd' && round===finalRound) ||
         (Number.isInteger(selectedRound) && (round>selectedRound ||
          (match.id==='3rd' && selectedRound<finalRound))))removed.add(match.id);
    }
  }
  replayEloWithout(match=>match.t===tid&&removed.has(match.id));
  return true;
}

// Archived tournaments retain match IDs and participants, but no bracket.
function affectedResults(tid,id) {
  const removed=new Set([id]);
  const games=E.log.filter(m=>m.t===tid);
  if(state?.tid===tid && Object.hasOwn(state.results,id)){
    const matches=new Map();
    validateBackup({app:'raliu',v:1,tournament:state,elo:E},matches);
    for(const key of state.history){
      if(matches.get(key).deps.some(parent=>removed.has(parent)))removed.add(key);
    }
    return [...removed].map(key=>({id:key,...matches.get(key),...state.results[key]}));
  }
  const bronze=games.find(m=>m.id==='3rd');
  for(const game of games){
    if(game.id.startsWith('g'))continue;
    if(id.startsWith('g'))removed.add(game.id);
    if(!removed.has(game.id)||game.id==='3rd')continue;
    const [round,index]=game.id.split('-').map(Number);
    removed.add((round+1)+'-'+Math.floor(index/2));
    const loser=game.w===game.a?game.b:game.a;
    if(bronze && [bronze.a,bronze.b].includes(loser))removed.add('3rd');
  }
  return games.filter(m=>removed.has(m.id));
}

// Rebuild locally so deletion events only need the tournament and match IDs.
function snapshotWithout(tid,id,affected) {
  const originalState=state,originalElo=E;
  const removed=new Set(affected.map(m=>m.id));
  try{
    state=structuredClone(originalState);
    E=structuredClone(originalElo);
    const podium=E.log.find(m=>m.t===tid&&m.podium)?.podium;
    replayEloWithout(m=>m.t===tid&&removed.has(m.id));
    if(podium){
      const remaining=E.log.filter(m=>m.t===tid);
      for(const match of remaining)delete match.podium;
      if(id==='3rd'&&remaining.length)remaining.at(-1).podium={...podium,places:podium.places.slice(0,2)};
    }
    if(state?.tid===tid){
      for(const key of removed)delete state.results[key];
      state.history=state.history.filter(key=>!removed.has(key));
      if(id.startsWith('g')){
        state.pairs=null;
        if(state.tb)delete state.tb[Number(id.slice(1).split('-')[0])];
      }
    }
    return validateBackup({app:'raliu',v:1,tournament:state,elo:E});
  }finally{
    state=originalState;
    E=originalElo;
  }
}

function tournamentResult(t){
  if(!t)return null;
  let places;
  if(t.groups.length===1){
    if(t.history.length!==fx(t.players).length)return null;
    const rows=table(0,t);
    if(rows.tie)return null;
    places=rows.slice(0,3).map(row=>row.n);
  }else{
    if(!t.pairs)return null;
    const round=Math.log2(t.pairs.length);
    const champion=t.results[round+'-0']?.winner;
    if(!champion)return null;
    const finalists=round===0?t.pairs[0]:[0,1].map(i=>t.results[(round-1)+'-'+i]?.winner??t.pairs[i][0]);
    places=[champion,finalists.find(n=>n!==champion),t.results['3rd']?.winner].filter(Boolean);
  }
  return {places,players:t.players,groups:t.groups,adv:t.adv,tid:t.tid,target:t.target??11,opening:t.opening};
}

function resultCorrection({tid,id,scores,winner}) {
  const games=E.log.filter(m=>m.t===tid);
  const match=games.find(m=>m.id===id);
  if(!match || games.filter(m=>m.id===id).length!==1)throw Error('meciul nu poate fi identificat.');
  const active=state?.tid===tid;
  const podium=games.find(m=>m.podium)?.podium;
  const target=match.target??(active?state.target:podium?.target)??11;
  if(scores!==null){
    if(!raliuOdds.validScore(scores)||Math.max(...scores)!==target||scores[0]===scores[1])
      throw Error('primul la '+target+', fără egalitate.');
    winner=scores[0]>scores[1]?match.a:match.b;
  }
  if(![match.a,match.b].includes(winner))throw Error('alege câștigătorul.');
  const conflict='corecția schimbă participanții unui meci deja jucat. verifică mai întâi rezultatele din rundele următoare.';
  if(!match.duel && !id.startsWith('g') && match.w!==winner && affectedResults(tid,id).length>1)
    throw Error(conflict);

  const oldState=state,oldElo=E;
  try{
    state=structuredClone(state);
    E=structuredClone(E);
    const changed=E.log[oldElo.log.indexOf(match)];
    const replacement={...changed,scores,w:winner,target};
    replayEloWithout(()=>false,changed,replacement);
    if(active){
      state.results[id]={scores,winner};
      if(id.startsWith('g')){
        const group=Number(id.slice(1).split('-')[0]);
        if(state.tb)delete state.tb[group];
        if(state.history.every(key=>key.startsWith('g')))state.pairs=null;
        else {
          const rows=table(group);
          const qualified=new Set(state.pairs.flat());
          if(rows.tie||rows.slice(0,state.adv).some(row=>!qualified.has(row.n)))throw Error(conflict);
        }
        prepareBracket();
      }
    }else if(podium){
      const updated=E.log.find(m=>m.t===tid&&m.podium).podium;
      if(id.startsWith('g')){
        const group=Number(id.slice(1).split('-')[0]);
        const results=Object.fromEntries(games.map(m=>[m.id,{winner:m.w,scores:m.scores}]));
        const before=table(group,{...podium,results});
        results[id]={winner,scores};
        const after=table(group,{...podium,results});
        if(after.tie)throw Error('corecția necesită o departajare în turneul încheiat.');
        if(podium.groups.length===1)updated.places=after.slice(0,3).map(row=>row.n);
        else {
          const qualified=new Set(before.slice(0,podium.adv).map(row=>row.n));
          if(before.tie||after.slice(0,podium.adv).some(row=>!qualified.has(row.n)))throw Error(conflict);
        }
      }else if(match.w!==winner){
        if(id==='3rd')updated.places[2]=winner;
        else if(games.filter(m=>!m.id.startsWith('g')&&m.id!=='3rd').at(-1)===match)
          updated.places.splice(0,2,winner,match.w);
      }
    }
    return validateBackup({app:'raliu',v:1,tournament:state,elo:E});
  }finally{
    state=oldState;
    E=oldElo;
  }
}

function applyEvent(kind, data, time, eventId) {
  if (!data || typeof data !== 'object') return false;
  if (kind === 'start') {
    const {players,sizes,adv,target=11}=data;
    if (!raliuOdds.validTarget(target)) return false;
    if(state || !Array.isArray(players) || !Array.isArray(sizes) || !sizes.length ||
       !sizes.every(n=>Number.isSafeInteger(n) && n>=2) || sizes.reduce((a,b)=>a+b,0)!==players.length ||
       ![1,2].includes(adv) || !players.every(safePlayer) ||
       new Set(players.map(n=>n.toLocaleLowerCase('ro'))).size!==players.length) return false;
    let offset=0;
    const groups=sizes.map(n=>{const group=players.slice(offset,offset+n);offset+=n;return group});
    state = {tid:eventId,players,groups,adv,results:{},history:[],pairs:null};
    if(data.target!==undefined)state.target=target;
    state.opening=openingChances(players,E);
  } else if(kind==='score' && data.tid==='1v1'){
    // The existing public score envelope carries the target in its fixture ID.
    const {a,b,winner,scores,id}=data;
    const target=Number(id);
    if(!safePlayer(a)||!safePlayer(b)||playerNameKey(a)===playerNameKey(b)||
       !raliuOdds.validTarget(target)||String(target)!==id||![a,b].includes(winner))return false;
    if(scores!==null && (!raliuOdds.validScore(scores)||!raliuOdds.finished(scores,target)||
       // Older duels may have continued past the target to a two-point lead.
       (Math.max(...scores)!==target && Math.abs(scores[0]-scores[1])!==2)||
       winner!==(scores[0]>scores[1]?a:b)))return false;
    eloReplay();
    E.log.push(applyEloMatch({t:'duel-'+eventId,id:'0-0',a,b,w:winner,scores,target,playedAt:time,duel:true}));
  } else if (kind === 'edit-result') {
    const updated=resultCorrection(data);
    state=updated.tournament;
    E=updated.elo;
  } else if (kind === 'restore') {
    validateBackup(data);
    state=data.tournament; E=data.elo;
  } else if (kind === 'reset') {
    E={r:{},log:[]};
  } else if (kind === 'set' || kind === 'remove') {
    if (!safePlayer(data.name)) return false;
    const value=kind==='remove'?null:data.value;
    if (kind==='set'&&(!Number.isInteger(value)||value<100||value>3000)) return false;
    eloReplay().edits.push({at:E.log.length,name:data.name,value});
    adjustElo(data.name,value);
  } else if (kind === 'delete-result-v2') {
    const {tid,id}=data;
    if(!E.log.some(m=>m.t===tid&&m.id===id))return false;
    const updated=snapshotWithout(tid,id,affectedResults(tid,id));
    state=updated.tournament;
    E=updated.elo;
  } else if (kind === 'delete-result') {
    if(!replayLegacyDeletion(data))return false;
  } else {
    if (!state || data.tid !== state.tid) return false;
    // A single undo can target the whole active tournament instead of a fixture.
    if (kind === 'undo' && data.id === 'tournament') {
      if (E.log.some(match=>match.t===state.tid)) {
        replayEloWithout(match=>match.t===state.tid);
      }
      state=null;
    } else if (kind === 'end') {
      for (const x of E.log) if(x.t===state.tid){
        if(x.scores===undefined)x.scores=state.results[x.id]?.scores??null;
        x.target??=state.target??11;
      }
      const last=E.log.findLast(m=>m.t===state.tid);
      const result=tournamentResult(state);
      if(last&&result)last.podium=result;
      state=null;
    } else if (kind === 'tie') {
      const gi=data.group;
      if (!Number.isInteger(gi) || !state.groups[gi] || !gfin(gi) ||
          !table(gi).tie?.run.some(r=>r.n===data.name)) return false;
      state.tb ||= {};
      (state.tb[gi] ||= []).push(data.name);
    } else if (kind === 'undo') {
      if (!state.history.length || state.history.at(-1)!==data.id) return false;
      state.history.pop(); eloUndo(data.id); delete state.results[data.id];
      if(data.id.startsWith('g')) {state.pairs=null; if(state.tb) delete state.tb[+data.id.slice(1).split('-')[0]];}
    } else if (kind === 'score') {
      if (typeof data.id !== 'string' || !safePlayer(data.winner) || !safePlayer(data.a) || !safePlayer(data.b) ||
          Object.hasOwn(state.results,data.id) || ![data.a,data.b].includes(data.winner)) return false;
      const sc=data.scores;
      if (sc!==null && !(Array.isArray(sc) && sc.length===2 && sc.every(n=>Number.isSafeInteger(n)&&n>=0)
          && sc[0]!==sc[1] && (sc[0]>sc[1]?data.a:data.b)===data.winner)) return false;
      // Historical events include one-point advantage wins. Validate new input in the score form.
      if(sc && state.target!==undefined && Math.max(...sc)<state.target)return false;
      const matches=new Map();
      validateBackup({app:'raliu',v:1,tournament:state,elo:E},matches);
      const m=matches.get(data.id);
      if(!m || m.a!==data.a || m.b!==data.b || !m.deps.every(id=>Object.hasOwn(state.results,id)))return false;
      state.results[data.id]={winner:data.winner,scores:sc};
      state.history.push(data.id);
      elo(data.id,data.a,data.b,data.winner,sc,time);
    } else return false;
  }
  if(state && !state.tid)state.tid=eventId;
  prepareBracket();
  return true;
}

