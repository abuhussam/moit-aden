'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
async function exportsCheck(p,out,name){
 const label='عدم وجود سجل تجاري';
 await p.evaluate(label=>{
  const st=collectFullFormState();st.violations={v1:'2',v18:'3'};st.logRows=[{firm:'منشأة اختبار',type:label,proc:'',status:'قيد المتابعة',photos:[]}];
  applyFullFormState(st,{primaryLocal:true});
  document.getElementById('shareWhatsappBtn').click();
 },label);
 const msg=await p.locator('#waReportPreviewBox').inputValue();
 assert(msg.includes(label)&&msg.includes('(3)'),'V18 share counter');
 fs.writeFileSync(path.join(out,name+'-share.txt'),msg);
 for(const [id,ext] of [['exportExcelBtn','xlsx'],['exportWordBtn','doc']]){
  const file=path.join(out,name+'-v18.'+ext);
  const [dl]=await Promise.all([p.waitForEvent('download'),p.evaluate(id=>document.getElementById(id).click(),id)]);
  await dl.saveAs(file);
  if(ext==='xlsx'){
   const result=await p.evaluate(b64=>{
    const wb=XLSX.read(b64,{type:'base64'}),ws=wb.Sheets[wb.SheetNames[0]],back=JSON.parse(wb.Sheets['_بيانات_الاستيراد'].B1.v);
    return {rows:XLSX.utils.sheet_to_json(ws,{header:1}),v:back.violations,logs:back.logRows};
   },fs.readFileSync(file,'base64'));
   assert.equal(result.v.v18,'3');assert.equal(result.v.v1,'2');assert(result.logs.some(r=>r.type===label));
   assert(result.rows.some(row=>row.includes(label)&&row.some(v=>String(v)==='3')),'printed counter');
  }else assert(fs.readFileSync(file,'utf8').includes(label),'Word output');
 }
}
async function measure(engine,name,origin,out){
 for(let repeat=1;repeat<=3;repeat++){
  const browser=await engine.launch(),ctx=await browser.newContext({serviceWorkers:'block'}),p=await ctx.newPage(),errors=[];
  try{
   p.on('pageerror',e=>errors.push(String(e)));
   p.on('dialog',d=>d.dismiss());
   await ctx.route('**/*',r=>r.request().method()==='GET'&&new URL(r.request().url()).origin===origin?r.continue():r.abort());
   await p.goto(origin+'/index.html?v3Primary=1',{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>!!window.MoitV33PublicRegistry&&!document.querySelector('main').inert&&document.querySelectorAll('.price-input').length===89);
   await ctx.setOffline(true);
   const rows=await p.evaluate(async()=>{
    const M=MoitV33PublicRegistry,res=[],sel=document.getElementById('directorateSelect'),dl=document.getElementById('gasDirAgentsDatalist'),time=()=>performance.now();
    const endpoint=document.querySelector('meta[name=moit-v54-production-endpoint]').content;
    const ns='moit-aden-v33-'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(endpoint))),n=>n.toString(16).padStart(2,'0')).join('').slice(0,32);
    const stats=values=>{const x=[...values].sort((a,b)=>a-b);return {n:x.length,p50:x[14],p95:x[28],max:x[29],ms:values};};
    for(const size of [30,100,422,1000]){
     const seed=M.create({namespace:ns});
     for(const d of M.SCOPES){
      const env={status:'success',enabled:true,contract:M.NAMES,rows:Array.from({length:size},(_,i)=>({agentId:'FIX_'+i,directorate:d,name:'اختبار '+d+' '+i,revision:size,status:'ACTIVE',type:'agent'}))};
      const ack=await seed.commit(d,env,await seed.begin(d));if(ack.status!=='COMMITTED')throw Error('seed');
     }
     seed.close();await new Promise(resolve=>setTimeout(resolve,100));
     const data=M.SCOPES.map(()=>({cold:[],warm:[],storage:[]}));
     for(let round=0;round<30;round++)for(const [i,d] of M.SCOPES.entries()){
      sel.value=d;
      const a=time(),db=M.create({namespace:ns}),r=await db.read(d),b=time();db.close();
      if(r.snapshot?.rows.length!==size||r.snapshot.directorate!==d)throw Error('cold scope');
      data[i].storage.push(b-a);
      const t=time();await v33PublicRuntime.hydrate(d);
      if(dl.options.length!==size||!dl.options[0].value.includes(d))throw Error('DOM scope '+size+' '+dl.options.length);
      const finish=time();data[i].cold.push(b-a+finish-t);data[i].warm.push(finish-t);
     }
     const bytes=(await navigator.storage.estimate()).usage;
     data.forEach((x,i)=>res.push({size,scope:i,originBytes:bytes,openReadValidation:stats(x.storage),hydrateDOM:stats(x.warm),sequentialStoragePlusHydrate:stats(x.cold)}));
    }
    return res;
   });
   fs.writeFileSync(path.join(out,name+'-load-'+repeat+'.json'),JSON.stringify({sourceSha:process.env.GITHUB_SHA,repeat,name,version:browser.version(),cpu:os.cpus()[0].model,scope:'Offline real IDB open/read/validation and separately app hydrate + datalist. Sum is not a fresh app cold start. No CPU throttle.',errors,rows}));
   assert.deepEqual(errors,[]);
  } finally{await browser.close();}
 }
}
module.exports={measure,exportsCheck};
