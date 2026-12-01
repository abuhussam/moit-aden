// Screen layout and HUD regression gate; deterministic mock, no cloud writes.
const fs=require('node:fs'),path=require('node:path');
function acceptance(html,ops,updater){
 const checks=[],ok=(v,k)=>{if(!v)throw Error('FAIL: '+k);checks.push(k)};
 for(const [name,h] of [['district',html],['ops',ops]]){
  const head=h.slice(0,h.indexOf('</head>'));
  ok(head.includes('id="moit-live-layout"')&&head.includes('.hud-liquid-pill {')&&head.includes('#opsHudQuickPeek {'),name+' live HUD styles');
  ok(head.includes('body > main.max-w-7xl')&&head.includes('max-width: none')&&head.includes('@media screen'),name+' screen layout only');
  ok(!h.includes('MOIT Aden v54.2 • Advanced OCR — RC</div>')&&!h.includes('MOIT Aden v54.3 • Grounded Intelligence — RC</div>'),name+' no RC banner');
  ok(head.includes('name="moit-build-id" content="__MOIT_BUILD_ID__"'),name+' build fingerprint retained');
  ok(head.includes('#moitBuildBadge { display: none !important; }'),name+' old badge suppressed');
  for(const m of h.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].trim())new Function(m[1]);
 }
 // Assert the absence of visible update UI, not the old hidden-element implementation.
 {
 let uiWrites=0, registrations=0;
 const sw={controller:{postMessage(){}},register:async()=>{registrations++;return {update:async()=>{}}},addEventListener(){}};
 const doc={readyState:'complete',querySelector:k=>{if(k==='meta[name="moit-build-id"]')return {content:'0123456789abcdef'};uiWrites++;return null},addEventListener(){},createElement(){uiWrites++;throw Error('Unexpected update UI')},get body(){uiWrites++;throw Error('Unexpected update UI')}};
 const win={addEventListener(){}};
 new Function('navigator','document','window','location','setInterval',updater)({serviceWorker:sw,onLine:true},doc,win,{protocol:'https:',hostname:'moit.test'},()=>{});
 ok(registrations===1&&uiWrites===0&&!/moitBuildBadge|moitSwUpdateBar|moitSwUpdateLock/.test(updater),'no version badge or update overlay created by updater');
 }
 const start=ops.indexOf('    function showOpsHudPeek('),end=ops.indexOf('    function initOpsHudTelemetryTabs(',start);
 ok(start>=0&&end>start,'real popover functions');
 let visible=false,mobile=false;
 const pop={hidden:true,style:{},innerHTML:'',offsetWidth:320,offsetHeight:180,classList:{add(){visible=true},remove(){visible=false}}};
 const root={clientWidth:1280,clientHeight:720};
 const doc={documentElement:root,getElementById:()=>pop};
 const win={matchMedia:()=>({matches:mobile}),__OPS_HUD_PEEK_DATA:{reports:{title:'مركز التقارير',status:'9 تنبيه',rows:[{label:'سلامة البيانات',val:'100%'}]}}};
 const api=new Function('window','document','escHtml',ops.slice(start,end)+';return {showOpsHudPeek,hideOpsHudPeek}')(win,doc,String);
 const show=(x,y,w=120,h=36)=>api.showOpsHudPeek('reports',{getBoundingClientRect:()=>({left:x,right:x+w,top:y,bottom:y+h,width:w,height:h})});
 for(const width of [769,1024,1280,1440,1920]){
  root.clientWidth=width;
  for(const x of [0, Math.floor(width/2),width-120]){
   for(const y of [0,120,670]){
    show(x,y);
    const left=parseFloat(pop.style.left),top=parseFloat(pop.style.top);
    ok(visible&&!pop.hidden&&left>=12&&left+320<=width-12&&top>=12&&top+180<=708,'bounds '+width+'/'+x+'/'+y);
    api.hideOpsHudPeek();ok(pop.hidden&&!visible&&!pop.innerHTML,'closed popover removed from layout');
   }
  }
 }
 mobile=true;show(0,0);ok(pop.hidden&&!visible,'touch and narrow mode');mobile=false;
 show(-200,100);ok(pop.hidden&&!visible,'offscreen anchor');
 ok(ops.includes("window.addEventListener('scroll', hideOpsHudPeek")&&ops.includes("window.addEventListener('resize', hideOpsHudPeek"),'hide on viewport changes');
 ok(ops.includes('peek.hidden = true;')&&ops.includes('#opsHudQuickPeek[hidden] { display: none !important; }'),'hidden before interaction');
 return {passed:checks.length};
}
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
console.log(JSON.stringify(acceptance(read('index.html'),read('ops.html'),read('auto-update-v54.js'))));
