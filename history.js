let historyPair = ['', ''];
let historyLimit = 5;
const historyName = name => name.trim().toLocaleLowerCase('ro');

let historyMode = 'meciuri';
let summaryPlayer = '';

function historyNames(log) {
  const names = new Map();
  for (const match of log) {
    for (const name of [match.a, match.b]) names.set(historyName(name), name);
  }
  return new Map([...names].sort((a,b)=>a[1].localeCompare(b[1],'ro')));
}

function renderHeadToHead(section, log, tournament, names) {
  historyPair = historyPair.map(key => names.has(key) ? key : '');

  el('h3', 'meciuri directe', null, section);
  const row = el('div', null, 'head-to-head', section);
  const score = el('strong', 'vs.', 'head-score');
  score.setAttribute('aria-live', 'polite');
  const selects = historyPair.map((key, index) => {
    if (index === 1) row.append(score);
    const select = el('select', null, null, row);
    select.setAttribute('aria-label', index ? 'al doilea jucător' : 'primul jucător');
    el('option', '-neselectat-', null, select).value = '';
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

  const matchCount = el('strong', 'total meciuri: ' + log.length, null, section);
  const panel = el('div', null, 'h2h-panel', section);
  const bar = el('div', null, 'h2h-bar', panel);
  bar.setAttribute('aria-hidden', 'true');
  const segments = selects.map(() => el('strong', null, null, bar));
  const empty = el('span', 'niciun meci direct', 'h2h-empty', panel);
  const legend = el('div', null, 'h2h-legend', panel);
  const labels = selects.map(() => el('span', null, null, legend));
  const list = el('div', null, 'result-list', section);
  const more = button('arată mai mult', 'history-more', section, () => {
    historyLimit += 10;
    update();
  });
  const dates = new Intl.DateTimeFormat('ro-RO', {dateStyle:'short', timeStyle:'short'});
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
      const players = [historyName(match.a), historyName(match.b)];
      return selected.every(key => players.includes(key));
    }).reverse();
    for (const match of matches) {
      const side = winnerSide(historyName(match.w));
      if (comparing && side >= 0) wins[side]++;
    }
    matchCount.hidden = comparing;
    panel.hidden = !comparing;
    list.replaceChildren();
    for (const match of matches.slice(0,historyLimit)) {
      const row = el('div',null,'result-line',list);
      const date = new Date(match.playedAt);
      const dated = Number.isSafeInteger(match.playedAt) && Number.isFinite(date.getTime());
      el('time',dated ? dates.format(date) : '—',null,row);
      const winner = historyName(match.w);
      const active = match.t === tournament?.tid ? tournament?.results?.[match.id] : null;
      const scores = match.scores ?? active?.scores;
      const hasScore = Array.isArray(scores) && scores.length === 2;
      const pairing = el('span',null,'result-pair',row);
      pairing.title='câștigător: '+match.w;
      for (const [i,name] of [match.a,match.b].entries()) {
        const won=historyName(name)===winner;
        if(i) {
          pairing.append(' ');
          el('span',hasScore?scores.join('–'):'–','result-score',pairing);
          pairing.append(' ');
        }
        const player=el(won?'strong':'span',name,null,pairing);
        if(won) {
          const mark=el('span','✓','result-check');
          mark.setAttribute('aria-label','câștigător');
          if(i) player.append(' ',mark);
          else player.prepend(mark,' ');
        }
      }
      const side=winnerSide(winner);
      if(comparing&&side>=0) pairing.dataset.side=String(side);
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
  const label = el('label', 'jucător', null, section);
  const select = el('select', null, null, label);
  for (const [key,name] of names) el('option', name, null, select).value = key;
  if (!names.has(summaryPlayer)) summaryPlayer = names.keys().next().value;
  select.value = summaryPlayer;
  const table = el('table', null, null, section);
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
      const a = historyName(match.a), b = historyName(match.b);
      if (a !== summaryPlayer && b !== summaryPlayer) continue;
      const other = a === summaryPlayer ? b : a;
      const record = opponents.get(other) ?? {games:0, wins:0};
      const won = Number(historyName(match.w) === summaryPlayer);
      record.games++;
      record.wins += won;
      opponents.set(other, record);
      games++;
      wins += won;
    }
    body.replaceChildren();
    addRow('total', games, wins);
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
  const section = el('section', null, '', view);
  el('h2', 'istoric meciuri', null, section);
  if (!log.length) {
    el('p', 'niciun meci înregistrat încă.', null, section);
    return;
  }

  const names = historyNames(log);
  const nav = el('div', null, 'tabs', section);
  const content = el('div', null, null, section);
  const modes = ['meciuri','sumar'];
  const buttons = modes.map(mode => button(mode, '', nav, () => {
    if (historyMode === mode) return;
    if (mode === 'sumar') summaryPlayer = historyPair.find(Boolean) || summaryPlayer;
    historyMode = mode;
    show();
  }));
  function show() {
    buttons.forEach((btn,i) => {
      const active = historyMode === modes[i];
      btn.classList.toggle('primary', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    content.replaceChildren();
    if (historyMode === 'sumar') renderPlayerSummary(content, log, names);
    else renderHeadToHead(content, log, tournament, names);
  }
  show();
}
