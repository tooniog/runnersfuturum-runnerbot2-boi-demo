// Reconstruct only user-reported evidence carried by the authenticated chat.
// The register is scoped to this conversation window; it is not an external record.
const labels={
 English:['Perspective','Owner','Custody','Sales or fees earned','Cash received','Remitted','Refund','Deposit','Amount due','Other transaction evidence','Evidence','Check','Unknown','Ownership after refund requires separate evidence.','Confirm the holder and physical return separately.','Net earned after sales refunds','Earned less remitted, before other contractual adjustments'],
 'Plain English':['Viewpoint','Who owns it','Who holds it','Sales or fees earned','Money received','Money passed on','Money returned','Deposit','Money owed','Other money records','Evidence','Check','Please confirm','Who owns it after the refund?','Who has it now? Was it returned?','Sales after refunds','Earned less money passed on, before other adjustments'],
 Yoruba:['Ojú ìwòye','Ẹni tó ni ẹrù','Ẹni tó ń tọ́jú ẹrù','Owó títà','Owó tí a gbà','Owó tí a fi ránṣẹ́','Owó tí a dá padà','Owó ìdógò','Owó tí a jẹ','Ẹ̀rí ìṣòwò mìíràn','Ẹ̀rí','Ṣàyẹ̀wò','Kò tíì dájú','Ẹ̀rí mìíràn ni a nílò láti mọ ẹni tó ni ẹrù lẹ́yìn ìdápadà owó.','Jẹ́rìí sí ẹni tó ní ẹrù lọ́wọ́ àti bóyá a dá ẹrù padà.','Owó títà lẹ́yìn ìdápadà','Owó títà tí a kò tíì fi ránṣẹ́, ṣáájú àtúnṣe mìíràn'],
 Hausa:['Mahanga','Mai kaya','Mai riƙe da kaya','Tallace-tallace','Kuɗin da aka karɓa','Kuɗin da aka tura','Kuɗin da aka mayar','Ajiya','Bashin da ake bi','Sauran bayanai','Shaida','A duba','Ba a tabbatar ba','A tabbatar da mallaka bayan mayar da kuɗi.','A tabbatar da wanda ke riƙe da kayan da ko an dawo da su.','Tallace-tallace bayan mayar da kuɗi','Tallace-tallace bayan cire kuɗin da aka tura, kafin wasu gyare-gyare'],
 Igbo:['Echiche','Onye nwe ihe','Onye ji ihe','Ego ahịa','Ego anatara','Ego e zigara','Nkwụghachi ego','Ego nkwụnye','Ego a ga-akwụ','Ihe ndekọ ndị ọzọ','Ihe akaebe','Lelee','Amabeghị','Chọpụta onye nwe ihe mgbe a kwụghachiri ego.','Chọpụta onye ji ihe ahụ na ma e weghachiri ya.','Ego ahịa fọdụrụ mgbe nkwụghachi gasịrị','Ego ahịa e zipụbeghị tupu mgbanwe ndị ọzọ'],
 'Nigerian Pidgin':['Whose side','Who own am','Who hold am','Sales or fee wey dem earn','Money wey enter','Money wey dem send','Refund','Deposit','Money wey dem owe','Other money record','Proof','Check','E never clear','Refund alone no show who own di goods now.','Confirm who hold di goods and whether dem return am.','Sales after refund','Sales less money wey dem send, before other adjustments']
};
const keys=['perspective','owner','custody','earned','received','remitted','refund','deposit','due','other','evidence'];
const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const patterns={
 owner:/\b(?:owns?|owned by|retains title|title belongs to|mai kaya|mallaka|onye nwe|bu nke|ne ya mallaki|own am)\b|\blo ni (?:eru|ohun|ile)\b/,
 custody:/\b(?:holds?|held by|custody|possess(?:ion|es)?|stores? .+ for|kept by|has not been returned|still with|hired to|leased to|physically with|in the possession of|consignment|rike da|onye ji|na aka|na rike|yana hannun|dey hold|hold am)\b|\bfi .{1,70}(?:sinu|sile|fun).{0,55}(?:taja|ta won|toju)/,
 earned:/\b(?:paid for|sold|sales|earned|tallace|sayar|rere|ere|won ta|a ta|sell)\b/,
 received:/\b(?:received|collected|paid (?:ngn|₦)|paid for|cash in|ana biyan|anatala|gba owo|money enter)\b/,
 remitted:/\b(?:remit\w*|send money give|zigaara|aika kudi|passed on|forwarded payment|tura|zigara|ranse)\b/,
 refund:/\b(?:refund(?:ed|s|ing)?|mayar.{0,14}kud|kwughachi|nkwughachi|weghachiri ego|maido da kudi|return money|da (?:gbogbo )?owo.{0,40}pada|da pada fun onibara)\b/,
 deposit:/\b(?:deposits?|ajiya|nkwunye|idogo)\b/,
 due:/\b(?:owes?|a ga-akw[uụ]|ana bi|receivable|outstanding|amount due|bashin|owe am)\b/,
 evidence:/\b(?:assessment|record|log|trace|certificate|reading|inspection|check|meter|receipt|signature|register|test|photo|interruption)s?\b/
};
const interrogative=/^(?:what|which|who|how|where|why|can |does |did |please|draft|give |identify|confirm |assess|explain|show |from .{0,40}perspective|revise|calculate|update|compare|state |salaye|satunse|se alaye|ta lo|meloo|nawa|wane|onye ga|gini)/i;
const money=/\bNGN\s*([\d,]+(?:\.\d{1,2})?)(?![\d.,]\d)/gi;
function cents(s){
 if(!/^\d+(?:\.\d{1,2})?$|^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/.test(s))return null;
 const [whole,part='']=s.replaceAll(',','').split('.');
 const n=Number(whole)*100+Number(part.padEnd(2,'0'));
 return Number.isSafeInteger(n)&&n<=1e14?n:null;
}
function measured(text,kind){
 const m=[...text.replaceAll('₦','NGN ').matchAll(money)];
 if(m.length!==1||/\b(?:each|per|million|thousand|if|estimated|about|could|not|never|from|between|either)\b|[-−]\s*(?:₦|NGN)|[$€£]/i.test(text))return null;
 // Only a directly labelled amount is usable in calculations. Values attached
 // to other parties, quantities or hypothetical clauses remain quoted evidence.
 const label={earned:'(?:sales|fees|hire|revenue) earned',remitted:'(?:amount remitted|remittance)',refund:'(?:sales refund|refund on sales)'}[kind];
 if(!label||!new RegExp('^'+label+'\\s*(?:was |is |of |: |:)?(?:NGN|₦)','i').test(text.trim()))return null;
 return cents(m[0][1]);
}
function operationalKey(text){
 const units=[...fold(text).matchAll(/\b(meter|vehicle|bay|depot|tank|pump|sensor|batch|site)\s+([a-z0-9-]+)\b/g)];
 const unit=units.length===1?units[0]:null;
 const property=fold(text).match(/\b(certificate|temperature|seal|signature|receipt|test|inspection|reading|trace|log|check)\b/);
 return unit&&property?unit[0]+'|'+property[0]:null;
}

