import {PDFDocument, StandardFonts,rgb} from 'pdf-lib';
import {Document,Packer,Paragraph,HeadingLevel} from 'docx';
import ExcelJS from 'exceljs';
export async function readinessFiles(pack){
 const title='Synthetic applicant readiness pack';
 const doc=new Document({sections:[{children:[new Paragraph({text:title,heading:HeadingLevel.TITLE}),...pack.lines.map(text=>new Paragraph(text))]}]});
 const pdf=await PDFDocument.create(),font=await pdf.embedFont(StandardFonts.Helvetica);
 let page=pdf.addPage([595,842]);
 let y=790;page.drawText(title,{x:40,y,size:20,font,color:rgb(.06,.16,.27)});y-=38;
 const space=()=>{if(y<55){page=pdf.addPage([595,842]);y=790;}};
 for(const original of pack.lines){
  const line=original.replaceAll('₦','NGN ').normalize('NFKD').replace(/[^\x20-\x7E]/g,' ');space();
  let row='';
  for(const word of line.split(' ')){
   if(font.widthOfTextAtSize(row+' '+word,10)>510){page.drawText(row,{x:40,y,size:10,font});y-=15;row='';space();}
   row+=(row?' ':'')+word;
  }
  page.drawText(row,{x:40,y,size:10,font});y-=21;
 }
 const wb=new ExcelJS.Workbook(),s=wb.addWorksheet('Funding reconciliation');
 s.addRows([['Synthetic inputs and calculations','NGN'],['Equipment',pack.facts.equipment],['Other costs',pack.facts.otherCosts||0],['Contribution',pack.facts.contribution],['Request',pack.facts.request],
 ['Total cost',{formula:'SUM(B2:B3)',result:pack.calc.total}],['Funding gap',{formula:'MAX(0,B6-B4)',result:pack.calc.gap}],['Request less gap',{formula:'B5-B7',result:pack.calc.difference}]]);
 s.getColumn(1).width=36;s.getColumn(2).width=24;s.getColumn(2).numFmt='#,##0.00';s.getRow(1).font={bold:true};wb.calcProperties.fullCalcOnLoad=true;
 const buffers=[await pdf.save(),await Packer.toBuffer(doc),await wb.xlsx.writeBuffer()];
 return ['pdf','docx','xlsx'].map((ext,i)=>({name:'BOI-synthetic-readiness.'+ext,base64:Buffer.from(buffers[i]).toString('base64')}));
}

