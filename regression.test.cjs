// Run with node regression.test.cjs. No production credentials or network needed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const context = vm.createContext({assert, structuredClone});
for (const name of ['ui','odds','elo','tournament','backup','forecast','events','stats']) {
  vm.runInContext(fs.readFileSync(__dirname+'/'+name+'.js','utf8'),context,{filename:name+'.js'});
}
vm.runInContext(`
let state=null;
for(const target of [2,7,11]){
  assert(raliuOdds.finished([target,target-1],target));
  assert.equal(raliuOdds.calculate('a','b',null,null,[target-1,target],null,target).a,'indisponibil');
  assert.equal(raliuOdds.calculate('a','b',null,null,[target-1,target-1],'0',target).a,'1.27x');
  assert(raliuOdds.finished([target+1,target-1],target));
  assert.equal(raliuOdds.calculate('a','b',null,null,[target+1,target-1],null,target).a,'indisponibil');
}
const players=Array.from('abcdefgh');
assert(applyEvent('start',{players,sizes:[2,2,2,2],adv:2,target:7},1,'test'));
function play(id){
  const matches=new Map();
  validateBackup({app:'raliu',v:1,tournament:state,elo:E},matches);
  const {a,b}=matches.get(id);
  assert(applyEvent('score',{tid:state.tid,id,a,b,winner:a,scores:[7,3]},2,id),id);
}
for(const id of ['g0-0','g1-0','g2-0','g3-0','0-0','0-1','0-2','0-3','1-0','1-1','3rd','2-0'])play(id);
function remove(id){
  return snapshotWithout('test',id,affectedResults('test',id));
}
const original=JSON.stringify({state,E});
const semi=E.log.find(m=>m.id==='1-0');
assert.throws(()=>resultCorrection({tid:'test',id:semi.id,scores:[2,7]}),/participanții/);
const finalEdit=resultCorrection({tid:'test',id:'2-0',scores:[6,7]});
assert.equal(finalEdit.tournament.results['2-0'].winner,E.log.at(-1).b);
assert.equal(JSON.stringify({state,E}),original);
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
assert(applyEvent('delete-result-v2',{tid:'test',id:'3rd'}));
assert.equal(JSON.stringify(E),JSON.stringify(bronze.elo));
assert(!applyEvent('delete-result-v2',{tid:'test',id:'3rd'}));
({state,E}=JSON.parse(original));
assert(applyEvent('end',{tid:'test'}));
const archived=remove('3rd').elo;
assert.equal(archived.log.at(-1).podium.places.length,2);
delete archived.log.at(-1).podium;
assert.equal(JSON.stringify(archived),JSON.stringify(bronze.elo));
assert.equal(JSON.stringify(remove('0-0').elo),JSON.stringify(quarter.elo));
assert(applyEvent('restore',quarter));
play('0-0');
assert(applyEvent('undo',{tid:'test',id:'0-0'}));
assert(state.results['1-1']);
const before=JSON.stringify(state);
const duel={tid:'1v1',id:'7',a:'ana',b:'radu',scores:[7,3],winner:'ana'};
assert(!applyEvent('score',{...duel,scores:[6,5]},3,'bad'));
assert(applyEvent('score',{...duel,scores:[7,6]},3,'duel1'));
assert(E.r.ana.e>1000&&E.r.radu.e<1000);
assert.equal(JSON.stringify(state),before);
assert.equal(playerStats().players.get('ana').wins,1);
assert(applyEvent('delete-result-v2',{tid:'duel-duel1',id:'0-0'}));
assert.equal(JSON.stringify(state),before);
assert(!E.log.some(m=>m.duel));
assert(applyEvent('end',{tid:'test'}));
assert(applyEvent('score',duel,5,'free'));
assert.equal(state,null);
assert.equal(playerStats().titles.length,0);
assert(applyEvent('start',{players:['ana','radu'],sizes:[2],adv:1,target:7},6,'cup'));
play('g0-0');
assert.equal(playerStats().titles.length,1);
assert.equal(playerStats().titles[0].places[0],'ana');
const stats=playerStats();
const ana=stats.players.get('ana');
assert.equal(ana.best,2);
assert.equal(ana.rating,E.r.ana.e);
assert.equal(ana.medals[0],1);
assert.equal(ana.scored,14);
assert.equal(ana.received,6);
assert.equal(stats.titles[0].opening.wins['0-1'],1);
const sample=titleSampler({...stats.titles[0],results:{}},null,stats.titles[0].opening);
assert(['ana','radu'].includes(sample()));
assert.equal(E.log.at(-1).favorite,'ana');
assert(applyEvent('end',{tid:'cup'}));
assert.equal(playerStats().titles.length,1);
assert(applyEvent('edit-result',{tid:'cup',id:'g0-0',scores:[6,7]}));
assert.equal(playerStats().titles[0].places[0],'radu');
assert.equal(E.log.at(-1).w,'radu');
assert(applyEvent('delete-result-v2',{tid:'cup',id:'g0-0'}));
assert.equal(playerStats().titles.length,0);
assert.equal(Object.values(E.r).reduce((sum,r)=>sum+r.g,0),2*E.log.length);
const unchanged=JSON.stringify(E);
const correction={tid:'duel-free',id:'0-0',scores:null,winner:'radu'};
assert.throws(()=>resultCorrection({...correction,scores:[7,7]}));
assert.equal(JSON.stringify(E),unchanged);
assert(applyEvent('edit-result',correction));
assert.equal(E.log.at(-1).w,'radu');
assert.equal(E.r.radu.w,1);
assert(applyEvent('edit-result',{...correction,scores:[7,3]}));
assert.equal(JSON.stringify(E),unchanged);
const cup={players:['ana','radu'],sizes:[2],adv:1,target:7};
const cancel={tid:'temporary',id:'tournament'};
const baseline=structuredClone(E);
assert(applyEvent('score',duel,9,'independent'));
const expected=structuredClone(E);
E=baseline;
assert(applyEvent('start',cup,7,'temporary'));
play('g0-0');
assert(applyEvent('score',duel,9,'independent'));
assert(!applyEvent('undo',{...cancel,tid:'other'}));
assert(applyEvent('undo',cancel));
assert.equal(state,null);
assert.equal(playerStats().titles.length,0);
assert.equal(JSON.stringify(E.r),JSON.stringify(expected.r));
assert.deepEqual(structuredClone(E.log.map(m=>m.t)),expected.log.map(m=>m.t));
assert(applyEvent('start',cup,10,'empty'));
assert(!applyEvent('undo',cancel));
assert(applyEvent('undo',{...cancel,tid:'empty'}));
assert.equal(state,null);
`,context);
console.log('regression checks passed');

