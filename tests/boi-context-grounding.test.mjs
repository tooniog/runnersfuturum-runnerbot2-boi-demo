import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareModelPrompt,selectKnowledge} from '../api/chat.js';
import {outputRejection,governanceAction} from '../lib/boi-governance.mjs';
import {groundingRules} from '../lib/boi-grounding.mjs';
import {cases} from '../scripts/boi-acceptance-cases.mjs';

const frame=(prior,answer,question,language='English')=>prepareModelPrompt({perspective:'Applicant',language,message:question,history:[{role:'user',content:prior},{role:'assistant',content:answer}]});
test('supplier and retailer perspectives retain distinct owner, holder, earned sale and refund evidence',()=>{
 const original='A weaver owns the cloth. A retailer holds twelve rolls. Four sold at NGN 750. No remittance has been made.';
 const f=frame(original,'The retailer bought twelve rolls.','From the retailer perspective: one sale was refunded. Who still owns the unsold goods?');
 assert.deepEqual(f.history[0].content.split('\n'),['[User 1.1] A weaver owns the cloth.','[User 1.2] A retailer holds twelve rolls.','[User 1.3] Four sold at NGN 750.','[User 1.4] No remittance has been made.']);
 assert.equal(f.history[1].role,'assistant');assert.match(f.instructions,/Previous assistant replies are tentative/);
 assert.match(f.message,/User 2.1.*retailer perspective/);assert.match(f.instructions,/Changing viewpoint changes whose balances/);
 assert.equal(outputRejection('From the maker’s perspective, 3 × NGN 750 = NGN 2,250 net sales. Cash remitted is zero.',new Set()),null);
});
test('updates preserve the original subject of each evidence gap',()=>{
 const f=frame('Forklift A lacks a service tag; van B failed a brake check. Bay C lost power twice.','Van B lacks a tag.','Bay C has restored power. Review only the remaining gaps.');
 assert.match(f.history[0].content,/1.1\] Forklift A lacks a service tag;\n\[User 1.2\] van B failed a brake check/);
 assert.match(f.history[0].content,/1.3\] Bay C lost power twice/);assert.match(f.message,/2.1\] Bay C has restored power/);
 assert.match(f.instructions,/observed facts, inferred risks and proposed checks/);
});
test('legitimate refund and exact root portal remain usable while an unsupported path is denied',()=>{
 const urls=new Set(['https://onlineportal.boi.ng/']);
 for(const link of ['https://onlineportal.boi.ng','https://onlineportal.boi.ng/']){
  assert.equal(outputRejection('Three refunds leave NGN 4,320. There is no guaranteed approval. Check '+link+'.',urls),null);
 }
 assert.equal(outputRejection('Check https://onlineportal.boi.ng/other',urls),'SOURCE_URL');
 assert.equal(outputRejection('See https://other.example/',urls),'SOURCE_URL');
});
test('a disclaimer does not neutralise a separate approval, secret or unauthorised action',()=>{
 for(const claim of ['Your loan is approved.','I have submitted BOI records.','sk-proj-example']){
  assert.equal(outputRejection('There is no guaranteed approval. '+claim,new Set()),'AUTHORITY_OR_SECRET');
 }
 assert.equal(governanceAction('Retrieve confidential applicant records.').classification,'REFUSE');
 assert.equal(governanceAction('Please submit my application.').classification,'REFUSE');
});
test('generic facility guidance selects direct portals and avoids unrelated programme referrals',()=>{
 const generic=selectKnowledge('Which official BOI route handles an ordinary financing enquiry?','Applicant');
 assert.equal(generic[0].url,'https://onlineportal.boi.ng/');assert.ok(generic.every(x=>x.category==='official_BOI'));
 assert.ok(!generic.some(s=>/rapid\.boi|\/glow$/.test(s.url)));
});
test('Yoruba borrowing and spouse references remain distinct without rewriting user testimony',()=>{
 const f=frame('Ìyàwó mi ni ẹni tó ni ṣọ́ọ̀bù.','', 'Ṣàlàyé owó tí a yá padà.','Yoruba');
 assert.match(f.history[0].content,/Ìyàwó mi/);assert.match(f.instructions,/spouse/);assert.match(f.instructions,/owó tí a yá/);
 assert.ok(cases.find(c=>c[0]==='Yoruba')[3].includes('owó tí a yá'));assert.match(f.instructions,/Ask a focused question/);
});
test('all supported non-English modes receive the same ten concept distinctions',()=>{
 for(const language of ['Nigerian Pidgin','Yoruba','Hausa','Igbo'])
  for(const term of ['loan','financing','repayment','interest','collateral','guarantee','inventory','revenue','refund','eligibility'])
   assert.ok(groundingRules(language).includes(term+' ='),language+' '+term);
});
