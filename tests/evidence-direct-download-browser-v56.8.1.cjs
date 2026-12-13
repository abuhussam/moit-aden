'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium,firefox}=require('playwright');
const {fixture,origin}=require('./protected-navigation-browser.cjs');
(async()=>{for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
 const browser=await engine.launch();try{
 const ctx=await browser.newContext({serviceWorkers:'block',acceptDownloads:true});
 const id='FixtureImageID_12345678',bytes=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=','base64');
 let downloads=0;
 await ctx.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin==='https://drive.google.com'){assert.equal(u.pathname,'/uc');assert.equal(u.searchParams.get('id'),id);assert.equal(u.searchParams.get('export'),'download');assert.equal(u.searchParams.get('resourcekey'),'0-Test_Key');assert(!u.searchParams.has('authuser'));downloads++;return route.fulfill({status:200,headers:{'content-type':'image/png','content-disposition':'attachment; filename="evidence-fixture.png"'},body:bytes});}return fixture(route);});
 const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));
 await p.goto(origin+'/ops.html');await p.locator('#opsEntryPinInput').fill('2468');await p.locator('#opsEntryUnlockBtn').click();await p.waitForFunction(()=>window.__moitOpsToken==='navigation-fixture'&&!document.getElementById('btnCloudSync').disabled);
 await p.evaluate(({id})=>{const url='https://drive.google.com/file/d/'+id+'/view?resourcekey=0-Test_Key&authuser=2';allEvidence=[{directorate:'المعلا',visitDate:'2026-12-13',firm:'منشأة اختبارية',type:'مخالفة تجريبية',status:'قيد المتابعة',photo1:url,labPhoto1Verified:true,photo2:url,labPhoto2Verified:false}];switchTab('evidence');document.getElementById('evDirFilter').value='all';document.getElementById('evTypeFilter').value='all';document.getElementById('evDateFrom').value='';document.getElementById('evDateTo').value='';document.getElementById('evSearchInput').value='';renderEvidence();},{id});
 const link=p.locator('#evTableBody [data-evidence-download="1"]');assert.equal(await link.count(),1);assert.equal(await p.locator('#evTableBody [data-evidence-download="2"]').count(),0);
 // Navigate through the exact rendered link in the same page for deterministic download-event ownership.
 // The real button uses a separate target to keep the dashboard open.
 const [download]=await Promise.all([p.waitForEvent('download',{timeout:20000}),link.evaluate(a=>{a.removeAttribute('target');a.click();})]);
 assert.equal(await download.failure(),null);assert.equal(download.suggestedFilename(),'evidence-fixture.png');assert.equal(downloads,1);
 const f=await download.path();assert(fs.readFileSync(f).equals(bytes));assert.deepEqual(errors,[]);
 await ctx.close();console.log('PASS '+name+' verified evidence direct download, exact synthetic bytes, unverified photo hidden');
 }finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1});
