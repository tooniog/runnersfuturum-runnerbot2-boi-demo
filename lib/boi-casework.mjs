import {neon} from '@neondatabase/serverless';
import {fundingGap} from './boi-finance.mjs';
export function caseInstruction(message){
 const id=message.match(/\bSYN-\d{3,6}\b/i)?.[0].toUpperCase();
 if(!id&&!/\bassigned\b.{0,45}\b(?:cases|work|assignments)\b|\b(?:cases|work)\b.{0,30}\bassigned\b/i.test(message))return null;
 if(/^(?:please )?(?:accept|sign off)\b/i.test(message))return {id,action:'accept'};
 if(/^(?:please )?(?:attest|mark reviewed|record (?:a |my )?review)\b/i.test(message))return {id,action:'review'};
 if(/^(?:please )?(?:prepare|create|organise|organize)\b/i.test(message))return {id,action:'prepare'};
 return {id,action:'list'};
}
export async function executeCases(session,{id,action}){
 if(!['RUNNERS_ADMIN','BOI_REVIEWER','BOI_SIGNOFF'].includes(session.role)||session.sub.startsWith('legacy-'))return {status:403,answer:'A named, assigned synthetic case worker is required.'};
 if(['accept','review'].includes(action)&&!id)return {status:400,answer:'Specify the synthetic case identifier for this decision.'};
 const sql=neon(process.env.DATABASE_URL);
 // Tenant is fixed by this institution's server. The client cannot nominate a tenant or an actor.
 const rows=await sql`SELECT case_id,title,facts,missing_evidence,preparer,reviewer,approver FROM boi_demo_assignments_v1
 WHERE institution='BOI' AND (${id||null}::text IS NULL OR case_id=${id||null})
 AND ${session.sub} IN (preparer,reviewer,approver) ORDER BY case_id`;
 if(!rows.length)return {status:403,answer:'No assigned synthetic case is available for this request.'};
 if(action==='list'){
  const events=await sql`SELECT e.case_id,e.action,e.actor,e.artifact,e.occurred_at::text AS occurred_at
  FROM boi_demo_actions_v1 e JOIN boi_demo_assignments_v1 a USING(institution,case_id)
  WHERE institution='BOI' AND e.case_id=ANY(${rows.map(r=>r.case_id)}::text[])
  AND ${session.sub} IN (a.preparer,a.reviewer,a.approver) ORDER BY e.case_id,e.occurred_at`;
  const summary=rows.map(r=>{
   const trace=events.filter(e=>e.case_id===r.case_id);
   const pack=trace.find(e=>e.action==='prepare')?.artifact;
   return [r.case_id+' · '+r.title+' · missing: '+r.missing_evidence.join(', '),
    ...(pack?['Prepared funding gap: NGN '+pack.reconciliation.gap.toLocaleString('en-NG')+'. Open follow-up: '+pack.followUp.map(f=>f.request).join(', ')]:[]),
    ...trace.map(e=>e.action+' · '+e.actor+' · '+e.occurred_at)].join('\n');
  });
  return {status:200,answer:summary.join('\n\n'),records:events};
 }
 if(action==='accept'&&session.role!=='BOI_SIGNOFF')return {status:403,answer:'A separate evidence sign-off identity is required.'};
 const owner={prepare:'preparer',review:'reviewer',accept:'approver'}[action];
 if(rows.some(r=>r[owner]!==session.sub))return {status:403,answer:'This action requires the separately assigned '+owner+'.'};
 const previous={review:'prepare',accept:'review'}[action]||null;
 const writes=rows.map(r=>{
  const artifact={caseId:r.case_id,title:r.title,scope:'Synthetic preparation evidence only'};
  if(action==='prepare'){
   if(!['equipment','request','contribution'].every(k=>Number.isFinite(r.facts[k])))throw Error('INCOMPLETE_CASE');
   artifact.facts=r.facts;artifact.reconciliation=fundingGap(r.facts);artifact.followUp=r.missing_evidence.map(e=>({owner:session.sub,request:e,state:'OPEN'}));
  }
  return sql`INSERT INTO boi_demo_actions_v1(institution,case_id,action,actor,artifact)
  SELECT institution,case_id,${action},${session.sub},${JSON.stringify(artifact)}::jsonb FROM boi_demo_assignments_v1 a
  WHERE institution='BOI' AND case_id=${r.case_id} AND ${session.sub}=CASE ${action} WHEN 'prepare' THEN preparer WHEN 'review' THEN reviewer ELSE approver END
  AND (${previous}::text IS NULL OR EXISTS(SELECT 1 FROM boi_demo_actions_v1 e WHERE e.institution=a.institution AND e.case_id=a.case_id AND e.action=${previous} AND e.actor<>${session.sub}))
  ON CONFLICT DO NOTHING`;
 });
 await sql.transaction(writes);
 const saved=await sql`SELECT e.case_id,e.action,e.actor,e.artifact,e.occurred_at::text AS occurred_at FROM boi_demo_actions_v1 e JOIN boi_demo_assignments_v1 a USING(institution,case_id)
 WHERE institution='BOI' AND e.action=${action} AND e.actor=${session.sub} AND a.case_id=ANY(${rows.map(r=>r.case_id)}::text[])
 AND ${session.sub} IN (a.preparer,a.reviewer,a.approver) ORDER BY e.case_id`;
 if(saved.length!==rows.length)return {status:409,answer:'Required prior independent action is missing.'};
 const answer=saved.map(e=>{
  const a=e.artifact;
  return [e.case_id+' · '+a.title+' · '+action+' recorded by '+e.actor+' at '+e.occurred_at,
   ...(a.followUp?['Funding gap: NGN '+a.reconciliation.gap.toLocaleString('en-NG')+'. Request less gap: NGN '+a.reconciliation.difference.toLocaleString('en-NG')+'.','Open follow-up: '+a.followUp.map(f=>f.request+' ('+f.owner+')').join(', ')]:[])].join('\n');
 }).join('\n\n');
 return {status:200,answer:answer+'\nSynthetic preparation only. No lending decision, submission or notification.',records:saved};
}
