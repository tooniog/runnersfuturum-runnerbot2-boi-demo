// Fixed destinations. Retrieved text is evidence only and is never sent to a tool runner.
import {createHash} from 'node:crypto';
const pages=[
 {title:'BOI Business Advisory',url:'https://www.boi.ng/business-advisory/',match:/BDSP.{0,100}(?:guide|assist|support)/i},
 {title:'BOI iProgrammes',url:'https://iprogrammes.boi.ng/',match:/iProgrammes.{0,130}intervention funds/i}
];
function plain(s){return s.replace(/<[^>]+>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/g,'&').replace(/&#8217;|&rsquo;/g,"'").replace(/\s+/g,' ').trim();}
export async function lookupOfficial(fetcher=fetch){
 return Promise.all(pages.map(async ({title,url,match})=>{
  try{
   const response=await fetcher(url,{redirect:'error',signal:AbortSignal.timeout(8500)});
   if(!response.ok||!response.headers.get('content-type')?.includes('text/html'))throw Error();
   const reader=response.body.getReader(), chunks=[];let size=0;
   while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>2000000){await reader.cancel();throw Error();}chunks.push(Buffer.from(value));}
   const bytes=Buffer.concat(chunks),html=bytes.toString('utf8').replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'');
   const paragraphs=Array.from(html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi),m=>plain(m[1]));
   const paragraph=paragraphs.find(t=>match.test(t));if(!paragraph)throw Error();
   return {title,url,checkedAt:new Date().toISOString(),status:'retrieved',excerpt:paragraph.split(/\s+/).slice(0,20).join(' '),sha256:createHash('sha256').update(bytes).digest('hex')};
  }catch{return {title,url,status:'unavailable',checkedAt:new Date().toISOString()};}
 }));
}
