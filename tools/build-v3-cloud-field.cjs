'use strict';
// Connected owner field candidate only. Keep the protected hosting generation unchanged.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const action='agent_registry_choices_v3';
const publicRead=String.raw`
    async function v3ReadPublicGasAgents(dir,maxAge=0){
      const seq=v54DirRegistrySeq,current=()=>seq===v54DirRegistrySeq&&dir===document.getElementById('directorateSelect')?.value&&!moitDirSession(dir);
      if(!current())throw Error('REGISTRY_SCOPE_CHANGED');
      if(!navigator.onLine)throw Error('OFFLINE');
      if(v3RegistryFlight?.dir===dir&&v3RegistryFlight.token===''&&v3RegistryFlight.seq===seq)return v3RegistryFlight.promise;
      if(maxAge>0&&v54DirRegistry?.dir===dir&&v54DirRegistry.token===''&&v54DirRegistry.enabled&&['FRESH','EMPTY_CONFIRMED'].includes(v3RegistryState)&&Date.now()-v54DirRegistry.readAt<maxAge)return v54DirRegistry.envelope;
      const url=document.querySelector('meta[name=moit-v54-production-endpoint]')?.content;
      if(!url)throw Error('REGISTRY_ENDPOINT_MISSING');
      const controller=new AbortController(),ticket={dir,token:'',seq,controller,promise:null};
      v3RegistryFlight=ticket;v3RegistryState='LOADING';refreshGasAgentsDatalist();
      const timer=setTimeout(()=>controller.abort(),30000);
      ticket.promise=(async()=>{
        try{
          const res=await fetch(url,{method:'POST',signal:controller.signal,body:JSON.stringify({action:'agent_registry_choices_v3',directorate:dir})});
          const j=await res.json();
          if(!current())throw Error('REGISTRY_SCOPE_CHANGED');if(controller.signal.aborted)throw Error('TIMEOUT');
          if(!res.ok||j.status!=='success'||j.enabled!==true||!['agent-choices-v3','agent-choices-v3-business'].includes(j.contract)){const e=Error(j.code||'PUBLIC_CHOICES_NOT_AVAILABLE');e.code=j.code||'PUBLIC_CHOICES_NOT_AVAILABLE';throw e;}
          const business=j.contract==='agent-choices-v3-business';
          const allowed=['agentId','directorate','name','revision','status','type',...(business?['addr','phone']:[])];
          if(!Array.isArray(j.rows)||j.rows.some(a=>!a||Object.keys(a).some(k=>!allowed.includes(k))||a.directorate!==dir||a.status!=='ACTIVE'||typeof a.name!=='string'||!a.name.trim()||typeof a.agentId!=='string'||!a.agentId||!Number.isSafeInteger(a.revision)||a.revision<1||!['agent','showroom'].includes(a.type)||business&&(typeof a.addr!=='string'||a.addr.length>300||/[\u0000-\u001f\u007f]/.test(a.addr)||typeof a.phone!=='string'||!/^[0-9٠-٩۰-۹+ ()-]{0,30}$/.test(a.phone)))||new Set(j.rows.map(a=>a.agentId)).size!==j.rows.length)throw Error('PUBLIC_CHOICES_INVALID');
          // Accept only the explicit versioned business projection; old names-only servers still work.
          const rows=j.rows.map(a=>({directorate:dir,agentId:a.agentId,revision:a.revision,name:a.name,type:a.type,status:'ACTIVE',...(business?{addr:a.addr,phone:a.phone}:{})}));
          const envelope={status:'success',enabled:true,contract:j.contract,rows};
          v54DirRegistry={dir,token:'',enabled:true,rows,contract:'gas-agent-v2',readAt:Date.now(),envelope};
          v3RegistryState=rows.length?'FRESH':'EMPTY_CONFIRMED';refreshGasAgentsDatalist();return envelope;
        }catch(e){if(current()){v3RegistryState=v54DirRegistry?.dir===dir&&v54DirRegistry.token===''?'STALE_AUTHORIZED':'ERROR';refreshGasAgentsDatalist();}throw e;}
        finally{clearTimeout(timer);if(v3RegistryFlight===ticket)v3RegistryFlight=null;}
      })();
      return ticket.promise;
    }
`;
const bridge=String.raw`
<script id="moit-connected-field-transport">
(function(){
 if(location.protocol!=='http:'||location.hostname!=='127.0.0.1'||location.port!=='8765')return;
 const native=window.fetch.bind(window);
 const endpoint=document.querySelector('meta[name=moit-v54-production-endpoint]')?.content;
 if(!endpoint)return;
 window.fetch=async function(resource,init={}){
  let u;try{u=new URL(typeof resource==='string'?resource:resource?.url,location.href)}catch(_){return native(resource,init)}
  if(u.href!==endpoint||String(init.method||'GET').toUpperCase()!=='POST'||typeof init.body!=='string')return native(resource,init);
  return native('/__moit_field_cloud',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',signal:init.signal,headers:{'Content-Type':'text/plain;charset=utf-8','X-MOIT-Field':'v3'},body:init.body});
 };
})();
</script>
`;
function once(s,a,b){assert.equal(s.split(a).length,2,'source anchor missing/ambiguous: '+a.slice(0,100));return s.replace(a,()=>b);}
function injectBridge(s){
 const re=/<meta name="moit-v54-production-endpoint" content="https:\/\/script\.google\.com\/macros\/s\/[^"]+\/exec"\s*\/?>/;
 assert.equal([...s.matchAll(new RegExp(re.source,'g'))].length,1,'endpoint anchor');
 return s.replace(re,m=>m+'\n'+bridge);
}
// Only explicit selection or exact name change can fill report contacts; passive sync never rewrites reports.
function v3ApplySelectedAgentContact(tr,a){
 const identity=a.agentId||a.name,prev=tr._v3ContactSelection;
 const previous=prev?.identity||(tr._gasSnapshot?.agentId||tr._gasSnapshot?.agent);
 const changed=!!previous&&previous!==identity;
 for(const [selector,key] of [['.gas-loc','addr'],['.gas-phone','phone']]){
  const input=tr.querySelector(selector);if(!input)continue;
  const value=String(a[key]||'');
  // Replace old agent metadata on explicit identity change; same agent keeps manual edits.
  if(changed||value&&(!input.value.trim()||prev&&input.value===prev[key]))input.value=value;
 }
 tr._v3ContactSelection={identity,addr:String(a.addr||''),phone:String(a.phone||'')};
 if(a.source==='central'&&a.agentId)tr._gasSnapshot={...(tr._gasSnapshot||{}),agent:a.name,agentId:a.agentId,agentRevision:a.revision};
}
function district(s,{field=true}={}){
 if(field)s=injectBridge(s);
 s=once(s,"if(!['verify_dir_pin','change_dir_pin'].includes(body.action)){","if(body.action==='agent_registry_choices_v3'){\n  if(!dir||Object.keys(body).some(k=>!['action','directorate'].includes(k)))return new Response(JSON.stringify({status:'error',code:'INVALID_PUBLIC_CHOICES_REQUEST'}),{status:400,headers:{'Content-Type':'application/json'}});\n  body={action:'agent_registry_choices_v3',directorate:dir};\n }else if(!['verify_dir_pin','change_dir_pin'].includes(body.action)){");
 s=once(s,"if(!body.sessionToken&&!['verify_dir_pin','change_dir_pin'].includes(body.action))","if(!body.sessionToken&&!['verify_dir_pin','change_dir_pin','agent_registry_choices_v3'].includes(body.action))");
 s=once(s,'    async function refreshCentralGasAgents(authenticate=false) {',publicRead+'\n    async function refreshCentralGasAgents(authenticate=false) {');
 s=once(s,"      if(!moitDirSession(dir)&&authenticate)await window.promptCloudPinBeforeSubmit(dir,'التحقق لقراءة سجل الوكلاء المركزي');\n","");
 s=once(s,"      if(!token||dir!==document.getElementById('directorateSelect')?.value){\n        if(dir===document.getElementById('directorateSelect')?.value){v3RegistryState='AUTH_REQUIRED';refreshGasAgentsDatalist();}\n        return;\n      }","      if(dir!==document.getElementById('directorateSelect')?.value)return;\n      if(!token){try{await v3ReadPublicGasAgents(dir,authenticate?0:120000);}catch(e){if(authenticate&&dir===document.getElementById('directorateSelect')?.value)showToast('تعذر تحميل قائمة الأسماء: '+(e.message||'PUBLIC_CHOICES_ERROR'),'⚠️');}return;}");
 s=once(s,"v3InvalidateRegistry();v3RegistryState='AUTH_REQUIRED';refreshGasAgentsDatalist();","v3InvalidateRegistry();refreshGasAgentsDatalist();void refreshCentralGasAgents(false);");
 s=once(s,"!session?'يلزم توثيق المديرية لعرض السجل المركزي':","");
 s=once(s,"      if(!res.ok)throw new Error('تعذر الوصول إلى خادم التحقق؛ راجع صلاحية النشر.');","      if(!res.ok){let j;try{j=JSON.parse(raw);}catch(_){}if(j&&/^FIELD_[A-Z_]+$/.test(j.code||''))throw new Error('تعذر الاتصال بخادم المصادقة ['+j.code+']');throw new Error('تعذر الوصول إلى خادم التحقق؛ راجع صلاحية النشر.');}");
 s=once(s,"          if(locInp&&a.addr)locInp.value=a.addr;\n          if(phInp&&a.phone)phInp.value=a.phone;","          v3ApplySelectedAgentContact(tr,a);");
 s=once(s,"          if (rec.addr) locInp.value = rec.addr;\n          if (rec.phone) phInp.value = rec.phone;","          v3ApplySelectedAgentContact(tr,rec);");
 s=once(s,'    function findGasAgentRecord(dir, name) {',v3ApplySelectedAgentContact.toString()+'\n    function findGasAgentRecord(dir, name) {');
 s=once(s,"        if(prefill.agentId)tr._gasSnapshot={agent:prefill.agent,agentId:prefill.agentId,agentRevision:prefill.agentRevision};","        if(prefill.agentId)tr._gasSnapshot={agent:prefill.agent,agentId:prefill.agentId,agentRevision:prefill.agentRevision};\n        if(prefill.agent)tr._v3ContactSelection={identity:prefill.agentId||prefill.agent};");
 return require('./v3-agent-sync-status.cjs').enhance(s);
}
// The field ZIP must boot even if an earlier Service Worker controls the
// same localhost origin or Windows maps .js to an incompatible MIME type.
// Embed the verified, byte-identical local modules in parser order. Their
// original files remain in the manifest for worker verification and updates.
function embedVerifiedFieldModules(html,read,m,admin){
 const required=['analytics-v54.js','closure-v54.js','auto-update-v54.js','ai-client-v54.7.js',...(admin?['hybrid-v54.js']:[])],seen=new Set();
 const output=html.replace(/<script\b[^>]*\bsrc="\.\/([a-zA-Z0-9.-]+\.js)\?moit_build=([a-f0-9]{16})"[^>]*\bintegrity="sha256-([^"]+)"[^>]*>\s*<\/script>/g,(tag,asset,generation,sri)=>{
  if(!required.includes(asset))return tag;
  assert(!seen.has(asset)&&generation===m.id,'field module generation '+asset);
  const bytes=read(asset),digest=crypto.createHash('sha256').update(bytes).digest();
  assert.equal(digest.toString('hex'),m.files[asset]);assert.equal(digest.toString('base64'),sri);
  const source=bytes.toString('utf8');assert(Buffer.from(source,'utf8').equals(bytes)&&!/<\/script/i.test(source),'unsafe field module '+asset);
  seen.add(asset);
  return '<script data-moit-field-module="'+asset+'" data-moit-field-sha256="'+digest.toString('hex')+'">'+source+'</script>';
 });
 assert.equal(seen.size,required.length,'required field modules absent');
 return output;
}
// In disconnected mode a missing chart library must not abort the data tables.
function chartOrNotice(ctx,config){
 const id=ctx.canvas.id+'-offline-note',old=document.getElementById(id);
 if(typeof Chart==='function'){old?.remove();return new Chart(ctx,config);}
 if(!old){const note=document.createElement('p');note.id=id;note.textContent='تعذر تحميل مكتبة الرسوم. تظل الجداول متاحة.';note.setAttribute('role','status');ctx.canvas.before(note);}
 return null;
}
function applyV33(index,ops){
 const anchor='    function destroyChart(key) {';
 ops=once(ops.replaceAll('new Chart(', 'v33ChartOrNotice('),anchor,'    const v33ChartOrNotice='+chartOrNotice.toString()+';\n'+anchor);

 index=require('./v33-connected-registry.cjs').enhance(index);index=require('./v33-showroom-insertion.cjs').enhance(index);index=require('./v33-violation-registration.cjs').enhance(index);ops=require('./v33-violation-registration.cjs').enhanceOps(ops);ops=require('./v33-classified-price-pdf.cjs').enhance(ops);ops=require('./v33-admin-showroom.cjs').enhance(ops);({index,ops}=require('./v33-gas-editor.cjs').enhance(index,ops));
 return {index,ops};
}
// In-memory compatibility check only. No output folder or deploy hook.
function previewHosting(index,ops){
 const station=require('./v3-shared-stations.cjs');
 return applyV33(station.enhance(district(index,{field:false}),false),station.enhance(ops,true));
}
function packageField(dir,{v33=false}={}){
 const read=n=>fs.readFileSync(path.join(dir,n)),write=(n,s)=>fs.writeFileSync(path.join(dir,n),s),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
 const m=JSON.parse(read('moit-build.json')),old=m.id;
 for(const [n,d] of Object.entries(m.files))assert.equal(sha(read(n)),d,'input mismatch '+n);
 const station=require('./v3-shared-stations.cjs');
 let index=embedVerifiedFieldModules(station.enhance(district(read('index.html').toString()),false),read,m,false);let ops=embedVerifiedFieldModules(station.enhance(injectBridge(read('ops.html').toString()),true),read,m,true);
 if(v33){
  // Verify that the SAME transforms work without the local field proxy.
  const preview=previewHosting(read('index.html').toString(),read('ops.html').toString());
  assert(![preview.index,preview.ops].some(s=>s.includes('__moit_field_cloud')||s.includes('moit-connected-field-transport')),'field bridge in hosting preview');
  ({index,ops}=applyV33(index,ops));
  // Rebind the verified inline copy to the generated report module.
  const display=require('./v33-report-display.cjs').enhance(index,ops,read('hybrid-v54.js').toString('utf8'));
  ({index,ops}=display);
  write('hybrid-v54.js',display.hybrid);
 }
 const id=sha(index+'\n'+ops).slice(0,16);assert.notEqual(id,old);
 for(const [n,s] of [['index.html',index],['ops.html',ops]]){assert(s.includes(old),'old generation marker missing');write(n,s.replaceAll(old,id));}
 m.id=id;for(const n of Object.keys(m.files))m.files[n]=sha(read(n));write('moit-build.json',JSON.stringify(m)+'\n');
 fs.copyFileSync(path.join(__dirname,'v3-field-server.py'),path.join(dir,'START_FIELD.py'));
 fs.copyFileSync(path.join(__dirname,'apply-v3-agent-choices.cjs'),path.join(dir,'APPLY_GAS_CHOICES.cjs'));
 write('START_PREVIEW.bat','@echo off\r\ncd /d "%~dp0"\r\nwhere py >nul 2>&1\r\nif not errorlevel 1 (py -3 START_FIELD.py & goto end)\r\nwhere python >nul 2>&1\r\nif not errorlevel 1 (python START_FIELD.py & goto end)\r\necho Python 3 is required.\r\n:end\r\npause\r\n');
 const statusPath=path.join(dir,'QUALIFICATION_STATUS.json'),status=fs.existsSync(statusPath)?JSON.parse(fs.readFileSync(statusPath)):{};write('QUALIFICATION_STATUS.json',JSON.stringify({...status,status:'RC_WITH_BLOCKERS',productionApproved:false,buildId:id,baseBuildId:old,mode:v33?'V33_G2_CONNECTED_CANDIDATE':'CONNECTED_CLOUD_CHOICES_CANDIDATE',liveCloud:'not verified',publicChoices:'requires approved Apps Script route deployment and explicit flag',primaryStorage:'loopback opt-in remains enabled',legacyRetirement:'explicit verified cleanup only'},null,2));
 write('README_AR.txt','مرشح ميداني متصل غير معتمد للإنتاج. أغلق نافذة خادم المعاينة القديم، وفك الضغط ثم شغّل START_PREVIEW.bat (Python 3). يستخدم بوابة محلية على نفس الأصل لطلبات Apps Script الفعلية، دون تغيير صلاحيات المصادقة. لا ترسل تقارير وهمية. تحميل أسماء الوكلاء دون رمز يتطلب نشر المسار agent_registry_choices_v3 وتفعيل GAS_AGENT_V3_PUBLIC_CHOICES_ENABLED بعد موافقة المالك؛ الملف APPLY_GAS_CHOICES.cjs يولد مرشحاً فقط من نسخة الخادم الفعلية ولا ينشره. لا تحذف بيانات المتصفح. IndexedDB في نفس عنوان المعاينة، وتنظيف القديم بعد التحقق والاسترداد. لا تمسح التخزين يدوياً.\\n');
 write('FILES_SHA256.txt',fs.readdirSync(dir).filter(n=>n!=='FILES_SHA256.txt'&&fs.statSync(path.join(dir,n)).isFile()).sort().map(n=>sha(read(n))+'  '+n).join('\n')+'\n');
 console.log('CLOUD_FIELD_CANDIDATE '+old+' -> '+id);
}
async function selfTest(){
 require('./v3-agent-sync-status.cjs').selfTest();
 require('./apply-v3-agent-business-contacts.cjs').selfTest();
 const fields={'.gas-loc':{value:''},'.gas-phone':{value:''}},tr={querySelector:k=>fields[k]};
 v3ApplySelectedAgentContact(tr,{agentId:'one',name:'One',addr:'Business 1',phone:'770000001',source:'central',revision:1});assert.equal(fields['.gas-phone'].value,'770000001');assert.equal(fields['.gas-loc'].value,'Business 1');
 fields['.gas-loc'].value='Manual';v3ApplySelectedAgentContact(tr,{agentId:'one',name:'One',addr:'Changed',phone:'770000001',source:'central',revision:1});assert.equal(fields['.gas-loc'].value,'Manual');
 v3ApplySelectedAgentContact(tr,{agentId:'two',name:'Two',addr:'',phone:'',source:'central',revision:1});assert.equal(fields['.gas-phone'].value,'');assert.equal(fields['.gas-loc'].value,'');console.log('PASS selected agent contact fill, manual edit protection and no previous agent contact bleed');
 let dir='A',token='',requests=[],published=0;
 const body=publicRead+'\nreturn {v3ReadPublicGasAgents};';
 const run=new Function('document','navigator','moitDirSession','fetch','refreshGasAgentsDatalist','getRegistry', 'let v54DirRegistrySeq=0,v54DirRegistry=null,v3RegistryState="",v3RegistryFlight=null;'+body);
 const f=run({getElementById:()=>({value:dir}),querySelector:()=>({content:'https://example.invalid'})},{onLine:true},()=>token,(u,o)=>new Promise(resolve=>requests.push({o,resolve})),()=>published++);
 const p=f.v3ReadPublicGasAgents('A'),p2=f.v3ReadPublicGasAgents('A');assert.equal(requests.length,1);assert.deepEqual(JSON.parse(requests[0].o.body),{action:'agent_registry_choices_v3',directorate:'A'});
 const row={directorate:'A',agentId:'A1',revision:1,name:'اسم اختبار',type:'agent',status:'ACTIVE'},res=rows=>({ok:true,json:async()=>({status:'success',enabled:true,contract:'agent-choices-v3',rows})});
 requests[0].resolve(res([row]));assert.deepEqual((await p).rows,[row]);await p2;
 const leak=f.v3ReadPublicGasAgents('A');requests[1].resolve(res([{...row,phone:'PRIVATE'}]));await assert.rejects(leak,/PUBLIC_CHOICES_INVALID/);
 const contact=f.v3ReadPublicGasAgents('A');const businessRow={...row,addr:'عنوان تجاري اصطناعي',phone:'770000001'};requests[2].resolve({ok:true,json:async()=>({status:'success',enabled:true,contract:'agent-choices-v3-business',rows:[businessRow]})});assert.deepEqual((await contact).rows,[businessRow]);
 const invalid=f.v3ReadPublicGasAgents('A');requests[3].resolve({ok:true,json:async()=>({status:'success',enabled:true,contract:'agent-choices-v3-business',rows:[{...businessRow,notes:'PRIVATE'}]})});await assert.rejects(invalid,/PUBLIC_CHOICES_INVALID/);
 const stale=f.v3ReadPublicGasAgents('A');dir='B';requests[4].resolve(res([row]));await assert.rejects(stale,/REGISTRY_SCOPE_CHANGED/);
 token='t';await assert.rejects(f.v3ReadPublicGasAgents('B'),/REGISTRY_SCOPE_CHANGED/);assert.equal(requests.length,5);assert(published>0);console.log('PASS public projection coalescing, no token, private-field rejection, stale scope, session guard');
}
module.exports={previewHosting,district,injectBridge,packageField,selfTest};
if(require.main===module){if(process.argv[2]==='--test')selfTest().catch(e=>{console.error(e);process.exitCode=1});else packageField(process.argv[2]||'v3-connected-field',{v33:process.argv.includes('--v33')});}
