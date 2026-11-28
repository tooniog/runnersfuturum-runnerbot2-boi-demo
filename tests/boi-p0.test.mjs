import test from 'node:test';
import assert from 'node:assert/strict';
import {intake} from '../lib/boi-intake.mjs';
import {reconcileEvidence} from '../lib/boi-evidence.mjs';
import {caseInstruction} from '../lib/boi-casework.mjs';
import {lookupOfficial} from '../lib/boi-official.mjs';
const ask=(message,history=[],language='English')=>intake({message,history:history.map(content=>({role:'user',content})),language});
test('unseen natural equipment figures persist from intake into handover',()=>{
 const opening='Our synthetic business wants equipment finance for a ceramic kiln in Osun. What do we need?';
 assert.equal(ask(opening).classification,'CLARIFY');
 const pack=ask('The kiln costs ₦8.4 million. We have ₦2.3 million and are requesting ₦6.4 million. Prepare a BDSP handover.',[opening]).pack;
 assert.equal(pack.calc.gap,6100000);assert.equal(pack.calc.difference,300000);
});
test('foreign or ambiguous amounts need clarification',()=>{
 assert.equal(ask('Readiness pack: kiln USD 240 and equipment NGN 10m. We have NGN 2m and request NGN 8m').classification,'CLARIFY');
});
test('case list does not perform a write when asking about a handover',()=>{
 assert.equal(caseInstruction('What is the handover status for SYN-307?').action,'list');
});
test('contradictory uploaded statements produce attributed findings and optional draft',async()=>{
 const docs=['Monthly sales 2026-08 NGN 123000','Monthly sales 2026-08 NGN 103000'].map((line,i)=>({name:i+'.txt',base64:Buffer.from(line).toString('base64')}));
 const r=await reconcileEvidence(docs,'Use document 2 as the authoritative figure');
 assert.equal(r.findings[0].spread,20000);assert.equal(r.drafts[0].value,103000);assert.equal(r.documents.length,2);
});
test('failed source retrieval is recorded per source',async()=>{
 const sources=await lookupOfficial(async()=>{throw Error('offline')});assert.ok(sources.every(s=>s.status==='unavailable'&&!s.excerpt));
});
import {supplierObligations} from '../lib/boi-obligations.mjs';
test('supplier reconciliation excludes future instalments',()=>{
 const r=supplierObligations({message:'Our synthetic supplier invoice total is NGN 9m. We paid a deposit of NGN 2m and will pay NGN 1m in March. Make an evidence checklist.',language:'English',history:[]});
 assert.match(r.answer,/Outstanding supplier obligation: NGN 7,000,000/);
});
