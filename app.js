const $=id=>document.getElementById(id),names=$('names'),key='raliu-tournament-v2';
let state=null;try{state=JSON.parse(localStorage.getItem(key))}catch{}
function el(tag,txt,cls,parent){let e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;if(parent)parent.append(e);return e}
function button(txt,cls,parent,fn){let b=el('button',txt,cls,parent);b.onclick=fn;return b}

const navigation = [
 ['t','tour','tt',''],
 ['e','eloview','te','elo'],
 ['h','historyview','th','history']
];
const base = document.querySelector('base');
base.href = document.baseURI;
function routeTab(){
 const path = location.pathname.replace(/\/index\.html$/, '/').replace(/\/$/, '');
 const route = navigation.find(([,,,slug]) => new URL(slug,base.href).pathname.replace(/\/$/, '') === path);
 return route ? route[0] : 't';
}
let tab = routeTab();
const duelPanel=el('section',null,'duel-view',$('content'));
duelPanel.setAttribute('aria-label','meci 1v1');
const duelButton=button('1v1','primary',document.querySelector('.page-heading'),()=>{
 const url=new URL(location.href);
 url.hash=duelPanel.hidden?'1v1':'';
 window.history.pushState(null,'',url);
 tabs();
});
function tabs(){
 const duel=tab==='t'&&location.hash==='#1v1';
 duelButton.hidden=tab!=='t';
 duelButton.textContent=duel?'← turneu':'1v1';
 if(!duel&&!duelPanel.hidden){
  const form=duelPanel.querySelector('form.duel-setup');
  if(!form||(!form.hidden&&!form.dataset.edited))duelPanel.replaceChildren();
 }
 duelPanel.hidden=!duel;
 $('bk').hidden=tab!=='h'||!journal.unlocked;
 if($('admin-toggle'))$('admin-toggle').textContent=journal.unlocked?'ieși din administrare':'acces administrator';
 const title={t:duel?'1v1':'turneu',e:'clasament elo',h:'istoric'}[tab];
 $('page-title').textContent=title;
 document.title='raliu · '+title;
 for(const [value,view,control] of navigation){
  $(view).hidden=tab!==value||duel;
  if(tab===value)$(control).setAttribute('aria-current','page');
  else $(control).removeAttribute('aria-current');
 }
 if(duel){
  if(!duelPanel.hasChildNodes()){
   const players=entries();
   const target=$('target').valueAsNumber;
   openDuel(duelPanel,players.length===2?players:[],raliuOdds.validTarget(target)?target:11);
  }
  refreshDuel();
 }
 else if(tab==='e')eloRender();
 else if(tab==='h')renderHistory($('historyview'),E.log,state);
 else render();
}
for(const [value,,id] of navigation){
 const link=$(id);
 link.onclick=event=>{
  if(event.button!==0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)return;
  event.preventDefault();
  if(location.href!==link.href)window.history.pushState(null,'',link.href);
  tab=value;
  tabs();
  window.scrollTo(0,0);
 };
}
window.addEventListener('popstate',()=>{tab=routeTab();tabs()});

let quickWinner=false;
try{quickWinner=localStorage.getItem('raliu-quick-winner')==='1'}catch{}
const quickToggle=$('quick-winner');
quickToggle.setAttribute('aria-checked',String(quickWinner));
quickToggle.onclick=()=>{
 quickWinner=!quickWinner;
 try{localStorage.setItem('raliu-quick-winner',quickWinner?'1':'0')}catch{}
 quickToggle.setAttribute('aria-checked',String(quickWinner));
 if(tab==='t')tabs();
};

const settingsToggle=$('settings-toggle'),settingsMenu=$('settings-menu');
function settingsOpen(open){
 settingsMenu.hidden=!open;
 settingsToggle.setAttribute('aria-expanded',String(open));
}
if(journal.toggleAdmin){
 const login=button('acces administrator','',settingsMenu,()=>{
  settingsOpen(false);
  journal.toggleAdmin();
 });
 login.id='admin-toggle';
}
settingsToggle.onclick=()=>settingsOpen(settingsMenu.hidden);
document.addEventListener('click',e=>{if(!$('settings-control').contains(e.target))settingsOpen(false)});
$('settings-control').addEventListener('focusout',e=>{if(e.relatedTarget&&!$('settings-control').contains(e.relatedTarget))settingsOpen(false)});
$('settings-control').addEventListener('keydown',e=>{if(e.key==='Escape'){settingsOpen(false);settingsToggle.focus()}});

document.querySelector('.skip-link').addEventListener('click',event=>{
 event.preventDefault();
 $('content').focus();
});
names.oninput=()=>{$('error').textContent='';count()};

$('start').onclick=()=>{let players=entries();if(new Set(players.map(x=>x.toLocaleLowerCase('ro'))).size!==players.length){$('error').textContent='două nume coincid. adaugă o inițială ca să distingi jucătorii.';return}if(!players.every(safePlayer)){ $('error').textContent='nume invalid';return }
const target=$('target').valueAsNumber;
if(!raliuOdds.validTarget(target)){ $('target').reportValidity();return }
const groups=split(players);journal.send('start',{players:groups.flat(),sizes:groups.map(g=>g.length),target,adv:+$('adv').value})};
$('admin-cancel').onclick=()=>$('admin-login').close();
bk();tabs();journal.start();

