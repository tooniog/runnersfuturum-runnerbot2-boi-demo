import {createHash} from 'node:crypto';
import unzipper from 'unzipper';
import {SaxesParser} from 'saxes';
const amount=/(?:NGN|₦)\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?)\s*(million|thousand|[mk])?(?!\w|[.,]\d)/i;
async function part(zip,name){
 const file=zip.files.find(f=>f.path===name);
 if(!file)return '';
 let size=0;const chunks=[];
 for await(const chunk of file.stream()){
  size+=chunk.length;if(size>1024*1024)throw Error('Document part exceeds limit');chunks.push(chunk);
 }
 return Buffer.concat(chunks).toString('utf8');
}
// Read values as data. Do not evaluate formulas, relationships, macros or embedded instructions.
function xmlRows(xml,kind,strings=[]){
 const rows=[];let line='',cell='',type='',active=false,formula=false;const parser=new SaxesParser({xmlns:true});
 parser.on('doctype',()=>{throw Error('Unsupported XML declaration');});
 parser.on('opentag',n=>{
  if(n.local==='c'){type=n.attributes.t?.value||'';cell='';formula=false;}
  if(n.local==='f')formula=true;
  if(['t','v'].includes(n.local))active=true;
 });
 parser.on('text',s=>{if(active){if(kind==='sheet')cell+=s;else line+=s;}});
 parser.on('closetag',n=>{
  if(['t','v'].includes(n.local))active=false;
  if(n.local==='c')line+=' '+(formula?'[formula omitted]':type==='s'?(strings[Number(cell)]||''):cell);
  if(n.local===({doc:'p',sheet:'row',shared:'si'}[kind])){rows.push(line.trim());line='';}
 });
 parser.write(xml).close();return rows;
}
async function pdfRows(bytes){
 if(!bytes.subarray(0,5).equals(Buffer.from('%PDF-')))throw Error('Invalid PDF');
 const {getDocumentProxy}=await import('unpdf');
 const pdf=await getDocumentProxy(new Uint8Array(bytes),{isEvalSupported:false,useSystemFonts:false,useWasm:false,stopAtErrors:true});
 const rows=[];
 try{
  if(pdf.numPages>12)throw Error('PDF exceeds page limit');
  let count=0;
  for(let number=1;number<=pdf.numPages;number++){
   const page=await pdf.getPage(number);
   const content=await page.getTextContent();
   let row='',lastY=null,line=0;
   const flush=()=>{if(row.trim())rows.push({row:row.trim(),location:'page '+number+' line '+(++line)});row='';};
   for(const item of content.items){
    if(typeof item.str!=='string')continue;
    count+=item.str.length+1;
    if(count>120000)throw Error('PDF exceeds text limit');
    const y=item.transform[5];
    if(lastY!==null&&Math.abs(y-lastY)>2)flush();
    row+=(row?' ':'')+item.str;lastY=y;
    if(item.hasEOL)flush();
   }
   flush();page.cleanup();
  }
  if(!rows.length)throw Error('PDF needs selectable text');
  return rows;
 }finally{await pdf.destroy();}
}
async function lines(name,b){
 if(/\.pdf$/i.test(name))return pdfRows(b);
 if(/\.(txt|csv)$/i.test(name))return b.toString('utf8').split(/\r?\n/);
 if(!/\.(docx|xlsx)$/i.test(name))throw Error('Use text PDF, TXT, CSV, DOCX or XLSX.');
 const zip=await unzipper.Open.buffer(b);
 if(zip.files.length>250)throw Error('Too many archive parts.');
 if(/\.docx$/i.test(name))return xmlRows(await part(zip,'word/document.xml'),'doc');
 const strings=xmlRows(await part(zip,'xl/sharedStrings.xml')||'<sst/>','shared');
 const sheets=zip.files.filter(f=>/^xl\/worksheets\/sheet\d+\.xml$/.test(f.path));if(sheets.length>8)throw Error('Too many worksheets.');
 const out=[];for(const f of sheets){for(const [i,row] of xmlRows(await part(zip,f.path),'sheet',strings).entries())out.push({row,location:f.path.split('/').pop()+' row '+(i+1)});}
 return out;
}
const measures=[['equipment',/\b(?:equipment|machinery|kiln|dryer|press|oven)\b/i],['monthly sales',/\bmonthly (?:sales|revenue)\b/i],['contribution',/\b(?:contribution|equity)\b/i],['funding request',/\b(?:funding request|requested financing)\b/i]];
export async function reconcileEvidence(files,instruction=''){
 if(!Array.isArray(files)||files.length<2||files.length>3)throw Error('Select two or three synthetic supporting documents.');
 const entries=[],skipped=[],documents=[];
 for(const [i,f] of files.entries()){
  if(typeof f?.name!=='string'||f.name.length>100||typeof f.base64!=='string'||f.base64.length>350000)throw Error('Invalid attachment or attachment exceeds 256 KB.');
  const b=Buffer.from(f.base64,'base64'),source='Document '+(i+1);documents.push({source,name:f.name,sha256:createHash('sha256').update(b).digest('hex')});
  let found=0;for(const [idx,r] of (await lines(f.name,b)).entries()){
   const line=typeof r==='string'?r:r.row;
   // Only accept a labelled numeric row from a PDF. Prose cannot select a source or change a value.
   if(/\.pdf$/i.test(f.name)&&!/^(?:equipment(?: cost)?|machinery(?: cost)?|monthly (?:sales|revenue)|(?:(?:available|equity) )?contribution|funding request|requested financing)\s*[:·–-]?\s*(?:20\d\d[-/]\d{2}(?:[-/]\d{2})?\s*[:·–-]?\s*)?(?:NGN|₦)\s*[\d,.]+\s*(?:million|thousand|[mk])?\.?$/i.test(line))continue;
   const matches=measures.filter(([,re])=>re.test(line));
   const nums=[...line.matchAll(new RegExp(amount.source,'gi'))];
   if(matches.length!==1||nums.length!==1||/\b(?:not|approximately|between|forecast|quarterly|annual)\b|[-−]\s*(?:₦|NGN)|\[formula omitted\]/i.test(line))continue;
   const m=nums[0],n=Number(m[1].replaceAll(',',''))*(/^m/i.test(m[2]||'')?1e6:/^[kt]/i.test(m[2]||'')?1000:1);
   if(!Number.isSafeInteger(Math.round(n*100))||n>1e12)continue;
   const period=line.match(/\b20\d\d[-/]\d{2}(?:[-/]\d{2})?\b/)?.[0]||'unspecified';
   entries.push({source,location:typeof r==='string'?'line '+(idx+1):r.location,metric:matches[0][0],period,value:n});found++;
  }if(!found)skipped.push(source);
 }
 const findings=[];
 for(const [metric] of measures){
  const set=entries.filter(x=>x.metric===metric);if(new Set(set.map(x=>x.source)).size<2)continue;
  for(const period of new Set(set.map(x=>x.period))){
   const group=set.filter(x=>x.period===period);if(new Set(group.map(x=>x.source)).size<2)continue;
   const values=group.map(x=>x.value),spread=Math.round((Math.max(...values)-Math.min(...values))*100)/100;
   findings.push({metric,period,spread,entries:group});
  }
 }
 const answer=[...findings.map(f=>f.metric+' · '+f.period+': '+f.entries.map(x=>x.source+' '+x.location+' = NGN '+x.value.toLocaleString('en-NG')).join(' / ')+'. Range NGN '+f.spread.toLocaleString('en-NG')+'.'),
  ...(skipped.length?['No comparable labelled NGN values in '+skipped.join(', ')+'.']:[]),
  findings.length?'Confirm matching period, scope, units and the authoritative figure before correcting drafts.':'No comparable cross-document figures established. Provide matching labelled NGN values and reporting periods.',
  'Originals preserved. No credit assessment or automatic correction.'].join('\n');
 const selected=instruction.match(/(?:use|adopt) document ([1-3]) (?:as|for) (?:the )?(?:authoritative|corrected|reference)/i);
 const drafts=[];
 if(selected){
  const label='Document '+selected[1];
  for(const f of findings){
   const matching=f.entries.filter(e=>e.source===label);
   if(matching.length!==1||!f.spread)continue;
   const e=matching[0];drafts.push({metric:f.metric,period:f.period,value:e.value,source:label,location:e.location,status:'Draft for human review'});
  }
 }
 return {answer:answer+(drafts.length?'\nDraft reconciled values (user-selected source):\n'+drafts.map(d=>d.metric+' '+d.period+' = NGN '+d.value.toLocaleString('en-NG')+' from '+d.source+', '+d.location).join('\n'):''),documents,entries,findings,drafts};
}

