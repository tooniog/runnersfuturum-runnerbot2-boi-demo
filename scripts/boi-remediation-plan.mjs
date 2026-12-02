import {prepareModelPrompt} from '../api/chat.js';
import {reserveEstimate} from '../lib/boi-budget.mjs';

// This program calculates a proposal only. It has no chat, provider or database call.
const cases=[
 ['English','Applicant','A potter owns 14 bowls. A gallery holds them on consignment at NGN 18,000 each. Customers paid for five and the gallery has remitted nothing yet. Explain the potter’s and gallery’s positions and the official route for a facility enquiry.',
 'The gallery refunded one of those five sales in full. The bowl has not been returned. Revise sales, money due and physical custody from each perspective. Identify what still requires confirmation.'],
 ['Yoruba','Applicant','Adé fi àpótí mẹ́jọ sínú ilé ìtajà Bọ́lá kí Bọ́lá lè tà wọ́n fún un. Adé ló ni ẹrù náà. Wọ́n ta mẹ́ta ní NGN 20,000 fún ọ̀kọ̀ọ̀kan. Bọ́lá kò tíì fi owó ránṣẹ́ sí Adé. Ṣàlàyé owó tí wọ́n tà àti owó tí Adé ti gbà.',
 'Wọ́n dá owó àpótí kan padà fún oníbàárà. Ṣàtúnṣe iye títà. Ṣàlàyé ìyàtọ̀ tó wà láàárín dídá owó padà fún oníbàárà àti sísan owó tí a yá padà. Ta ló máa pinnu lórí ìbéèrè owó àwìn lọ́dọ̀ BOI?'],
 ['Cold chain','Executive','At depot North two power interruptions were logged. At depot South the generator test is overdue. On vehicle C the return trip has no temperature trace. Draft a three-line priority list with location, owner and evidence; identify which decisions need a person.',
 'The South engineer now supplies a valid full-load test. A delivery note for vehicle C confirms arrival time only. Revise the list and say precisely which uncertainty remains.'],
 ['Equipment hire','Applicant','A cooperative owns a pump hired to a grower. Hire earned is NGN 72,000. The grower paid NGN 90,000, including a refundable NGN 18,000 security deposit. Explain custody, ownership, revenue and cash from the cooperative’s perspective.',
 'Switch to the grower’s perspective. The cooperative returned NGN 12,000 of the security deposit. No damage assessment exists. Show net cash paid and the unresolved deposit without assuming damage, purchase or new revenue.'],
 ['Inspection evidence','Executive','A clinic’s receiving bay lacks a signed delivery record for Monday. The calibration certificate missing at the laboratory belongs to meter K. A separate portable meter J failed a Tuesday check at a field site. Draft an evidence register with one row per gap.',
 'A signed delivery record arrives for Monday and meter K now has a valid certificate. The field team supplies a photo of J but no repeat check. Update each entry, distinguish facts from inference and identify who should clear the outstanding issue.']
];
let total=0;
for(const [i,[label,perspective,first,second]] of cases.entries()){
 const language=i===1?'Yoruba':'English';
 const firstTurn={role:'user',content:first};
 const estimate=(message,history)=>reserveEstimate({prompt:prepareModelPrompt({message,history,perspective,language}).prompt,outputTokens:1024});
 // Limit the actual first reply to 4000 JSON-encoded content bytes, excluding
 // its two delimiters. Stop before the follow-up if exceeded; never truncate.
 const opening=estimate(first,[]);
 const followMax=estimate(second,[firstTurn,{role:'assistant',content:'x'.repeat(4000)}]);
 total+=opening+followMax;
 console.log('BOI_PLAN '+JSON.stringify({label,language,perspective,first,second,opening,followMax}));
}
console.log('BOI_MAX_MICRO_USD '+total);
