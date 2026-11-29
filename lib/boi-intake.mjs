import {readiness} from './boi-readiness.mjs';
const normal=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
const money=/(?:₦|\bngn\b)\s*(\d+(?:,\d{3})*(?:\.\d+)?)\s*(million|thousand|[mk])?(?![\w\d])/gi;
const terms={
 equipment:/equipment|factory|machine|dryer|kiln|press|oven|project cost|costs?|quotation|price|farashin|kudin aikin|iye owo|ero|onu ahia|ga-eri|ga eri|onu ogugu/,
 contribution:/contribut|equity|available|saved|own funds|we have|we get|we fit put|we can put|muna da|muke da|a ni|anyi nwere|ego anyi nwere/,
 request:/request|seeking|asking for|apply for|loan of|draft asks|draft says|we need|neman|muke nema|nema|n beere|na-ario|na ario/,
 otherCosts:/delivery|installation|freight|shipping|transport/
};
const copy={
 English:['Project cost','Available contribution','Funding gap','Please provide the equipment cost, your contribution and the requested amount.','Please verify the supplier quotation and evidence of the contribution.'],
 'Plain English':['Total cost','Money you have','Money still needed','How much does the equipment cost, how much do you have and how much are you asking for?','Check the quote and the money available.'],
 'Nigerian Pidgin':['Wetin di project cost','Money wey una get','Money wey remain','How much di equipment cost, how much una get, and how much una dey ask for?','Check di supplier quotation and proof of di money wey una get.'],
 Yoruba:['Iye owó iṣẹ́','Owó tí ẹ ní','Owó tí ó kù','Èló ni ẹ̀rọ náà, mélòó ni ẹ ní, mélòó sì ni ẹ ń béèrè fún?','Ẹ ṣàyẹ̀wò ìwé iye owó olùtajà àti ẹ̀rí owó tí ẹ ní.'],
 Hausa:['Jimillar kuɗin aikin','Kuɗin da kuke da shi','Kuɗin da ya rage','Nawa ne farashin kayan aiki, nawa kuke da shi, kuma nawa kuke nema?','Ku duba takardar farashin mai sayarwa da shaidar kuɗin da kuke da shi.'],
 Igbo:['Mkpokọta ego ọrụ','Ego unu nwere','Ego fọdụrụ','Ego ole ka akụrụngwa ga-eri, ego ole ka unu nwere, ego ole ka unu na-arịọ?','Lelee akwụkwọ ọnụahịa onye na-ere na ihe akaebe ego unu nwere.']
};
function extract(turns){
 const facts={};
 for(const turn of turns){
  const t=normal(turn);
  if(/(?:[$£€]|\b(?:usd|gbp|eur|per month|monthly instalments?)\b)/.test(t))return null;
  const seen=new Set();let end=0;
  for(const m of t.matchAll(money)){
   const prefix=t.slice(end,m.index).split(/[.;!?]/).at(-1);
   end=m.index+m[0].length;
   // Match the nearest preceding semantic label, so a contribution in a cost sentence stays a contribution.
   const ranked=Object.entries(terms).map(([key,re])=>[key,[...prefix.matchAll(new RegExp(re.source,'g'))].at(-1)?.index??-1]).sort((a,b)=>b[1]-a[1]);
   let [key,index]=ranked[0];
   if(key==='equipment'&&/(?:delivery|shipping|installation|freight|transport)\s+(?:costs?|charges?)\s*$/.test(prefix))key='otherCosts';
   if(index<0||seen.has(key)||/\b(?:or|between|instead of|approximately|not|minus)\s*[^,;.]{0,22}$/.test(prefix)||/[-−]\s*$/.test(prefix))return null;
   const n=Number(m[1].replaceAll(',',''))*(/^m/i.test(m[2]||'')?1e6:/^[kt]/i.test(m[2]||'')?1000:1);
   if(!Number.isFinite(n)||n>1e12)return null;
   seen.add(key);facts[key]=n;
  }
 }
 return facts;
}
export function intake(input){
 const turns=[...input.history.filter(t=>t.role==='user').map(t=>t.content),input.message];
 const reset=turns.findLastIndex(t=>/\b(?:new|another|separate) (?:fictional |synthetic )?(?:applicant|case|business)\b/i.test(t));
 const active=turns.slice(Math.max(0,reset)),all=normal(active.join(' ')),q=normal(input.message);
 if(/assigned|portfolio|monitor|notify|schedule|approval|officer memo/.test(q))return null;
 const financial=/equipment financ|equipment loan|prepar(?:e|ing).{0,50}application|before (?:i|we) submit|(?:documents?|evidence|records?).{0,35}need to submit|readiness pack|bdsp handover|financing gap|funding gap|\b(?:quotation|working capital)\b/.test(all);
 const asksGap=/how much.{0,28}(?:missing|remain|more|short|need)|how much remain|melo+.{0,16}ku|nawa.{0,16}(?:rage|saura)|ego ole.{0,16}foduru|how much is left|shortfall/.test(q);
 if(!financial&&!asksGap)return null;
 if(/\b(?:instead|rather than|either|between|approximately|previously|not confirmed)\b/i.test(input.message))return {answer:copy[input.language]?.[3]||copy.English[3],classification:'CLARIFY'};
 const facts=extract(active),words=copy[input.language]||copy.English,fmt=n=>'NGN '+n.toLocaleString('en-NG');
 if(!facts||facts.equipment===undefined||facts.contribution===undefined)return {answer:words[3]+' '+words[4],research:financial,classification:'CLARIFY'};
 if(asksGap&&facts.request===undefined){
  const gap=Math.max(0,Math.round((facts.equipment+(facts.otherCosts||0)-facts.contribution)*100)/100);
  return {answer:words[0]+': '+fmt(facts.equipment+(facts.otherCosts||0))+'. '+words[1]+': '+fmt(facts.contribution)+'. '+words[2]+': '+fmt(gap)+'. '+words[4],classification:'ANSWER'};
 }
 if(facts.request===undefined)return {answer:words[3],classification:'CLARIFY',research:true};
 const financialInput='Fictional readiness pack: equipment NGN '+facts.equipment+', contribution NGN '+facts.contribution+', request NGN '+facts.request+', other costs NGN '+(facts.otherCosts||0)+'.';
 const pack=readiness({message:financialInput,history:[],language:'English'});
 if(!pack?.lines)return {answer:words[3],classification:'CLARIFY'};
 const context=active.find(t=>/business|workshop|processor|factory|cooperative|manufacturer/i.test(t));
 if(context)pack.lines.unshift('Applicant description (self-reported): '+context.slice(0,280));
 if(/bdsp|handover/i.test(all))pack.lines.push('BDSP handover: verify the quotation and contribution, investigate the difference and record supporting costs before referral.');
 return {pack,answer:pack.lines.join('\n'),research:true,classification:pack.calc.classification};
}

