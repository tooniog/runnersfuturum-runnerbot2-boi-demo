import { fundingGap } from './boi-finance.mjs';

const currency = /(?:₦|NGN)\s*((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?)\s*(million|thousand|[mk])?(?![\w,.]\d|\w)/gi;
const labels = {
  equipment: /(?:equipment|machinery|quotation|project cost)(?:\s+(?:costs?|costing|is|of|was|to|now|at|revised))*\s*[:=]?\s*$/i,
  contribution: /(?:contribution|equity|contributing|contribute|has|have)(?:\s+(?:is|of|now|available))*\s*[:=]?\s*$/i,
  request: /(?:request(?:ing|ed)?|seeking|financing requirement)(?:\s+(?:is|of|now))*\s*[:=]?\s*$/i,
  otherCosts: /(?:delivery|other costs|installation)(?:\s+(?:costs?|another|of|is|now))*\s*[:=]?\s*$/i
};
export function readiness(input) {
  if (!['English','Plain English'].includes(input.language)) return null;
  const turns = [...input.history.filter(x => x.role === 'user').map(x=>x.content),input.message];
  const start = turns.findLastIndex(x => /\b(?:synthetic|fictional)\b/i.test(x));
  if (start < 0 || !/readiness pack|funding gap|reconcile the funding|handover|updated total project cost/i.test(input.message)) return null;
  const facts = {};
  for (const turn of turns.slice(start)) {
    const seen = new Set();
    for (const m of turn.matchAll(currency)) {
      const label = Object.keys(labels).find(k=>labels[k].test(turn.slice(0,m.index)));
      if (!label || seen.has(label) || /\b(?:or|range|between|instead of|not|approximately)\b/i.test(turn.slice(Math.max(0,m.index-25),m.index))) return {clarify:'Please restate the agreed synthetic figures with one NGN amount per label: equipment, contribution, request and any other costs.'};
      seen.add(label);
      const unit = (m[2]||'').toLowerCase();
      facts[label] = Number(m[1].replaceAll(',','')) * (unit.startsWith('m')?1e6:unit?1000:1);
    }
  }
  const missing = ['equipment','contribution','request'].filter(k=>facts[k]===undefined);
  if(missing.length) return {clarify:'Please supply these labelled synthetic NGN amounts: '+missing.join(', ')+'.'};
  let calc;
  try { calc = fundingGap(facts); } catch { return {clarify:'Please check the NGN inputs and totals. They exceed the supported synthetic range.'}; }
  const fmt=n=>'NGN '+n.toLocaleString('en-NG',{maximumFractionDigits:2});
  const lines = [
    'Applicant-reported synthetic inputs', 'Equipment: '+fmt(facts.equipment), 'Other costs stated: '+fmt(facts.otherCosts||0),
    'Available contribution: '+fmt(facts.contribution), 'Requested financing: '+fmt(facts.request),
    'Financial reconciliation','Total documented in this scenario: '+fmt(calc.total),'Funding gap: '+fmt(calc.gap),
    calc.difference>0?'Request exceeds the funding gap by '+fmt(calc.difference)+'. Are there additional evidenced project costs?':
    calc.difference<0?'Request falls short of the funding gap by '+fmt(-calc.difference)+'. How will the remaining cost be covered?':'The request matches the calculated funding gap.',
    'For human review','Confirm a dated quotation, evidence of the available contribution and cash-flow assumptions. Other costs are included only when stated.',
    'Official routing','MyBOI: https://onlineportal.boi.ng/','Intervention programmes: https://iprogrammes.boi.ng/','Business advisory: https://www.boi.ng/business-advisory/',
    'Preparation only. Figures are scenario inputs. Programme availability, eligibility and lending decisions require BOI verification.'
  ];
  return {facts,calc,lines};
}
