const uiIcons = {
  "brand": "<svg class=\"icon \" aria-hidden=\"true\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M5 18V6h7a4 4 0 0 1 0 8H5m7 0 4 4\"/><circle cx=\"19\" cy=\"6\" r=\"1\" fill=\"currentColor\"/></svg>",
  "trophy": "<svg class=\"icon \" aria-hidden=\"true\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M7 4h10v6a5 5 0 0 1-10 0V4Zm0 2H4v2a4 4 0 0 0 4 4m9-6h3v2a4 4 0 0 1-4 4m-4 3v5m-4 0h8\"/></svg>",
  "chart": "<svg class=\"icon \" aria-hidden=\"true\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 20h16M6 16v-4m6 4V8m6 8V4\"/></svg>",
  "clock": "<svg class=\"icon \" aria-hidden=\"true\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"8\"/><path d=\"M12 8v4l3 2\"/></svg>",
  "options": "<svg class=\"icon \" aria-hidden=\"true\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 7h3m4 0h9M4 17h9m4 0h3\"/><circle cx=\"9\" cy=\"7\" r=\"2\"/><circle cx=\"15\" cy=\"17\" r=\"2\"/></svg>",
  "users": "<svg class=\"icon \" aria-hidden=\"true\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"9\" cy=\"8\" r=\"3\"/><path d=\"M3 19v-2a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v2m1-14a3 3 0 0 1 0 6m2 3a3 3 0 0 1 3 3v2\"/></svg>",
  "settings": "<svg class=\"icon \" aria-hidden=\"true\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M5 7h14M5 12h14M5 17h14m-9-12v4m5 1v4m-6 1v4\"/></svg>",
  "next": "<svg class=\"icon \" aria-hidden=\"true\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M5 12h14m-5-5 5 5-5 5\"/></svg>",
  "undo": "<svg class=\"icon \" aria-hidden=\"true\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M9 5 4 10l5 5m-5-5h10a5 5 0 0 1 0 10\"/></svg>",
  "star": "<svg class=\"icon \" aria-hidden=\"true\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3Z\"/></svg>",
  "trash": "<svg class=\"icon \" aria-hidden=\"true\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 7h16m-14 0 1 13h10l1-13M9 7V4h6v3m-5 3v7m4-7v7\"/></svg>",
  "lock": "<svg class=\"icon \" aria-hidden=\"true\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"6\" y=\"10\" width=\"12\" height=\"10\" rx=\"2\"/><path d=\"M9 10V7a3 3 0 0 1 6 0v3\"/></svg>",
  "close": "<svg class=\"icon \" aria-hidden=\"true\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m6 6 12 12M18 6 6 18\"/></svg>"
};
function icon(name) {
 const template = document.createElement('template');
 template.innerHTML = uiIcons[name];
 return template.content.firstElementChild;
}
function iconButton(name, label, parent, action) {
 const control = button(null, 'icon-button', parent, action);
 control.append(icon(name));
 control.setAttribute('aria-label', label);
 control.title = label;
 return control;
}
function metric(parent, value, label) {
 const tile = el('div', null, 'metric', parent);
 el('strong', value, null, tile);
 el('span', label, null, tile);
 return tile;
}
function emptyState(parent, symbol, title, description) {
 const panel = el('div', null, 'empty-state', parent);
 panel.append(icon(symbol));
 el('h3', title, null, panel);
 el('p', description, null, panel);
}

const playerNameKey = name => name.trim().toLocaleLowerCase('ro');

function renderMatchResult(parent, a, b, winner, scores) {
 const row = el('div', null, 'result-pair', parent);
 const winnerKey = playerNameKey(winner);
 const aWon = playerNameKey(a) === winnerKey;
 const bWon = playerNameKey(b) === winnerKey;

 function name(text, side, won) {
  const player = el(won ? 'strong' : 'span', text,
    'result-name result-name-' + side + (won ? ' result-winner' : ''), row);
  player.title = text;
  if (won) el('span', ' (câștigător)', 'sr-only', player);
 }

 name(a, 'a', aWon);
 const score = el('span', null, 'result-score', row);
 if (Array.isArray(scores) && scores.length === 2) {
  el('span', scores[0], aWon ? 'result-winner' : null, score);
  el('span', '-', null, score);
  el('span', scores[1], bWon ? 'result-winner' : null, score);
 } else {
  el('span', '–', 'result-no-score', score).setAttribute('aria-hidden', 'true');
  el('span', 'scor neînregistrat', 'sr-only', score);
 }
 name(b, 'b', bWon);
}

