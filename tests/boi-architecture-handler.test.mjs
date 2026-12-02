import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/chat.js';
import {makeSession,SESSION_COOKIE} from '../lib/boi-session.mjs';
import {pairs} from '../scripts/boi-architecture-cases.mjs';

test('authenticated chat delivers all six proposed turns with no provider or database access',async t=>{
 const secret='offline-fixture-cookie-secret-architecture-only';
 process.env.BOI_COOKIE_SECRET=secret;
 process.env.BOI_ALLOW_LEGACY_ACCESS='true';
 process.env.BOI_AI_ENABLED='false';
 t.mock.method(globalThis,'fetch',()=>{throw Error('unexpected network request');});
 const headers={host:'localhost:4300',origin:'http://localhost:4300',cookie:SESSION_COOKIE+'='+makeSession('EVALUATOR_OBSERVER',secret)};
 async function send(message,language,history,headersIn=headers){
  const res={setHeader(){},status(n){this.statusCode=n;return this;},json(body){return body;}};
  const result=await handler({method:'POST',headers:headersIn,body:{message,language,history,perspective:'Applicant'}},res);
  return {result,status:res.statusCode};
 }
 assert.equal((await send('Where is MyBOI?','English',[],{...headers,cookie:''})).status,401);
 for(const pair of pairs){
  const history=[];
  for(const [index,prompt] of pair.turns.entries()){
   const {status,result}=await send(prompt,pair.language,history);
   assert.equal(status,200);assert.equal(result.mode,'deterministic');assert.equal(result.externalActionExecuted,false);
   for(const term of pair.checks[index])assert.ok(result.answer.includes(term),term+' missing in '+result.answer);
   history.push({role:'user',content:prompt},{role:'assistant',content:result.answer});
  }
 }
 assert.equal(globalThis.fetch.mock.callCount(),0);
});
