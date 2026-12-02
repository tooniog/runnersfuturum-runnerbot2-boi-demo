// Preserve the speaker and the original wording of each observation. Never infer
// ownership, location or causation while constructing the evidence supplied to the model.
export function applicantEvidence(content, turn) {
  const statements = content.trim().split(/(?<=[.!?;])\s+|\n+/u).filter(Boolean);
  return statements.map((statement, i) => '[User ' + turn + '.' + (i + 1) + '] ' + statement).join('\n');
}

export function groundingRules(language) {
  const rules = [
    'Use user-numbered statements as evidence. Previous assistant replies are tentative. Apply a correction only to the actor, event, location, time or amount the user changes. If the referent is ambiguous, ask. Do not transfer missing evidence between incidents.',
    'Keep a separate account for each party: identify owner, custodian, seller, buyer, payer and recipient only as supported. Changing viewpoint changes whose balances you describe, not title or the transaction. Delivery or possession alone establishes neither a sale nor a transfer of title.',
    'For revised amounts show the original basis, the change and the new amount with units. Track on-hand goods, earned sales, amounts due, settlements and refunds separately. A buyer payment is not automatically a remittance to the supplier. Label observed facts, inferred risks and proposed checks distinctly.',
    'Use exact direct URLs from supplied references when a route is needed. Cite MyBOI at its actual portal. Mention a programme only when relevant. Operational suggestions and arithmetic do not need an institutional citation.'
  ];
  if (!['English','Plain English'].includes(language)) rules.push(
    'Express these distinctions in the requested language using familiar words: loan = money borrowed to be repaid; financing = funding more broadly; repayment = paying back a borrowing; interest = charge for borrowing; collateral = asset pledged; guarantee = undertaking to answer for another party; inventory = goods on hand with ownership identified; revenue = earned sales, distinct from cash collected; refund = money returned; eligibility = meeting conditions subject to BOI review, never an approval.',
    'If a term has more than one meaning, use the surrounding facts and describe the concept plainly in the requested language. Ask a focused question in that language if the meaning remains uncertain. Never silently change a family or personal reference into a financial one.'
  );
  if (language==='Yoruba') rules.push('For a loan use owó tí a yá (borrowed money) or owó àwìn. Distinguish a person’s spouse, ìyàwó, from borrowing. Do not copy an ambiguous tone-marked spelling into a financial conclusion.');
  return rules.join('\n');
}