// Exercise the browser codec against an in-memory immutable document store.
async function testStorage(){
  const docs=new Map();
  const read=async key=>({exists:()=>docs.has(key),data:()=>docs.get(key)});
  const api={
    doc:(_,collection,key)=>key,
    Bytes:{fromUint8Array:bytes=>({toUint8Array:()=>bytes})},
    getDocFromServer:read,
    runTransaction:(_,task)=>task({get:read,set:(key,data)=>docs.set(key,data)})
  };
  Object.assign(context,{crypto:require('node:crypto').webcrypto,Blob,Response,TextEncoder,
    CompressionStream,DecompressionStream,window:{addEventListener(){}},mockApi:api});
  const source=fs.readFileSync(__dirname+'/firebase.js','utf8');
  const codec=vm.runInContext(source.replace('return {start,send,admin,toggleAdmin,',
    'api=mockApi;return {storeBackup,readBackup,start,send,admin,toggleAdmin,')+'\njournal',context);
  const backup={app:'raliu',v:1,tournament:null,elo:{r:{},log:[],extra:'șț'.repeat(300000)}};
  const hashes=await codec.storeBackup(backup);
  assert(hashes.length>4);
  const count=docs.size;
  assert.equal(JSON.stringify(await codec.readBackup(hashes)),JSON.stringify(backup));
  await codec.storeBackup(backup);
  assert.equal(docs.size,count);
  docs.delete(hashes[0]);
  await assert.rejects(codec.readBackup(hashes),/fragment lipsă/);
  console.log('fragmented restore and deduplication passed');
}
testStorage().catch(error=>{console.error(error);process.exitCode=1});
