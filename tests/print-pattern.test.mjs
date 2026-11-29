import test from 'node:test';
import assert from 'node:assert/strict';
import {PDFDocument} from 'pdf-lib';
import {printPdf} from '../print-pdf.mjs';
import {makeTemplates} from '../public/core.js';
test('print handles calibration, physical pitch, page count and confirmation',async()=>{
 const p={...makeTemplates()[0],w:104,h:104,grid:Array(104*104).fill(-1)};
 const pad=await PDFDocument.load(await printPdf(p,{mode:'pad',pitchX:2.6,pitchY:2.6,confirmed:'1'}));assert.equal(pad.getPageCount(),2);
 const calibration=await PDFDocument.load(await printPdf(p,{mode:'calibration',pitchX:2.6,pitchY:2.6}));assert.equal(calibration.getPageCount(),1);
 await assert.rejects(printPdf(p,{mode:'pad',pitchX:0,pitchY:2.6,confirmed:'1'}));await assert.rejects(printPdf(p,{mode:'pad',pitchX:2.6,pitchY:2.6}));
});
