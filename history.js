let historyPair = ['', ''];
let historyLimit = 5;

let historyMode = 'meciuri';
let summaryPlayer = '';

function historyNames(log) {
  const names = new Map();
  for (const match of log) {
    for (const name of [match.a, match.b]) names.set(playerNameKey(name), name);
  }
  return new Map([...names].sort((a,b)=>a[1].localeCompare(b[1],'ro')));
}

function editResult(match,active){
  const dialog=el('dialog',null,'score-editor',document.body);
  dialog.setAttribute('aria-label','editează rezultatul');
  dialog.onclose=()=>dialog.remove();
  const form=el('form',null,null,dialog);
  el('h2','editează rezultatul',null,form);
  const scores=match.scores??active?.scores;
  const target=match.target??(state?.tid===match.t?state.target:null)??11;
  const mode=el('select',null,null,el('label','rezultat',null,form));
  mode.add(new Option('scor · primul la '+target,'score'));
  for(const name of [match.a,match.b])mode.add(new Option('victorie fără scor · '+name));
  const fields=el('div',null,'edit-scores',form);
  const inputs=[match.a,match.b].map((name,i)=>{
    const input=el('input',null,null,el('label',name,null,fields));
    Object.assign(input,{type:'number',inputMode:'numeric',min:0,max:target,step:1,required:true,value:scores?.[i]??''});
    return input;
  });
  const error=el('p',null,null,form);
  error.setAttribute('role','alert');
  mode.onchange=()=>{
    fields.hidden=mode.selectedIndex!==0;
    for(const input of inputs)input.disabled=fields.hidden;
    error.textContent='';
  };
  mode.selectedIndex=scores?0:match.w===match.a?1:2;
  mode.onchange();
  const actions=el('div',null,'row',form);
  const save=button('salvează','primary',actions,null);
  button('renunță','',actions,()=>dialog.close()).type='button';
  form.onsubmit=async event=>{
    event.preventDefault();
    if(save.disabled)return;
    const data={tid:match.t,id:match.id,scores:fields.hidden?null:inputs.map(input=>input.valueAsNumber),
      winner:mode.selectedIndex===1?match.a:match.b};
    if(!journal.unlocked||!E.log.includes(match)){
      error.textContent='datele s-au schimbat. redeschide meciul.';
      return;
    }
    save.disabled=true;
    try{
      resultCorrection(data);
      const saved=await journal.admin(rev=>journal.send('edit-result',data,rev));
      if(saved)dialog.close();
      else error.textContent='rezultatul nu a fost salvat. verifică sincronizarea.';
    }catch(e){error.textContent=e.message}
    finally{save.disabled=false}
  };
  dialog.showModal();
}

function renderHeadToHead(section, log, tournament, names) {
  historyPair = historyPair.map(key => names.has(key) ? key : '');

  el('h2', 'meciuri directe', null, section);
  const row = el('div', null, 'head-to-head', section);
  const score = el('strong', 'vs.', 'head-score');
  score.setAttribute('aria-live', 'polite');
  const selects = historyPair.map((key, index) => {
    if (index === 1) row.append(score);
    const select = el('select', null, null, row);
    select.setAttribute('aria-label', index ? 'al doilea jucător' : 'primul jucător');
    el('option', index ? 'al doilea jucător' : 'primul jucător', null, select).value = '';
    for (const [value, label] of names) el('option', label, null, select).value = value;
    select.value = key;
    select.onchange = () => {
      const other = 1 - index;
      if (select.value && select.value === historyPair[other]) historyPair[other] = historyPair[index];
      historyPair[index] = select.value;
      historyLimit = 5;
      update();
    };
    return select;
  });

  const matchCount = metric(section, log.length, 'total meciuri');
  const panel = el('div', null, 'h2h-panel', section);
  const bar = el('div', null, 'h2h-bar', panel);
  bar.setAttribute('aria-hidden', 'true');
  const segments = selects.map(() => el('strong', null, null, bar));
  const empty = el('span', 'niciun meci direct', 'h2h-empty', panel);
  const legend = el('div', null, 'h2h-legend', panel);
  const labels = selects.map(() => el('span', null, null, legend));
  el('h2','rezultate','results-heading',section);
  const list = el('div', null, 'result-list', section);
  const noMatches = el('p','niciun rezultat pentru această selecție.','muted',section);
  const more = button('arată mai mult', 'history-more', section, () => {
    historyLimit += 10;
    update();
  });
  const dates = new Intl.DateTimeFormat('ro-RO', {dateStyle:'short'});
  const times = new Intl.DateTimeFormat('ro-RO', {timeStyle:'short'});
  function update() {
    const wins = [0, 0];
    const selected = historyPair.filter(Boolean);
    const comparing = selected.length > 0;
    const sides = historyPair.map(key => names.get(key) ?? 'ceilalți');
    const opponentSide = historyPair.indexOf('');
    function winnerSide(winner) {
      const side = historyPair.indexOf(winner);
      return side >= 0 ? side : opponentSide;
    }
    const matches = log.filter(match => {
      const players = [playerNameKey(match.a), playerNameKey(match.b)];
      return selected.every(key => players.includes(key));
    }).reverse();
    for (const match of matches) {
      const side = winnerSide(playerNameKey(match.w));
      if (comparing && side >= 0) wins[side]++;
    }
    matchCount.hidden = comparing;
    panel.hidden = !comparing;
    list.replaceChildren();
    noMatches.hidden = matches.length > 0;
    for (const match of matches.slice(0,historyLimit)) {
      const row = el('div',null,'result-line',list);
      const date = new Date(match.playedAt);
      const dated = Number.isSafeInteger(match.playedAt) && Number.isFinite(date.getTime());
      const active = match.t === tournament?.tid ? tournament?.results?.[match.id] : null;
      const time=el('time',null,'muted',row);
      if(dated){
        time.dateTime=date.toISOString();
        el('span',dates.format(date),null,time);
        el('span',times.format(date),null,time);
      }else time.textContent='dată necunoscută';
      if(match.duel)el('span','1v1','up',time);
      renderMatchResult(row, match.a, match.b, match.w, match.scores ?? active?.scores);
      if(journal.unlocked){
        const actions=el('div',null,'result-actions',row);
        const edit=button('✎','result-edit',actions,()=>editResult(match,active));
        edit.type='button';
        edit.title='editează rezultatul';
        edit.setAttribute('aria-label','editează rezultatul '+match.a+' – '+match.b);
        const remove=button('×','result-delete',actions,()=>{
          const affected=affectedResults(match.t,match.id);
          const lines=affected.map(m=>m.a+' '+(m.scores?.join('-')??'vs.')+' '+m.b+' ('+m.id+')');
          if(!confirm(['se șterg următoarele rezultate',...lines,'','elo-ul va fi recalculat. continui?'].join('\n')))return;
          journal.admin(rev=>journal.send('delete-result-v2',{tid:match.t,id:match.id},rev));
        });
        remove.type='button';
        remove.setAttribute('aria-label','șterge rezultatul '+match.a+' – '+match.b);
        remove.title='șterge rezultatul';
      }
    }
    more.hidden = matches.length <= historyLimit;
    selects.forEach((select, index) => { select.value = historyPair[index]; });
    const total=wins[0]+wins[1];
    empty.hidden = total > 0;
    bar.hidden = legend.hidden = total === 0;
    wins.forEach((count, k) => {
      segments[k].hidden = count === 0;
      segments[k].style.flexGrow = count;
      segments[k].textContent = count;
      const percent = total ? 100 * count / total : 0;
      labels[k].textContent = sides[k] + ' · ' +
        percent.toLocaleString('ro-RO', {maximumFractionDigits: 1}) + '%';
    });
    score.textContent = comparing ? wins.join(' – ') : 'vs.';
    score.setAttribute('aria-label', comparing ? sides[0]+': '+wins[0]+' victorii, '+
      sides[1]+': '+wins[1]+' victorii' : 'versus');
  }
  update();
}

