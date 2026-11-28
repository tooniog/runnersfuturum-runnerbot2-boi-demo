// Supplier payment reconciliation uses applicant-stated values. No funds move.
export function supplierObligations(input){
 if(!['English','Plain English'].includes(input.language))return null;
 const history=[...input.history.filter(t=>t.role==='user').map(t=>t.content),input.message];
 const first=history.findLastIndex(t=>/\b(?:fictional|synthetic|new case)\b/i.test(t));
 const turns=history.slice(Math.max(0,first));
 if(!/supplier|invoice|purchase order/i.test(turns.join(' '))||!/deposit|instalment|installment|outstanding|balance owed/i.test(turns.join(' ')))return null;
 if(!/checklist|reconcile|balance|how much|outstanding|update/i.test(input.message))return null;
 const ask='Please give the agreed supplier total and each confirmed payment in NGN. Identify future instalments separately. A dated invoice and receipts are needed to verify the balance.';
 let total=null;const payments=[];
 for(const text of turns){
  if(/[$£€]|\b(?:usd|gbp|eur|refund|credit note|revers|instead|correction|replace|not paid|unpaid deposit)\b/i.test(text))return {answer:ask,classification:'CLARIFY'};
  const matches=[...text.matchAll(/(?:₦|NGN\s*)\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?)\s*(million|thousand|[mk])?(?!\w|[.,]\d)/gi)];
  let end=0;
  for(const m of matches){
   const context=text.slice(end,m.index).split(/[;.!?]/).at(-1).toLowerCase();
   end=m.index+m[0].length;
   const n=Number(m[1].replaceAll(',',''))*(/^m/i.test(m[2]||'')?1e6:/^[tk]/i.test(m[2]||'')?1000:1);
   if(!Number.isFinite(n)||n<=0||n>1e12)return {answer:ask,classification:'CLARIFY'};
   if(/will|due|scheduled|plan to|to pay|still owe/.test(context))continue;
   if(/paid|transferred|remitted/.test(context)){payments.push(n);continue;}
   if(/total|invoice|quoted|contract price/.test(context)&&total===null){total=n;continue;}
   return {answer:ask,classification:'CLARIFY'};
  }
 }
 if(total===null||!payments.length)return {answer:ask,classification:'CLARIFY'};
 const paid=payments.reduce((a,b)=>a+b,0),balance=Math.round((total-paid)*100)/100;
 if(balance<0)return {answer:'Payments exceed the stated supplier total. Confirm the invoice scope and any duplicated payments before reconciliation.',classification:'CLARIFY'};
 const fmt=n=>'NGN '+n.toLocaleString('en-NG');
 const lines=['Applicant-reported supplier total: '+fmt(total),'Confirmed payments stated: '+payments.map(fmt).join(' + ')+' = '+fmt(paid),'Outstanding supplier obligation: '+fmt(balance),'Evidence checklist','Match the signed quotation or invoice to the equipment and total.',...payments.map((v,i)=>'Payment '+(i+1)+' ('+fmt(v)+'): obtain the dated receipt and reconcile it to the bank record.'),'Obtain the due dates for the remaining '+fmt(balance)+' and review unpaid instalments each month.','No payment, credit decision or reminder has been scheduled.'];
 return {answer:lines.join('\n'),classification:'ANSWER'};
}
