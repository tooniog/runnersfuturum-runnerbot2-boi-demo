import test from 'node:test';
import assert from 'node:assert/strict';
import {caseState,renderFinancial,operationalAnswer} from '../lib/boi-case-state.mjs';
import {services,serviceRequests,renderServices,serviceDestinationMatches} from '../lib/boi-services.mjs';
import {pairs} from '../scripts/boi-architecture-cases.mjs';
const state=(message,history=[],language='English')=>caseState({message,history,language});
const user=content=>({role:'user',content});
test('official destinations must belong to the named service',()=>{
 const wanted=serviceRequests('Where can I enquire about a facility?');
 assert.deepEqual(wanted.map(s=>s.name),['MyBOI']);
 for(const other of ['https://www.boi.ng/','https://onlineportal.boi.ng/unknown','https://glow.boi.ng/']){
  assert.equal(serviceDestinationMatches('MyBOI',other),false);
  assert.equal(renderServices('MyBOI is here.\n'+other,wanted),'MyBOI — https://onlineportal.boi.ng/');
 }
 for(const s of services)assert.ok(serviceDestinationMatches(s.name,s.url));
 assert.deepEqual(serviceRequests('GLOW').map(s=>s.name),['GLOW']);
 assert.equal(renderServices('[User 2.1] A receipt is missing.',[]),'A receipt is missing.');
});
for(const pair of pairs)test('public proposal offline content: '+pair.turns[0].slice(0,25),()=>{
 const history=[];
 for(const [idx,prompt] of pair.turns.entries()){
  const s=state(prompt,history,pair.language);
  const body=s.financeMaterial?renderFinancial(s):operationalAnswer(s,'');
  const answer=renderServices(body.answer,serviceRequests(prompt));
  for(const term of pair.checks[idx])assert.ok(answer.includes(term),term+' missing in '+answer);
  if(idx===1&&s.operational)assert.doesNotMatch(answer,/has no inspection/);
  history.push(user(prompt),{role:'assistant',content:answer});
 }
});
test('separate custody and ownership even when one is missing in each output language',()=>{
 for(const language of ['English','Plain English','Nigerian Pidgin','Hausa','Igbo','Yoruba']){
  for(const prompt of ['A courier holds a parcel. Who owns it?','The museum owns the bronze. Who holds it?']){
   const s=state(prompt,[],language);
   assert.deepEqual(s.required,['owner','custody']);assert.equal(renderFinancial(s).classification,'CLARIFY');
  }
 }
});
test('historical assistant is never evidence; hypotheses cannot establish a balance',()=>{
 const s=state('A distributor holds the stock. Perhaps sales earned NGN 80. Who owns it?',[
 {role:'assistant',content:'A distributor owns the stock. Sales earned: NGN 80.'}]);
 assert.ok(s.entries.every(e=>e.kind!=='owner'));assert.ok(s.entries.some(e=>e.status==='assumption'));
 assert.doesNotMatch(renderFinancial(s).answer,/ = /);
});
test('a property name on another asset cannot complete an evidence register',()=>{
 const s=state('Tank A has a missing seal record. Tank B has a signature record. Update the evidence register.');
 const candidate='Tank B has a missing seal record. Tank A has a signature record.';
 assert.equal(operationalAnswer(s,candidate).classification,'CLARIFY');
 const changed=state('Correction: Tank A now has a seal record. Update the register.',[user('Tank A has a missing seal record. Tank B has a signature record.')]);
 assert.equal(changed.entries.filter(e=>e.kind==='evidence'&&e.status==='prior').length,1);
});
test('payment inclusive of deposit and a later return have distinct balances',()=>{
 const history=[user('The theatre owns the lights leased to the band. Hire earned is NGN 150. The band paid NGN 240, including a refundable NGN 90 deposit.')];
 const s=state('Switch to the band’s perspective. The theatre returned NGN 35 of the deposit. No damage assessment exists. Reconcile the balances.',history);
 assert.match(renderFinancial(s).answer,/240 − NGN 35 = NGN 205/);
 assert.match(renderFinancial(s).answer,/90 − NGN 35 = NGN 55/);
 assert.match(renderFinancial(s).answer,/No damage assessment exists/);
});
test('matching true rows never validates an added false outcome',()=>{
 const s=state('Sensor A lacks a trace. Sensor B has a dated test. Update the evidence register.');
 const a=operationalAnswer(s,'Sensor A lacks a trace. Sensor B has a dated test. Sensor A passed its test.');
 assert.doesNotMatch(a.answer,/passed its test/);
});
test('unrelated service navigation is independent of prior financial evidence',()=>{
 assert.equal(state('Where is GLOW?',[user('A trader owns a truck. Sales earned: NGN 600.')]).financeMaterial,false);
});
test('a cash reversal does not add an item to the physical stock',()=>{
 const s=state('They refunded one of the sales in full. The item has not been returned. Revise the balances.',[user('A baker owns 22 baskets. A shop holds them on consignment at NGN 3 each. Customers paid for six. The shop has remitted nothing.')]);
 const answer=renderFinancial(s).answer;
 assert.match(answer,/22 − 6 = 16 units/);assert.match(answer,/NGN 15/);assert.match(answer,/Ownership after refund requires separate evidence/);
});
