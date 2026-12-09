'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8');
const start=html.indexOf('// BEGIN V548_OPTIONAL_LIBRARIES'),end=html.indexOf('// END V548_OPTIONAL_LIBRARIES');
assert(start>=0&&end>start);
const body=html.slice(start,end);
async function main(){
 const nodes=[],events={},timers=new Map();let seq=0,checks=0,clock=10000;
 const ok=x=>{assert.ok(x,'loader assertion '+(checks+1));checks++;};
 const win={addEventListener(k,fn){events[k]=fn;}},doc={getElementById(){return null;},head:{appendChild(t){nodes.push(t);}},createElement(){return {dataset:{},remove(){this.removed=true;}};}};
 new Function('window','document','setTimeout','clearTimeout','Date',body)(win,doc,(fn,ms)=>{timers.set(++seq,{fn,ms});return seq;},id=>timers.delete(id),{now:()=>clock});
 const fire=ms=>{const entry=[...timers.entries()].find(([,t])=>t.ms===ms);assert(entry,'timer '+ms);timers.delete(entry[0]);entry[1].fn();};
 ok(nodes.length===0);ok(typeof events.load==='function');
 const a=win.moitOptionalLoad('xlsx'),b=win.moitOptionalLoad('xlsx');ok(nodes.length===1);
 win.XLSX={};nodes[0].onload();ok(await a===true&&await b===true);ok(await win.moitOptionalLoad('xlsx')===true&&nodes.length===1);
 const c=win.moitOptionalLoad('canvas');nodes[1].onerror();ok(await c===false&&nodes[1].removed);
 const d=win.moitOptionalLoad('canvas');ok(nodes.length===3);win.html2canvas=()=>{};nodes[2].onload();ok(await d===true);
 events.load();ok([...timers.values()].some(t=>t.ms===1500));ok(nodes.length===3);
 clock+=1500;events.input();fire(1500);ok(nodes.length===3);ok([...timers.values()].some(t=>t.ms===500));
 clock+=500;fire(500);ok(nodes.length===3); // XLSX already ready
 clock+=250;fire(250);ok(nodes.length===3); // canvas already ready
 clock+=250;fire(250);ok(nodes.length===4); // jsPDF
 clock+=250;fire(250);ok(nodes.length===5); // PDF.js
 clock+=250;fire(250);ok(nodes.length===6); // html2pdf
 ok(nodes.slice(3).map(n=>n.dataset.moitOptional).join(',')==='jspdf,pdfjs,html2pdf');
 const e=win.moitOptionalLoad('pdfjs');ok(nodes.length===6);win.pdfjsLib={};nodes.find(n=>n.dataset.moitOptional==='pdfjs').onload();ok(await e===true);
 const g=win.moitOptionalLoad('jspdf');[...timers.values()].filter(t=>t.ms===20000).forEach(t=>t.fn());ok(await g===false);
 const stale=nodes.find(n=>n.dataset.moitOptional==='jspdf');ok(stale.removed&&stale.onload===null);
 const h=win.moitOptionalLoad('jspdf');ok(nodes.length===7&&nodes[6]!==stale&&nodes[6].dataset.moitOptional==='jspdf');win.jspdf={jsPDF(){}};nodes[6].onload();ok(await h===true);
 console.log('OPTIONAL_LIBRARY_ASSERTIONS='+checks);
}
main().catch(e=>{console.error(e);process.exitCode=1;});