function renderPlayerSummary(section, log, names) {
  const label = el('label', 'jucător', 'summary-filter', section);
  const select = el('select', null, null, label);
  for (const [key,name] of names) el('option', name, null, select).value = key;
  if (!names.has(summaryPlayer)) summaryPlayer = names.keys().next().value;
  select.value = summaryPlayer;
  const totals=el('div',null,'metrics history-metrics',section);
  const table = el('table', null, 'summary-table', section);
  const header = el('tr', null, null, el('thead', null, null, table));
  for (const title of ['adversar','meciuri','victorii','înfr.','% victorii']) {
    el('th', title, null, header).scope = 'col';
  }
  const body = el('tbody', null, null, table);
  function addRow(name, games, wins) {
    const row = el('tr', null, null, body);
    el('th', name, null, row).scope = 'row';
    for (const value of [games, wins, games-wins,
      (wins/games).toLocaleString('ro-RO',{style:'percent',maximumFractionDigits:1})]) {
      el('td', value, null, row);
    }
  }
  function update() {
    summaryPlayer = select.value;
    const opponents = new Map();
    let games = 0, wins = 0;
    for (const match of log) {
      const a = playerNameKey(match.a), b = playerNameKey(match.b);
      if (a !== summaryPlayer && b !== summaryPlayer) continue;
      const other = a === summaryPlayer ? b : a;
      const record = opponents.get(other) ?? {games:0, wins:0};
      const won = Number(playerNameKey(match.w) === summaryPlayer);
      record.games++;
      record.wins += won;
      opponents.set(other, record);
      games++;
      wins += won;
    }
    body.replaceChildren();
    totals.replaceChildren();
    metric(totals,games,'meciuri');
    metric(totals,wins,'victorii');
    metric(totals,(wins/games).toLocaleString('ro-RO',{style:'percent',maximumFractionDigits:1}),'rată de câștig');
    for (const [key,name] of names) {
      const record = opponents.get(key);
      if (record) addRow(name, record.games, record.wins);
    }
  }
  select.onchange = update;
  update();
}

function renderHistory(view, log, tournament) {
  view.replaceChildren();
  const section = el('section', null, 'surface history', view);
  section.setAttribute('aria-label','istoric meciuri');
  if (!log.length) {
    emptyState(section,'clock','niciun meci înregistrat','meciurile încheiate apar aici.');
    return;
  }

  const names = historyNames(log);
  const nav = el('div', null, 'segmented', section);
  nav.setAttribute('role','group');
  nav.setAttribute('aria-label','vizualizare istoric');
  const content = el('div', null, 'history-content', section);
  const modes = ['meciuri','sumar','recorduri','palmares','predicții'];
  const buttons = modes.map(mode => button(mode, '', nav, () => {
    if (historyMode === mode) return;
    if (mode === 'sumar') summaryPlayer = historyPair.find(Boolean) || summaryPlayer;
    historyMode = mode;
    show();
  }));
  function show() {
    buttons.forEach((btn,i) => {
      const active = historyMode === modes[i];
      btn.setAttribute('aria-pressed', String(active));
    });
    content.replaceChildren();
    if (historyMode === 'sumar') renderPlayerSummary(content, log, names);
    else if(historyMode!=='meciuri')renderStats(content,historyMode);
    else renderHeadToHead(content, log, tournament, names);
  }
  show();
}

