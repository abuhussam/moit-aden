'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium,firefox}=require('playwright');
const {fixture,origin}=require('./protected-navigation-browser.cjs');
const out=path.resolve(process.env.MOIT_EVIDENCE||'deep-tab-evidence');
fs.mkdirSync(out,{recursive:true});
const baseline=process.env.MOIT_DEEP_BASELINE;
const main=['overview','aggregator','reports','archive','price-register','admin-sections','comparator','campaigns','evidence'];
const sub=['merged_exec','gas_analytics','data_auditor','ai_analyst','fx_simulator','perf','disparity','fx_basket','gas_supply','period_cmp'];
(async()=>{for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){const browser=await engine.launch();try{for(const width of [360,1366]){
const ctx=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block',reducedMotion:'reduce'});
await ctx.route('**/*',fixture);
const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));p.on('dialog',d=>d.dismiss());
await p.goto(origin+'/ops.html');await p.locator('#opsEntryPinInput').fill('2468');await p.locator('#opsEntryUnlockBtn').click();await p.waitForFunction(()=>window.__moitOpsToken==='navigation-fixture'&&!document.getElementById('btnCloudSync').disabled);
const result={browser:name,width,panels:{},errors};
async function capture(key){
const panel=p.locator('#'+key);assert(await panel.isVisible(),key);await panel.scrollIntoViewIfNeeded();
const data=await panel.evaluate(el=>({controls:[...el.querySelectorAll('input[id],select[id],textarea[id],button[id]')].map(n=>n.id),tables:[...el.querySelectorAll('tbody[id]')].map(n=>({id:n.id,text:n.textContent.replace(/\s+/g,' ').trim()})),width:el.getBoundingClientRect().width,context:el.querySelector(':scope > .gx-deep-context')?.dataset.state||null}));
result.panels[key]=data;if(baseline&&!['tab-overview','tab-reports'].includes(key))assert.equal(data.context,'ready',key);
await p.screenshot({path:path.join(out,name+'-'+width+'-'+key+'.png'),animations:'disabled'});
}
for(const k of main){await p.locator('[data-tab="'+k+'"]').click();await capture('tab-'+k);}
await p.locator('[data-tab="reports"]').click();
for(const k of sub){await p.locator('[data-subrep="'+k+'"]').click();await capture('subrep-'+k);}
await p.locator('[data-tab="aggregator"]').click();
result.filter=await p.evaluate(()=>{const input=document.getElementById('aggPriceSearchInput'),arr=[],chartBefore=charts.aggGas,snapshotBefore=aggLastState;for(let i=0;i<50;i++){input.value=i%2?'اختبار غير موجود':'';const t=performance.now();input.dispatchEvent(new Event('input',{bubbles:true}));arr.push(performance.now()-t);}return {samples:50,p95:arr.sort((a,b)=>a-b)[47],sameSnapshot:snapshotBefore===aggLastState,sameChart:chartBefore===charts.aggGas,rows:document.getElementById('aggPricesTbody').textContent};});
if(baseline){const old=JSON.parse(fs.readFileSync(path.join(baseline,name+'-'+width+'.json'),'utf8'));
assert(result.filter.sameSnapshot);assert(result.filter.sameChart);assert.equal(result.filter.rows,old.filter.rows);
for(const key of Object.keys(result.panels)){assert.deepEqual(result.panels[key].controls,old.panels[key].controls,key+' control parity');}
for(const key of ['tab-aggregator','tab-archive','tab-price-register','tab-comparator','tab-campaigns','tab-evidence'])assert.deepEqual(result.panels[key].tables,old.panels[key].tables,key+' data parity');
assert.equal(await p.locator('#gxDirDailyGrid .gx-dir-daily').count(),8);
assert.equal(await p.locator('#gxDirDailyGrid [data-state="reported"]').count(),2);
assert.equal(await p.locator('#gxDirDailyGrid [data-state="missing"]').count(),6);
console.log('GX deep filter '+name+' '+width+' before='+old.filter.p95+' after='+result.filter.p95+' samples='+result.filter.samples);
await p.evaluate(()=>setSyncStatus('loading','fixture'));await p.waitForFunction(()=>document.querySelector('[data-gx-panel="tab-aggregator"]').dataset.state==='refreshing');
await p.evaluate(()=>setSyncStatus('error','fixture'));await p.waitForFunction(()=>document.querySelector('[data-gx-panel="tab-aggregator"]').dataset.state==='stale');
await p.locator('#btnLockOpsNow').click();await p.waitForFunction(()=>document.querySelector('[data-gx-panel="tab-aggregator"]').dataset.state==='unknown');
assert.equal(await p.locator('#gxDirDailyGrid [data-state="reported"]').count(),0);
}
assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,name+'-'+width+'.json'),JSON.stringify(result,null,2));await ctx.close();
}}finally{await browser.close();}}})().catch(e=>{console.error(e);process.exitCode=1});
