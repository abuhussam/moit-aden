'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const dist = path.resolve(process.env.MOIT_DIST || 'hosting-dist');
const out = path.resolve(process.env.MOIT_EVIDENCE || 'navigation-evidence');
const contract = require('../docs/audit/government-experience/PROTECTED_NAVIGATION_CONTRACT.json');
const origin = 'http://localhost:17841';
const fixtures = ['المعلا', 'التواهي'].map((directorate, i) => ({
  directorate, visitDate: new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Aden' }),
  reportId: 'GX-fixture-' + i, revision: 1, prices: { f1: i ? 40000 : 12000 },
  extraDataJson: JSON.stringify({priceCatalogRevision:'v54.9'})
}));

async function fixture(route) {
  const req = route.request(), url = new URL(req.url());
  if (req.method() === 'GET' && url.origin === origin) {
    const name = url.pathname.slice(1);
    if (path.basename(name) !== name || !fs.existsSync(path.join(dist,name))) return route.abort();
    return route.fulfill({path:path.join(dist,name)});
  }
  if (req.method() === 'GET' && ['cdn.tailwindcss.com','cdn.jsdelivr.net','cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com'].includes(url.hostname)) return route.continue();
  if (url.hostname !== 'script.google.com' || req.method() !== 'POST') return route.abort();
  const body = req.postDataJSON();
  if (body.action === 'admin_verify_pin') return route.fulfill({json:{status:'success',valid:true,sessionToken:'navigation-fixture'}});
  if (body.sessionToken === 'navigation-fixture' && body.action === 'read_data') return route.fulfill({json:{
    status:'success',schemaVersion:'v53-integrity',reports:fixtures,evidenceRows:[],campaignRows:[],campaigns:[],exclusions:[],syncMeta:{days:body.days,complete:true}
  }});
  return route.fulfill({json:{status:'error',code:'UNSUPPORTED_FIXTURE_ACTION'}});
}

async function inspect(page, width) {
  await page.goto(origin+'/ops.html');
  await page.locator('#opsEntryPinInput').fill('2468');
  await page.locator('#opsEntryUnlockBtn').click();
  await page.waitForFunction(()=>window.__moitOpsToken==='navigation-fixture' && !document.getElementById('btnCloudSync').disabled);
  const groups = [['mainTabsTrack','data-tab','tab-','.tab-panel'],['reportsSubtabsTrack','data-subrep','subrep-','.subrep-panel']];
  const result = {};
  for (const [id,attr,prefix,panel] of groups) {
    if (attr === 'data-subrep') await page.locator('[data-tab="reports"]').click();
    const track=page.locator('#'+id), buttons=track.locator('['+attr+']');
    await track.scrollIntoViewIfNeeded();
    result[id]=await buttons.evaluateAll((bs,attr)=>bs.map(b=>{
      const style=getComputedStyle(b),r=b.getBoundingClientRect();
      return {key:b.getAttribute(attr),label:b.textContent.trim(),classes:b.className,badges:[...b.querySelectorAll('[id]')].map(e=>e.id),
        geometry:[r.width,r.height],styles:['color','backgroundColor','fontFamily','fontSize','padding','borderRadius','gap','direction'].map(k=>style[k])};
    }),attr);
    assert.deepEqual(result[id].map(b=>b.key),contract[id].map(b=>b.key));
    await track.screenshot({path:path.join(out,width+'-'+id+'.png'),animations:'disabled'});
    for (const {key} of result[id]) {
      await track.locator('['+attr+'="'+key+'"]').click();
      const visible=page.locator(panel+':not(.hidden)');
      assert.equal(await visible.count(),1);
      assert.equal(await visible.getAttribute('id'),prefix+key);
      if ([360,1366].includes(width)) {
        await visible.scrollIntoViewIfNeeded();
        await page.screenshot({path:path.join(out,width+'-'+prefix+key+'.png'),animations:'disabled'});
      }
    }
  }
  result.admin=await page.locator('#v564CommodityTab,#v564FxTab,#opsAdminViews551 button').evaluateAll(bs=>bs.map(b=>({id:b.id,text:b.textContent.trim()})));
  await page.locator('[data-tab="admin-sections"]').click();
  await page.locator('#v562FullDir').selectOption('المعلا');
  await page.locator('#v562FullDate').fill('2026-12-10');
  await page.locator('#v562FullGas').click();
  assert.equal(await page.locator('#gasOcrDirSelect').inputValue(),'المعلا');
  assert.equal(await page.locator('#gasOcrDateInput').inputValue(),'2026-12-10');
  assert.equal(await page.locator('#subrep-gas_analytics').isVisible(),true);
  await page.evaluate(()=>{
    _gasOcrExtractedRows=[{agent:'وكيل تجريبي متعدد الأسماء',loc:'عنوان اختباري',phone:'0770000000',qty:80,status:'صرف طبيعي',notes:'مراجعة',sourcePage:1,sourceRow:1}];
    renderGasOcrEditableTable();document.getElementById('gasOcrResultWrap').classList.remove('hidden');
  });
  const phone=page.locator('[data-ocr-f="phone"]').first();
  await phone.fill('0770000123');
  await phone.press('Tab');
  assert.equal(await page.evaluate(()=>_gasOcrExtractedRows[0].phone),'0770000123');
  await phone.scrollIntoViewIfNeeded();
  result.gas=await page.locator('#gasOcrRowsBody').evaluate(b=>({width:b.clientWidth,container:b.closest('table').parentElement.clientWidth,agentWidth:b.querySelector('[data-ocr-f="agent"]').clientWidth,phoneWidth:b.querySelector('[data-ocr-f="phone"]').clientWidth}));
  await page.screenshot({path:path.join(out,width+'-gas-review.png'),animations:'disabled'});
  return result;
}

module.exports = { fixture, origin };
if (require.main === module) (async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch();
  try {
    for(const [width,height] of [[360,640],[1366,768],[320,568],[393,851],[768,1024],[1920,1080]]){
      const ctx=await browser.newContext({viewport:{width,height},serviceWorkers:'block',reducedMotion:'reduce'});
      await ctx.route('**/*',fixture);
      const page=await ctx.newPage(),errors=[];
      page.on('pageerror',e=>errors.push(String(e)));
      const result=await inspect(page,width);
      result.pageErrors=errors;
      fs.writeFileSync(path.join(out,width+'.json'),JSON.stringify(result,null,2));
      assert.deepEqual(errors,[]);
      if (process.env.MOIT_NAV_BASELINE) {
        const before=JSON.parse(fs.readFileSync(path.join(process.env.MOIT_NAV_BASELINE,width+'.json')));
        for (const key of ['admin','mainTabsTrack','reportsSubtabsTrack']) assert.deepEqual(result[key],before[key]);
        if (width<=640) {
          assert.ok(result.gas.width<=result.gas.container+1);
          assert.ok(result.gas.agentWidth>=200 && result.gas.phoneWidth>=200);
        }
      }
      await ctx.close();
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
