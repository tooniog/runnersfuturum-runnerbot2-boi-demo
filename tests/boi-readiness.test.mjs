import test from 'node:test';
import assert from 'node:assert/strict';
import {readiness} from '../lib/boi-readiness.mjs';
import {readinessFiles} from '../lib/boi-readiness-files.mjs';
import ExcelJS from 'exceljs';
const prompt='Prepare a fictional readiness pack: equipment NGN 12m, contribution NGN 3m, request NGN 10m.';
const ask=(message,history=[])=>readiness({message,history,language:'English'});
test('new synthetic case exports with reconciling formulas',async()=>{
 const p=ask(prompt);assert.equal(p.calc.gap,9e6);assert.equal(p.calc.difference,1e6);
 const files=await readinessFiles(p);const wb=new ExcelJS.Workbook();await wb.xlsx.load(Buffer.from(files[2].base64,'base64'));assert.equal(wb.worksheets[0].getCell('B8').result,1e6);
});
test('explicit delivery revision preserves existing figures',()=>assert.equal(ask('Delivery costs another ₦1 million. Calculate the updated total project cost.',[{role:'user',content:prompt}]).calc.difference,0));
test('missing or unlabelled amounts need clarification',()=>{assert.ok(ask('Fictional readiness pack: NGN 7m.').clarify);assert.ok(ask('Fictional readiness pack: equipment NGN 2m').clarify);});
