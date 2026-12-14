'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),cp=require('node:child_process'),{chromium}=require('playwright');
const base='a9b8d8f3387fa6eea532285b950f98f2ab94de0a';
const old=cp.execFileSync('git',['show',base+':index.html'],{encoding:'utf8',maxBuffer:8*1024*1024});
const now=fs.readFileSync('index.html','utf8');
const extract=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i);return s.slice(i,j);};
const codes={before:extract(old,'    function compressImageFileToDataUrl(','    function appendLogRow('),after:extract(now,'    // BEGIN MOIT_EVIDENCE_TURBOCORE','    // END MOIT_EVIDENCE_TURBOCORE')};
const results=[];
const stats=a=>{const s=[...a].sort((a,b)=>a-b);return {p50:s[Math.ceil(s.length*.5)-1],p95:s[Math.ceil(s.length*.95)-1],max:s.at(-1)}};
(async()=>{
const browser=await chromium.launch();
try{
for(const [version,code] of Object.entries(codes)){
  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.setContent('<html><body><input id="edit"></body></html>');
  await page.addScriptTag({content:code});
  const cdp=await page.context().newCDPSession(page);
  for(const [w,h,n,count] of [[1600,1200,3,1],[4000,3000,20,1],[4000,3000,20,2],[6000,4000,3,1],[8000,6000,3,1]]){
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});
    const bytes=await page.evaluate(async({w,h})=>{
      const tile=document.createElement('canvas');tile.width=512;tile.height=512;
      const t=tile.getContext('2d'),p=t.createImageData(512,512);let seed=271828;
      for(let i=0;i<p.data.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)>>>0;p.data[i]=seed>>>24;p.data[i+1]=seed>>>16;p.data[i+2]=seed>>>8;p.data[i+3]=255;}
      t.putImageData(p,0,0);
      const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.fillStyle=x.createPattern(tile,'repeat');x.fillRect(0,0,w,h);x.fillStyle='#fff';x.fillRect(w/4,h/4,w/2,h/8);x.fillStyle='#000';x.font=Math.round(w/55)+'px Arial';x.fillText('مخالفة تجريبية 123456789',w/4+12,h/4+h/16);
      const b=await new Promise(r=>c.toBlob(r,'image/jpeg',.9));window.fixture=new File([b],'synthetic.jpg',{type:b.type});c.width=c.height=1;tile.width=tile.height=1;return b.size;
    },{w,h});
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
    const samples=await page.evaluate(async({n,count,version})=>{
      const all=[];const run=file=>new Promise((ok,no)=>compressImageFileToDataUrl(file,800,.65,ok,no));
      for(let i=0;i<n;i++){
        const entries=[];let observer;try{observer=new PerformanceObserver(l=>entries.push(...l.getEntries().map(e=>e.duration)));observer.observe({type:'longtask'});}catch(_){}
        const start=performance.now(),outputs=[];
        for(let j=0;j<count;j++)outputs.push(await run(window.fixture));
        const elapsed=performance.now()-start;
        await new Promise(r=>setTimeout(r,0));if(observer){entries.push(...observer.takeRecords().map(e=>e.duration));observer.disconnect();}
        for(const o of outputs){if(!o.dataUrl.startsWith('data:image/jpeg;base64,'))throw Error('mime');const img=new Image();img.src=o.dataUrl;await img.decode();if(Math.max(img.width,img.height)>800)throw Error('dimensions');if(version==='after'&&o.path!=='worker')throw Error('worker not used');}
        all.push({elapsed,longTasks:entries,outputKB:outputs.map(x=>x.compKB),path:outputs.map(x=>x.path||'legacy')});
      }return all;
    },{n,count,version});
    results.push({version,w,h,count,sourceBytes:bytes,cpu:4,samples,summary:stats(samples.map(x=>x.elapsed)),longTasks:samples.flatMap(x=>x.longTasks).length});
    console.log(version,w,h,count,JSON.stringify({...results.at(-1).summary,sourceBytes:bytes,outputKB:[...new Set(samples.flatMap(x=>x.outputKB))],longTasks:results.at(-1).longTasks}));
  }
  if(version==='after'){
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});
    const extra=await page.evaluate(async()=>{
      const run=(file,current)=>new Promise((ok,no)=>compressImageFileToDataUrl(file,800,.65,ok,no,current));
      const old=window.Worker;window.Worker=undefined;
      const c=document.createElement('canvas');c.width=120;c.height=80;c.getContext('2d').fillRect(0,0,120,80);
      const f=new File([await new Promise(r=>c.toBlob(r,'image/png'))],'fixture.png',{type:'image/png'});
      const fallback=await run(f);window.Worker=old;
      let invalid=false,cancelled=false;try{await run(new File(['invalid'],'bad.jpg',{type:'image/jpeg'}));}catch(_){invalid=true;}
      try{await run(f,()=>false);}catch(e){cancelled=e.message==='IMAGE_CANCELLED';}
      const valid=await run(f);
      return {fallback:fallback.path,invalid,cancelled,valid:valid.path};
    });
    assert.deepEqual(extra,{fallback:'fallback',invalid:true,cancelled:true,valid:'worker'});
    console.log('PASS fallback, invalid image, cancellation and queue recovery');
  }
  await page.close();
}
}finally{fs.mkdirSync('district-evidence-acceptance',{recursive:true});fs.writeFileSync('district-evidence-acceptance/measurements.json',JSON.stringify({base,results},null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
