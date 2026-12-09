// Run with node regression.test.cjs. No production credentials or network needed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const context = vm.createContext({assert, structuredClone});
for (const name of ['ui','odds','elo','tournament','backup','events']) {
  vm.runInContext(fs.readFileSync(__dirname+'/'+name+'.js','utf8'),context,{filename:name+'.js'});
}
vm.runInContext(`
let state=null;
for(const target of [2,7,11]){
  assert(!raliuOdds.finished([target,target-1],target));
  assert(raliuOdds.finished([target+1,target-1],target));
  assert.equal(raliuOdds.calculate('a','b',null,null,[target+1,target-1],null,target).a,'indisponibil');
}
const players=Array.from('abcdefgh');
assert(applyEvent('start',{players,sizes:[2,2,2,2],adv:2,target:7},1,'test'));
function play(id){
  const matches=new Map();
  validateBackup({app:'raliu',v:1,tournament:state,elo:E},matches);
  const {a,b}=matches.get(id);
  assert(applyEvent('score',{tid:'test',id,a,b,winner:a,scores:[7,3]},2,id),id);
}
for(const id of ['g0-0','g1-0','g2-0','g3-0','0-0','0-1','0-2','0-3','1-0','1-1','3rd','2-0'])play(id);
function remove(id){
  return snapshotWithout('test',id,affectedResults('test',id));
}
const original=JSON.stringify({state,E});
const bronze=remove('3rd');
assert(bronze.tournament.results['2-0']);
assert(!bronze.tournament.results['3rd']);
assert.equal(bronze.elo.log.length,11);
const quarter=remove('0-0');
assert(quarter.tournament.results['1-1']);
assert(!quarter.tournament.results['1-0']);
assert(!quarter.tournament.results['2-0']);
assert(!quarter.tournament.results['3rd']);
assert.equal(JSON.stringify({state,E}),original);
assert.equal(remove('g0-0').elo.log.length,3);
assert(applyEvent('end',{tid:'test'}));
assert.equal(JSON.stringify(remove('3rd').elo),JSON.stringify(bronze.elo));
assert.equal(JSON.stringify(remove('0-0').elo),JSON.stringify(quarter.elo));
assert(applyEvent('restore',quarter));
play('0-0');
assert(applyEvent('undo',{tid:'test',id:'0-0'}));
assert(state.results['1-1']);
assert.equal(Object.values(E.r).reduce((sum,r)=>sum+r.g,0),2*E.log.length);
`,context);
console.log('regression checks passed');
