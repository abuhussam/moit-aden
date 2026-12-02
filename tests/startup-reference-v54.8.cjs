'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium,firefox}=require('playwright');
const {waitForEditorCss}=require('./browser-readiness-v54.8.cjs');
const dirs=process.argv.slice(2).map(x=>path.resolve(x));assert.equal(dirs.length,3);
const labels=['v54.7.4','phase2','candidate'];
const servers=dirs.map(dir=>http.createServer((req,res)=>{const n=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';if(req.method!=='GET'||!fs.readdirSync(dir).includes(n)){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':n.endsWith('.html')?'text/html; charset=utf-8':n.endsWith('.js')?'application/javascript':n.endsWith('.json')?'application/json':'application/octet-stream','Cache-Control':'no-store'});res.end(fs.readFileSync(path.join(dir,n)));}));
const stats=values=>{const a=[...values].sort((x,y)=>x-y);return {n:a.length,p50:a[Math.ceil(a.length*.5)-1],p95:a[Math.ceil(a.length*.95)-1]};};
async function main(){
 await Promise.all(servers.map(s=>new Promise(r=>s.listen(0,'127.0.0.1',r))));
 const urls=servers.map(s=>'http://127.0.0.1:'+s.address().port),evidence={},failures=[];
 try{
 for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
  const b=await engine.launch();const samples=labels.map(()=>[]);
  try{
   // Interleave cold contexts to reduce systematic time-of-run bias.
   for(let round=0;round<10;round++)for(let offset=0;offset<3;offset++){
    const i=(round+offset)%3,origin=urls[i],ctx=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
    try{
     await ctx.route('**/*',route=>{const r=route.request(),u=new URL(r.url());if(r.method()==='GET'&&(u.origin===origin||['cdn.tailwindcss.com','cdn.jsdelivr.net','cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname)))return route.continue();return route.abort();});
     const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));
     await p.goto(origin+'/index.html',{waitUntil:'load',timeout:60000});
     await p.waitForFunction(()=>document.querySelectorAll('.price-input').length===81&&typeof window.collectFullFormState==='function',null,{timeout:20000});
      await waitForEditorCss(p,i===2?'compiled':'runtime',name+' '+labels[i]+' round '+round);
     const sample=await p.evaluate(async()=>{
      const n=performance.getEntriesByType('navigation')[0],start=performance.now(),el=document.querySelector('.price-input');
      el.value='1250';el.dispatchEvent(new Event('input',{bubbles:true}));
      const priceMs=performance.now()-start;
      if(document.getElementById('kpiPricedCount').textContent!=='1')throw Error('initial edit not applied');
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      return {startup:start,firstEditPaint:performance.now()-start,priceMs,domInteractive:n.domInteractive,domContentLoaded:n.domContentLoadedEventEnd,load:n.loadEventEnd};
     });
     assert.deepEqual(errors,[]);samples[i].push(sample);
      console.log('STARTUP_SAMPLE',name,labels[i],round,JSON.stringify(sample));
    }finally{await ctx.close();}
   }
  }finally{await b.close();}
  const summary=Object.fromEntries(labels.map((label,i)=>[label,Object.fromEntries(Object.keys(samples[i][0]).map(k=>[k,stats(samples[i].map(s=>s[k]))]))]));
  evidence[name]={summary,samples};
  if(summary.candidate.startup.p95>summary['v54.7.4'].startup.p95*.7)failures.push(name+' production startup improvement below 30%');
  if(summary.candidate.firstEditPaint.p95>=100)failures.push(name+' first edit paint P95 >=100ms');
  fs.writeFileSync('v548-startup-reference.json',JSON.stringify({evidence,failures,scope:'Same browser configuration, 10 cold contexts per revision. Common usable-editor predicate, not durable queue readiness.'},null,2));
  console.log(name,JSON.stringify(summary));
 }
 if(failures.length)throw Error(failures.join('; '));
 }finally{await Promise.all(servers.map(s=>new Promise(r=>s.close(r))));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
