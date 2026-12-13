function match(parent,a,b,id,label,duel=null){let r=duel?null:state.results[id],card=el('article',null,/^se joacă/.test(label)&&!r?'surface match-card now':'match-card',parent);el('small',label,'badge',card);
if(!duel && !r && a && b && transitionTimer!==undefined){
 card.classList.add('match-transition');
 card.firstChild.textContent='urmează în 1 secundă';
 card.setAttribute('role','status');
 el('p',a+' – '+b,null,card);
 return;
}
function win(winner,scores){if(duel)return duel.save(winner,scores);journal.send('score',{tid:state.tid,id,a,b,winner,scores})}
if(r){
 renderMatchResult(card,a,b,r.winner,r.scores);
}
else if(a&&b){
 const target=duel?.target??state.target??11;
 const players=[a,b];
 const hint=el('p','apasă pe câștigător',null,card);
 const playerRow=el('div',null,'match-players',card);
 const buttons=players.map(name=>button(name,'player',playerRow,()=>win(name,null)));
 const det=el('div',null,'score-entry',card);
 const scoreLabel=el('small',quickWinner?'sau introdu scorul':'introdu scorul','badge',det);
 const form=el('form',null,'scores',det);
 const steppers=[];
 const fields=players.map((name,k)=>{
  const group=el('div',null,'score-group',form);
  const label=el('label','scor pentru '+name,'sr-only',group);
  const row=el('div',null,'score-stepper',group);
  function stepButton(delta){
   const btn=button(delta<0?'−':'+',null,row,()=>{
    const value=input.valueAsNumber;
    input.value=String((Number.isNaN(value)?0:value)+delta);
    const other=fields[1-k];
    if(other.value===''&&!other.validity.badInput)other.value='0';
    input.dispatchEvent(new Event('input',{bubbles:true}));
   });
   btn.type='button';
   btn.setAttribute('aria-label',(delta<0?'scade':'adaugă')+' un punct pentru '+name);
   return btn;
  }
  const minus=stepButton(-1);
  const input=el('input',null,null,row);
  input.id='score-'+id+'-'+k;
  label.htmlFor=input.id;
  input.placeholder='0';
  steppers.push([minus,stepButton(1)]);
  Object.assign(input,{type:'number',inputMode:'numeric',min:'0',step:'1',required:true});
  input.dataset.k=JSON.stringify([draftScope(),id,a,b,k]);
  input.value=duel?'':drafts[input.dataset.k]||'';
  return input;
 });
 el('button','salvează scorul','primary save-score',form);
 const panel=el('div',null,'deuce-panel',det);
 const status=el('p',null,null,panel);
 status.setAttribute('aria-live','polite');
 const points=el('div',null,'advantage-controls',panel);
 const advantage=el('input',null,null,panel);
 advantage.type='hidden';
 advantage.dataset.k=JSON.stringify([draftScope(),id,a,b,'advantage']);
 advantage.value=duel?'':drafts[advantage.dataset.k]||'';
 const msg=el('div','','error',det);
 msg.setAttribute('role','alert');
 const read=()=>fields.map(f=>f.valueAsNumber);
 const isDeuce=s=>raliuOdds.validScore(s)&&s[0]===s[1]&&s[0]>=target-1;
 function point(k){
  const score=read();
  if(!isDeuce(score))return;
  if(advantage.value===score[0]+':'+k){
   score[k]+=2;
   win(players[k],score);
  }else{
   advantage.value=score[0]+':'+k;
   update();
  }
 }
 const left=button(a,'',points,()=>point(0));
 const equal=button('egal','',points,()=>{
  const score=read();
  if(!isDeuce(score)||!advantage.value)return;
  fields.forEach(field=>field.value=String(Number(field.value)+1));
  advantage.value='';
  update();
 });
 const right=button(b,'',points,()=>point(1));
 function update(){
  const score=read(),empty=fields.every(f=>!f.value&&!f.validity.badInput);
  fields.forEach((field,k)=>{
   const blank=!field.value&&!field.validity.badInput;
   const integer=Number.isSafeInteger(score[k])&&score[k]>=0;
   steppers[k][0].disabled=!integer||score[k]===0;
   steppers[k][1].disabled=!blank&&(!integer||score[k]===Number.MAX_SAFE_INTEGER);
  });
  const valid=raliuOdds.validScore(score);
  const tied=isDeuce(score);
  const token=advantage.value.split(':');
  if(!tied||token[0]!==String(score[0])||!['0','1'].includes(token[1]))advantage.value='';
  const side=advantage.value?token[1]:'',hasAdvantage=side!=='';
  playerRow.classList.toggle('deuce-players',tied);
  panel.hidden=!tied;
  scoreLabel.hidden=form.hidden=hasAdvantage;
  const controls=[left,right];
  controls.forEach((control,k)=>{
   control.style.visibility=hasAdvantage&&side!==String(k)?'hidden':'visible';
   control.textContent=hasAdvantage?'meci '+players[k]:'punct '+players[k];
  });
  equal.style.visibility=hasAdvantage?'visible':'hidden';
  status.textContent=hasAdvantage?'avantaj '+players[Number(side)]:'egalitate • '+score.join(' – ');
  hint.textContent=empty?(quickWinner?'apasă pe câștigător':'meciul urmează să înceapă'):valid&&raliuOdds.finished(score,target)?'joc încheiat la acest scor':'scor în joc';
  if(showOdds)hint.textContent+=empty?' • cote înainte de meci':' • cote live';
  const odds=showOdds?raliuOdds.calculate(a,b,E.r[nk(a)],E.r[nk(b)],empty?null:score,side,target):null;
  buttons.forEach((btn,k)=>{
   btn.disabled=!quickWinner||!empty;
   btn.replaceChildren();
   el('strong',players[k],null,btn);
   if(hasAdvantage&&side===String(k))el('span','AD','adv-mark',btn);
   if(odds){
    const price=el('span',k?odds.b:odds.a,'deuce-price',btn);
    if(price.textContent==='indisponibil')price.prepend(icon('lock'));
    if(odds.fav===players[k]){
     price.append(icon('star'));
     price.setAttribute('aria-label',price.textContent+' · favorit');
    }
   }
  });
  msg.textContent=(!empty&&!valid&&fields.every(f=>f.value||f.validity.badInput))?'introdu puncte întregi, de la zero.':'';
 }
 if(duel)card.addEventListener('refresh-duel',update);
 fields.forEach(f=>f.addEventListener('input',()=>{advantage.value='';update()}));
 update();
 form.onsubmit=e=>{
  e.preventDefault();
  const score=read();
  if(!raliuOdds.validScore(score)||!raliuOdds.finished(score,target)){
   msg.textContent='primul la '+target+', cu minimum două puncte diferență.';
   return;
  }
  const high=Math.max(...score),low=Math.min(...score);
  if(high!==Math.max(target,low+2)){
   msg.textContent='meciul s-ar fi încheiat mai devreme. verifică scorul.';
   return;
  }
  win(score[0]>score[1]?a:b,score);
 };
}
else el('p',(a||'în așteptare')+' vs. '+(b||'în așteptare'),null,card)}

let drafts={};
function draftScope(){return JSON.stringify(state?[state.tid||null,state.players,state.groups]:null)}
function clearDrafts(){drafts={};document.querySelectorAll('#board input[data-k]').forEach(i=>i.value='')}

