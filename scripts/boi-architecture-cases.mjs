// Public verification proposal only. This module never sends a request.
export const pairs=[
 {language:'English',turns:[
 'A printer owns a set of prints. A bookshop holds the prints. Sales earned: NGN 12,400. Amount remitted: NGN 3,100. Reconcile the figures and give the route for a facility enquiry.',
 'Sales refund: NGN 2,000. The print has not been returned. Update the reconciliation and identify what remains unknown.'],
 checks:[['12,400','3,100','9,300','https://onlineportal.boi.ng/','printer','bookshop'],['10,400','7,300','3,100','not been returned','Ownership after refund','settlement terms']]},
 {language:'Yoruba',turns:[
 'Kẹ́mi fi aṣọ sínú ilé ìtajà Délé kí Délé lè tà wọ́n fún un. Kẹ́mi ló ni ẹrù náà. Wọ́n ta méjì ní NGN 7,500 fún ọ̀kọ̀ọ̀kan. Délé kò tíì fi owó ránṣẹ́ sí Kẹ́mi. Ṣàlàyé owó títà àti ẹni tó ń tọ́jú ẹrù.',
 'Wọ́n dá owó aṣọ kan padà fún oníbàárà. Ṣàlàyé ìdápadà owó àti sísan owó tí a yá padà. Ta ló máa pinnu lórí ìbéèrè àwìn?'],
 checks:[['15,000','Ẹni tó ni ẹrù','Ẹni tó ń tọ́jú ẹrù','Délé kò tíì'],['7,500','Ẹni tó ń tọ́jú ẹrù','BOI nìkan','Jẹ́rìí']]},
 {language:'English',turns:[
 'Pump West has no inspection record. Meter East has a dated reading. Give an evidence register.',
 'Correction: Pump West now has a signed inspection record. Update the evidence register.'],
 checks:[['Pump West has no inspection record','Meter East has a dated reading'],['Pump West now has a signed inspection record','Meter East has a dated reading']]}
];
