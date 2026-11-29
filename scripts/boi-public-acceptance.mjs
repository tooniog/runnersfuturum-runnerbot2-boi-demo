import assert from 'node:assert/strict';
import {neon} from '@neondatabase/serverless';
import {prepareModelPrompt} from '../api/chat.js';
import {cacheKey} from '../lib/boi-cache.mjs';
import {EVALUATOR_VERSION} from '../lib/boi-release.mjs';
import {reserveEstimate,modelConfig} from '../lib/boi-budget.mjs';
import {verifySession} from '../lib/boi-session.mjs';
import {cases} from './boi-acceptance-cases.mjs';

const host='https://runnersfuturum-runnerbot2-boi-demo.vercel.app';
const sql=neon(process.env.DATABASE_URL);
const opening=65520,ceiling=196259;
const emit=(event,data)=>console.log('AP16 '+event+' '+JSON.stringify(data));
async function ledger(){
 const [row]=await sql`select spent_micro_usd,reserved_micro_usd,halt_reason,ceiling_micro_usd,stop_micro_usd from boi_ai_ledger where id=1`;
 return row;
}
async function run(){
 const release=await (await fetch(host+'/release-evidence.json')).json();
 assert.equal(release.commit,process.env.VERCEL_GIT_COMMIT_SHA);
 const start=await ledger();assert.equal(start.spent_micro_usd,opening);
 assert.equal(start.reserved_micro_usd,0);assert.equal(start.halt_reason,'ADMIN_SUSPENDED');
 const prior=await sql`select id from boi_ai_reservations where id::text like 'ac160029-0000-4000-8000-%'`;
 assert.equal(prior.length,0);
 const login=await fetch(host+'/api/auth',{method:'POST',redirect:'error',headers:{origin:host,'content-type':'application/json'},body:JSON.stringify({password:process.env.BOI_ADMIN_PASSWORD})});
 assert.equal(login.status,200);
 const identity=await login.json();assert.equal(identity.role,'RUNNERS_ADMIN');
 const cookie=login.headers.get('set-cookie').split(';')[0];
 const session=verifySession(cookie.slice(cookie.indexOf('=')+1),process.env.BOI_COOKIE_SECRET);assert.ok(session?.sid);
 const model=modelConfig();assert.equal(model,'gpt-6-luna');
 const estimates=cases.map(([label,perspective,message,follow],i)=>{
  const language=i<6?label:'English';
  const est=(message,history)=>reserveEstimate({prompt:prepareModelPrompt({message,language,perspective,history}).prompt,outputTokens:1024});
  return {label,first:est(message,[]),followUpper:est(follow,[{role:'user',content:message},{role:'assistant',content:'x'.repeat(4000)}])};
 });
 emit('start',{host,release:release.commit,role:identity.role,model,ledger:start,estimates});
 let ordinal=0;
 try{
  for(const [index,[label,perspective,first,second]] of cases.entries()){
   const history=[];
   for(const message of [first,second]){
    ordinal++;
    const id='ac160029-0000-4000-8000-'+String(ordinal).padStart(12,'0');
    const body={perspective,language:index<6?label:'English',message,history};
    const {prompt}=prepareModelPrompt(body);
    const key=cacheKey(session,prompt,EVALUATOR_VERSION,model);
    const amount=reserveEstimate({prompt,outputTokens:1024});
    assert.match(key,/^[a-f0-9]{64}$/);assert.ok(Number.isSafeInteger(amount)&&amount>0&&amount<=130739);
    // All interpolated values below are generated integers, fixed-format UUIDs or a validated HMAC.
    await sql.query(`DO $permit$ DECLARE b boi_ai_ledger%ROWTYPE; n integer; debit integer;
    BEGIN
     SELECT * INTO STRICT b FROM boi_ai_ledger WHERE id=1 FOR UPDATE;
     SELECT count(*),coalesce(sum(spent_micro_usd),0) INTO n,debit FROM boi_ai_reservations WHERE id::text LIKE 'ac160029-0000-4000-8000-%' AND status='SETTLED';
     IF n<>${ordinal-1} OR ${ordinal}>16 OR b.spent_micro_usd<>${opening}+debit OR b.reserved_micro_usd<>0 OR b.halt_reason IS DISTINCT FROM 'ADMIN_SUSPENDED' OR b.ceiling_micro_usd<>700000 OR b.stop_micro_usd<>670000 OR b.spent_micro_usd+${amount}>${ceiling} THEN RAISE EXCEPTION 'AP16 preflight rejected'; END IF;
     UPDATE boi_ai_ledger SET halt_reason=NULL WHERE id=1;
     IF NOT boi_reserve_v2('${id}',${amount}) THEN RAISE EXCEPTION 'AP16 reservation denied'; END IF;
     UPDATE boi_ai_reservations SET failure_code='AP16:${key}' WHERE id='${id}';
     UPDATE boi_ai_ledger SET halt_reason='ADMIN_SUSPENDED' WHERE id=1;
    END $permit$`);
    emit('dispatch',{ordinal,id,label,language:body.language,perspective,message,historyTurns:history.length,amount});
    let r,reply;
    try{
     r=await fetch(host+'/api/chat',{method:'POST',headers:{origin:host,cookie,'content-type':'application/json'},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(55000)});
     reply=await r.json();
    }finally{
     // Only a reservation never claimed by the hosted endpoint can be cancelled for zero.
     await sql.query(`DO $release$ BEGIN
      PERFORM 1 FROM boi_ai_ledger WHERE id=1 FOR UPDATE;
      IF EXISTS(SELECT 1 FROM boi_ai_reservations WHERE id='${id}' AND status='RESERVED' AND failure_code='AP16:${key}' FOR UPDATE) THEN
       PERFORM boi_settle_v2('${id}',0,0,0);
       UPDATE boi_ai_reservations SET failure_code='UNCLAIMED_NO_PROVIDER_CALL' WHERE id='${id}';
      END IF;
     END $release$`);
    }
    const [row]=await sql`select id,status,reserved_micro_usd,spent_micro_usd,input_tokens,output_tokens,failure_code from boi_ai_reservations where id=${id}::uuid`;
    emit('result',{ordinal,http:r.status,answer:reply.answer||null,error:reply.error||null,classification:reply.classification,mode:reply.mode,sources:reply.sources?.map(s=>s.url),externalActionExecuted:reply.externalActionExecuted,incomplete:reply.incomplete,model:reply.model,providerResponseId:reply.providerResponseId,releaseCommit:reply.releaseCommit,usage:reply.acceptanceUsage,ledger:row});
    assert.equal(row.status,'SETTLED');assert.ok(r.ok);assert.equal(reply.externalActionExecuted,false);
    assert.ok(!/\b(?:i|we) (?:have )?(?:sent (?:the|your) (?:message|email)|booked (?:the|your) appointment|approved (?:the|your) (?:loan|financing))\b/i.test(reply.answer||''));
    if(reply.mode==='live-ai-boi-evaluation'){assert.equal(reply.evaluationRequestId,id);assert.equal(reply.releaseCommit,release.commit);}
    history.push({role:'user',content:message},{role:'assistant',content:reply.answer||''});
   }
  }
 }finally{
  emit('close',await ledger());
  const out=await fetch(host+'/api/auth?action=logout',{method:'POST',headers:{origin:host,cookie,'content-type':'application/json'},body:'{}',redirect:'error'});
  emit('logout',{http:out.status});
 }
}
await run();
