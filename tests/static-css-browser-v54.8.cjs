'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium,firefox}=require('playwright');
const {waitForEditorCss,verifyReadinessContract}=require('./browser-readiness-v54.8.cjs');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'hosting-dist'),files=new Set(fs.readdirSync(dist));
const source=fs.readFileSync(path.join(root,'index.html'),'utf8'),built=fs.readFileSync(path.join(dist,'index.html'),'utf8');
assert(source.includes('src="https://cdn.tailwindcss.com/3.4.17"'));
assert(built.includes('id="moit-compiled-tailwind"')&&!built.includes('<script src="https://cdn.tailwindcss.com/3.4.17"'));
const server=http.createServer((req,res)=>{const n=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';if(req.method!=='GET'||(!files.has(n)&&n!=='runtime.html')){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':n.endsWith('.html')?'text/html; charset=utf-8':n.endsWith('.js')?'application/javascript':n.endsWith('.json')?'application/json':'application/octet-stream','Cache-Control':'no-store'});res.end(n==='runtime.html'?source:fs.readFileSync(path.join(dist,n)));});
const selectors=['header','main','#directorateSelect','#sendToGsBtn','#saveInternalBtn','.price-input','.price-step-btn','#riceTbody tr','#gasTbody tr','.gas-qty','.log-photo-btn','#dirCloudPinGateModal','#historyModal','.tab-btn'];
const props=['display','position','boxSizing','paddingTop','paddingRight','paddingBottom','paddingLeft','marginTop','marginRight','marginBottom','marginLeft','fontFamily','fontSize','fontWeight','lineHeight','color','backgroundColor','borderTopWidth','borderTopColor','borderTopLeftRadius','flexDirection','alignItems','justifyContent','gap','textAlign','direction','overflowX','overflowY','minWidth','maxWidth','zIndex'];
async function main(){
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let checks=0;
 try{
 for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
  const b=await engine.launch();
  try{
   await verifyReadinessContract(b,source,name);
   for(const [width,height] of [[360,800],[390,844],[768,1024],[1440,900]]){
    const errors=[],results=[];
    for(const filename of ['runtime.html','index.html']){
     const context=await b.newContext({viewport:{width,height},serviceWorkers:'block'});
     try{
     await context.route('**/*',route=>{const r=route.request(),u=new URL(r.url());if(r.method()==='GET'&&(u.origin===origin||['cdn.tailwindcss.com','cdn.jsdelivr.net','cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname)))return route.continue();return route.abort();});
      const p=await context.newPage();p.on('pageerror',e=>errors.push(String(e)));
      await p.goto(origin+'/'+filename,{waitUntil:'load',timeout:60000});
      await p.waitForFunction(()=>document.querySelectorAll('.price-input').length===81&&moitQueueLoaded&&!window.__moitOutboxCorrupt);
      await waitForEditorCss(p,filename==='runtime.html'?'runtime':'compiled',name+' '+width+'x'+height+' '+filename);
      await p.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
      const styles=()=>p.evaluate(({selectors,props})=>Object.fromEntries(selectors.map(s=>{const e=document.querySelector(s);if(!e)throw Error('missing '+s);const c=getComputedStyle(e);return [s,Object.fromEntries(props.map(k=>[k,c[k]]))];})),{selectors,props});
      const initial=await styles();
      assert.equal(initial['.gas-qty'].fontWeight,'800','gas quantity retains approved font-extrabold cascade');
      const cascade=await p.evaluate(()=>Array.from(document.styleSheets).map((s,i)=>({i,owner:s.ownerNode?.id||s.ownerNode?.tagName||'',href:s.href?.split('?')[0]||'',rules:(()=>{try{return s.cssRules.length}catch(_){return null}})()})));
      console.log('CSS_CASCADE_ORDER',name,width,filename,JSON.stringify(cascade));
      await p.evaluate(()=>{const el=document.querySelector('.price-input');el.value='1250';el.dispatchEvent(new Event('input',{bubbles:true}));document.getElementById('openHistoryModalBtn').click();});
      await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      const changed=await styles();
      // A real saved snapshot must not be rewritten for an identical change.
      const save=await p.evaluate(()=>{
       const main=document.querySelector('main'),field=document.querySelector('.price-input'),orig=Storage.prototype.setItem;
       const key='moit_aden_last_saved_report_v2';let writes=0;const initial=localStorage.getItem(key);
       Storage.prototype.setItem=function(k,v){if(k===key)writes++;return orig.call(this,k,v);};
       try{
        field.dispatchEvent(new Event('change',{bubbles:true}));const duplicate=writes;
        field.value='1275';field.dispatchEvent(new Event('input',{bubbles:true}));
        const changed=JSON.parse(localStorage.getItem(key));const delta=writes-duplicate;
        return {duplicate,delta,price:changed.prices[field.dataset.priceId],hadInitial:!!initial};
       }finally{Storage.prototype.setItem=orig;}
      });
      assert.deepEqual(save,{duplicate:0,delta:1,price:'1275',hadInitial:true},'identical automatic save skipped; changed input durable immediately');
      const geometry=await p.evaluate(()=>({rtl:document.documentElement.dir==='rtl',overflow:document.documentElement.scrollWidth-innerWidth,priced:document.getElementById('kpiPricedCount').textContent,modal:getComputedStyle(document.getElementById('historyModal')).display}));
      assert(geometry.rtl&&geometry.overflow<=1&&geometry.priced==='1'&&geometry.modal!=='none',JSON.stringify({filename,geometry}));
      results.push({initial,changed});await p.close();
     }finally{await context.close();}
    }
     const differences=[];
     for(const phase of ['initial','changed'])for(const selector of selectors)for(const prop of props){
      const expected=results[0][phase][selector][prop],actual=results[1][phase][selector][prop];
      if(actual!==expected)differences.push({phase,selector,prop,expected,actual});
     }
     if(differences.length)console.error('CSS_EXACT_DIFFERENCES',name,width,height,JSON.stringify(differences));
     assert.deepEqual(results[1],results[0],name+' '+width+'x'+height+' utility CSS cascade mismatch');
     assert.deepEqual(errors,[]);checks++;console.log('STATIC_CSS_EQUIVALENCE_PASS '+name+' '+width+'x'+height);
   }
  }finally{await b.close();}
 }
 console.log('CSS_VIEWPORTS='+checks);
 }finally{await new Promise(r=>server.close(r));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