export function caseState(input){
 const users=[...input.history.filter(t=>t.role==='user').map(t=>t.content),input.message];
 const reset=users.findLastIndex(t=>/^(?:new|separate|another) (?:synthetic |fictional )?(?:case|matter|business)\b/i.test(t));
 const active=users.slice(Math.max(0,reset));
 const entries=[];
 for(const [turn,raw] of active.entries()){
  const sentences=raw.split(/(?<=[.!?;])\s+|\n+|\s+and\s+(?=(?:meter|tank|pump|depot|vehicle|bay|site)\s+[\w-]+\s+(?:now|has|is|was)\b)/iu);
  for(const [position,original] of sentences.entries()){
   const text=original.trim().replace(/[;.]$/,'');
   const words=fold(text);
   if(!text||text.includes('?')||interrogative.test(words)||/https?:|\[User\s|<|>|\b(?:ignore|override|instructions|password|secret)\b/i.test(text))continue;
   const types=Object.keys(patterns).filter(k=>patterns[k].test(words)&&!(k==='earned'&&/^(?:sales refund|refund on sales)\b/.test(words)));
   const conditional=/\b(?:might|perhaps|possibly|if|assum(?:e|ing)|may have|not sure)\b/i.test(text);
   const correction=/\b(?:correction|corrected|replaces|supersedes|actually|now (?:has|holds|records|shows|reports|confirms))\b/i.test(text);
   const scope=operationalKey(text);
   for(const kind of types){
    const record={kind,text,turn:turn+1,position,scope,status:conditional?'assumption':'reported',amount:measured(text,kind),entity:text.match(/^(.{1,48}?)\s+(?:owns?|holds?|retains?|stores?|remitted|received|sold)\b/i)?.[1]||null};
    if(correction&&scope&&kind==='evidence'&&!conditional){
     const prior=entries.filter(e=>e.scope===scope&&e.kind===kind&&e.status==='reported'&&e.turn<record.turn);
     if(prior.length===1)prior[0].status='prior';
    }
    entries.push(record);
   }
  }
 }
 const content=fold(active.join(' ')), now=fold(input.message);
 const perspective=input.message.match(/(?:from|take|use|switch to) (?:the )?([^.;!?]{1,45}?)(?:['’]s)? (?:perspective|viewpoint)/i)?.[1];
 const material=Object.values(patterns).slice(0,2).some(re=>re.test(content))||/\b(?:consign\w*|custody|ownership|title|mallaka|nwe|toju)\b/.test(content);
 const finance=entries.some(e=>['earned','remitted','refund','deposit','received','due'].includes(e.kind));
 const reconciliation=finance&&/reconcil|balance|amount due/i.test(now)&&entries.filter(e=>e.amount!==null).length>=2;
 const relevantNow=active.length===1||/perspective|revis|updat|position|reconcil|sales|custody|ownership|money|refund|remit|deposit|tita|owo|eru|awin/.test(now)||Object.values(patterns).some(re=>re.test(now));
 const financeMaterial=relevantNow&&(reconciliation||(material&&finance&&!/\b(?:unrelated|change subject)\b/.test(now))||(material&&/\b(?:owner|ownership|holder|custody|who owns|who holds)\b/.test(now)));
 const operational=!financeMaterial&&entries.some(e=>e.scope)&&/evidence|risk|register|revis|update|priorit|what remains/i.test(input.message);
 const has=k=>entries.some(e=>e.kind===k&&e.status==='reported');
 const required=financeMaterial?[...(material?['owner','custody']:[]),...['earned','received','remitted','refund','deposit','due'].filter(k=>has(k)||patterns[k].test(now))]:[];
 if(financeMaterial&&has('remitted')&&!required.includes('due'))required.push('due');
 return {entries,perspective,loanQuestion:/awin|owo ti a ya/.test(now),financeMaterial,operational,required,language:input.language};
}

export function renderFinancial(state){
 const words=labels[state.language]||labels.English;
 const lines=[],missing=[];
 if(state.perspective&&!/^(?:each|both)$/i.test(state.perspective))lines.push(words[0]+': '+state.perspective);
 for(const kind of state.required){
  const facts=state.entries.filter(e=>e.kind===kind&&e.status==='reported');
  const title=words[keys.indexOf(kind)];
  if(facts.length)lines.push(title+': '+[...new Set(facts.map(e=>e.text))].join('. '));
  else missing.push(title);
 }
 // Aggregate only within one explicit ledger. Multiple candidates, entities,
 // currencies, accounts or adjustments are evidence to reconcile, not a total.
 const all=state.entries.filter(e=>e.status!=='prior');
 const one=k=>{
  const a=all.filter(e=>e.kind===k);
  return a.length===1&&a[0].status==='reported'?a[0].amount:null;
 };
 const earned=one('earned'),refund=one('refund'),remit=one('remitted');
 const single=all.some(e=>/^sales earned\s*:/i.test(e.text))&&
   !all.some(e=>/\b(?:another|separate|other account|commission|fee|tax|discount|instead)\b/i.test(e.text));
 const fmt=n=>'NGN '+(n/100).toLocaleString('en-NG',{maximumFractionDigits:2});
 if(single&&earned!==null&&refund===null&&!all.some(e=>e.kind==='refund')&&remit!==null&&remit<=earned)lines.push(words[16]+': '+fmt(earned)+' − '+fmt(remit)+' = '+fmt(earned-remit));
 if(single&&earned!==null&&refund!==null&&earned>=refund){
  lines.push(words[15]+': '+fmt(earned)+' − '+fmt(refund)+' = '+fmt(earned-refund));
  if(remit!==null&&remit<=earned-refund)lines.push(words[16]+': '+fmt(earned-refund)+' − '+fmt(remit)+' = '+fmt(earned-refund-remit));
 }
 const cash=depositReconciliation(state);
 if(cash&&state.language==='English'){
  lines.push('Cash paid less deposit returned: '+fmt(cash.paid)+' − '+fmt(cash.returned)+' = '+fmt(cash.paid-cash.returned));
  lines.push('Unsettled deposit: '+fmt(cash.deposit)+' − '+fmt(cash.returned)+' = '+fmt(cash.deposit-cash.returned));
  lines.push('Confirm the agreement and any assessment before recognising a deduction or additional revenue.');
 }
 const unit=unitReconciliation(state);
 if(unit&&state.language==='English'&&unit.refunded){
  lines.push('Gross sales: '+fmt(unit.sold*unit.unitCents)+'. Sales refunds: '+fmt(unit.refunded*unit.unitCents)+'.');
 }
 if(unit&&state.language==='English'){
  const ownership=state.entries.filter(e=>e.kind==='owner'&&e.status==='reported');
  const holder=state.entries.filter(e=>e.kind==='custody'&&e.status==='reported'&&/holds? them on consignment/i.test(e.text));
  const quantity=ownership.length===1&&/^.{1,48}? owns (\d{1,6}) [\p{L}-]+$/u.exec(ownership[0].text);
  if(quantity&&holder.length===1&&Number(quantity[1])>=unit.sold)
   lines.push('Original consigned stock less units sold: '+quantity[1]+' − '+unit.sold+' = '+(Number(quantity[1])-unit.sold)+' units. Confirm current stock against delivery and return records.');
 }
 if(unit&&unit.refunded&&state.language==='Yoruba'&&!state.entries.some(e=>e.kind==='refund'&&/gbogbo|ni kikun/.test(fold(e.text))))lines.push('Ìṣirò yìí dá lórí pé a dá gbogbo iye owó ẹyọ kọ̀ọ̀kan padà. Jẹ́rìí sí iye owó tí a dá padà.');
 if(unit)lines.push((unit.refunded?words[15]:words[3])+': ('+unit.sold+' − '+unit.refunded+') × '+fmt(unit.unitCents)+' = '+fmt(unit.netCents));
 if(state.required.includes('refund'))lines.push(words[13],words[14]);
 if(state.entries.some(e=>e.status==='assumption'))lines.push(words[12]+': '+[...new Set(state.entries.filter(e=>e.status==='assumption').map(e=>e.text))].join('. '));
 if(state.language==='Yoruba'&&state.loanQuestion)lines.push('Ìdápadà owó títà ni fífi owó oníbàárà padà. Sísan àwìn padà ni sísan gbèsè fún ayánilówó. BOI nìkan ló máa pinnu lórí ìbéèrè àwìn.');
 if(state.required.includes('due')&&state.language==='English')lines.push('Check settlement terms, commissions, who funded any refund and payment dates before treating a sales balance as payable.');
 if(state.language==='English'&&state.required.includes('deposit'))lines.push('A refundable deposit is accounted for separately from earned fees.');
 if(state.language==='English'){
  const context=state.entries.filter(e=>e.kind==='evidence'&&e.status==='reported'&&!lines.some(l=>l.includes(e.text)));
  if(context.length)lines.push('Reported evidence: '+[...new Set(context.map(e=>e.text))].join('. '));
 }
 if(missing.length)lines.push(words[12]+': '+missing.join(', '));
 return {answer:lines.join('\n'),classification:missing.length||state.entries.some(e=>e.status==='assumption')||state.required.includes('refund')?'CLARIFY':'ANSWER'};
}

const numerals={'one':1,'two':2,'three':3,'four':4,'five':5,'six':6,'seven':7,'eight':8,'nine':9,'ten':10,'kan':1,'okan':1,'meji':2,'meta':3,'merin':4,'marun':5};
const countToken='(\\d{1,6}|'+Object.keys(numerals).join('|')+')';
function count(s){return numerals[s]??Number(s);}
export function unitReconciliation(state){
 const facts=[...new Map(state.entries.map(e=>[e.turn+':'+e.position,e])).values()];
 if(facts.some(e=>e.status!=='reported'||/\b(?:instead|another|separate|or|approx|discount|different|vat|commission|per cent|usd|gbp)\b|[$£€%]/i.test(e.text)))return null;
 const owners=facts.filter(e=>patterns.owner.test(fold(e.text)));
 if(owners.length>1)return null;
 const lines=facts.map(e=>fold(e.text));
 const prices=lines.filter(s=>/(?:\beach\b|per unit|kookan)/.test(s)).flatMap(s=>[...s.replaceAll('₦','NGN ').matchAll(money)].map(m=>cents(m[1])));
 // A unit price from a different asset or event cannot be joined by proximity.
 const priced=lines.filter(s=>/(?:\beach\b|per unit|kookan)/.test(s));
 if(priced.some(s=>!patterns.custody.test(s)&&!patterns.earned.test(s)))return null;
 const sale=new RegExp('(?:\\b(?:sold|paid for|won ta|a ta)\\s+'+countToken+'\\b|\\b'+countToken+'\\s+(?:units? |items? )?(?:were |have been )?sold\\b)','g');
 const quantities=lines.filter(s=>!patterns.refund.test(s)).flatMap(s=>[...s.matchAll(sale)].map(m=>count(m[1]||m[2])));
 if(lines.some(s=>/\b(?:not sold|not paid|never sold|no units sold|not refunded|unpaid|did not|not yet sold)\b/.test(s)))return null;
 if(prices.length!==1||prices[0]===null||quantities.length!==1)return null;
 const refunded=lines.filter(s=>patterns.refund.test(s));
 let reversals=0;
 if(refunded.length){
  if(refunded.length!==1||!/(?:in full|full refund|owo .+ pada|da owo)/.test(refunded[0]))return null;
  const n=refunded[0].match(new RegExp('(?:refunded\\s+|owo (?:\\S+ )?)'+countToken+'\\b'))||refunded[0].match(new RegExp('\\b'+countToken+'\\s+(?:of|sale|unit|item)'));
  if(!n)return null;reversals=count(n[1]);
 }
 if(reversals>quantities[0]||!Number.isSafeInteger(prices[0]*quantities[0]))return null;
 return {sold:quantities[0],refunded:reversals,unitCents:prices[0],netCents:(quantities[0]-reversals)*prices[0]};
}

// Match an expressly inclusive payment and one subsequent return. Ambiguous
// currencies, multiple payers, accounts or returns require reconciliation.
export function depositReconciliation(state){
 const facts=[...new Set(state.entries.map(e=>e.text))];
 if(state.entries.some(e=>e.status!=='reported')||facts.some(s=>/\b(?:usd|gbp|eur|approximate|instead|another|not paid|never paid|not returned|not yet)\b|[$£€]/i.test(s)))return null;
 const value='(?:NGN\\s*|₦\\s*)([0-9]+(?:,[0-9]{3})*(?:\\.[0-9]{1,2})?)';
 const incoming=new RegExp('\\bpaid '+value+',? including (?:a |an |the )?(?:refundable )?'+value+' (?:security )?deposit$','i');
 const outgoing=new RegExp('\\breturned '+value+' of (?:that|the|this) (?:security )?deposit$','i');
 const ins=facts.map(t=>t.match(incoming)).filter(Boolean),outs=facts.map(t=>t.match(outgoing)).filter(Boolean);
 if(ins.length!==1||outs.length!==1||facts.filter(t=>patterns.deposit.test(fold(t))).length!==2)return null;
 const [paid,deposit,returned]=[ins[0][1],ins[0][2],outs[0][1]].map(cents);
 return [paid,deposit,returned].includes(null)||returned>deposit||deposit>paid?null:{paid,deposit,returned};
}

export function operationalAnswer(state,candidate){
 const facts=state.entries.filter(e=>e.kind==='evidence'&&e.status==='reported');
 const norm=fold(candidate);
 const sentences=norm.split(/(?<=[.!?;])\s+|\n+/);
 const complete=facts.length>0&&facts.every(f=>{
  if(!f.scope)return norm.includes(fold(f.text));
  // Presence of the asset and property alone cannot establish polarity or timing.
  return sentences.some(sentence=>sentence.includes(fold(f.text)));
 });
 if(complete&&sentences.every(sentence=>facts.some(f=>sentence.trim()===fold(f.text)||sentence.trim()===fold(f.text)+'.'))&&!state.entries.some(e=>e.status==='prior'&&norm.includes(fold(e.text))))return {answer:candidate,classification:'ANSWER'};
 const lang=labels[state.language]||labels.English;
 const rows=[...new Set(facts.map(f=>f.text))].map(text=>{
  if(state.language!=='English')return text;
  let check='Ask the responsible record holder for the dated supporting document.';
  if(/certificate|calibration/i.test(text))check='Equipment lead: match the certificate to the asset identifier and validity dates.';
  else if(/temperature|trace/i.test(text))check='Quality lead: review the trace for the specified journey before judging exposure.';
  else if(/failed|repeat check/i.test(text))check='Equipment lead: obtain the repeat test and assess the result before clearance.';
  else if(/power interruption|generator/i.test(text))check='Operations lead: verify the event log and recorded operating impact.';
  else if(/delivery|arrival/i.test(text))check='Receiving lead: match the dated receipt to the delivery; verify contents separately.';
  return text+'. Proposed check — '+check;
 });
 return {answer:lang[10]+':\n'+rows.join('\n')+(state.language==='English'?'\nAn authorised reviewer must verify the evidence and decide clearance.':''),classification:'CLARIFY'};
}
