// Navigation is application-owned. Source citations are maintained separately.
export const services = Object.freeze([
  {name:'BOI Customer Care',url:'https://onlineportal.boi.ng/pcm/contact',purpose:'Human assistance',enquiry:'customer care or contact',match:/\b(?:customer care|customer support)\b/i},
  {name:'RAPID',url:'https://rapid.boi.ng/',purpose:'Rural enterprise programme',enquiry:'named RAPID enquiry',match:/\bRAPID\b/i},
  {name:'GLOW',url:'https://glow.boi.ng/',purpose:'Guaranteed Loans for Women',enquiry:'named GLOW enquiry',match:/\bGLOW\b/i},
  {name:'BOI Business Advisory',url:'https://www.boi.ng/business-advisory/',purpose:'Business development support',enquiry:'BDSP and advisory enquiries',match:/\b(?:BDSP|business advisory)\b/i},
  {name:'iProgrammes',url:'https://iprogrammes.boi.ng/',purpose:'Intervention funds',enquiry:'intervention programmes',match:/\b(?:iprogrammes|intervention funds?)\b/i},
  {name:'MyBOI',url:'https://onlineportal.boi.ng/',purpose:'Facility enquiries and applications',enquiry:'ordinary facility navigation',match:/\bmyboi\b|\bfacilit(?:y|ies)\b.{0,45}\b(?:enquir\w*|portal|application|route)\b|\b(?:portal|route|enquir\w*)\b.{0,55}\bfacilit(?:y|ies)\b/i}
].map(Object.freeze));

export function serviceRequests(text){
  return services.filter(s=>s.match.test(text));
}

export function serviceDestinationMatches(name,destination){
  const service=services.find(item=>item.name===name);
  if(!service)return false;
  return destination===service.url || (service.url===destination+'/' && /^https:\/\/[a-z0-9.-]+$/i.test(destination));
}

export function renderServices(answer,requested){
  const clean=answer.replace(/\[User\s+\d+(?:\.\d+)*\]\s*/gi,'');
  // Remove generated service/destination associations as a paragraph, including
  // a bare link on a following line. Emit navigation only from selected records.
  const named=services.some(service=>clean.toLowerCase().includes(service.name.toLowerCase()));
  let body=clean;
  if(named || /portal|apply (?:via|at)/i.test(clean)){
    body=clean.split(/(?<=[.!?])\s+|\n+/).filter(line=>
      !services.some(service=>line.toLowerCase().includes(service.name.toLowerCase())) &&
      !/portal|apply (?:via|at)|https?:\/\//i.test(line)).join('\n');
  }
  return [body.trim(),...requested.map(s=>s.name+' — '+s.url)].filter(Boolean).join('\n');
}
