'use strict';
const assert=require('node:assert/strict');
module.exports=async function twoTabs(ctx,first,origin,checks){
 const second=await ctx.newPage();
 try{
  await second.goto(origin);
  for(const p of [first,second])await p.evaluate(()=>{
   const M=MoitV33PublicRegistry,d=M.SCOPES[0];
   const s=M.create({namespace:'two_tabs',allowBusinessContacts:true}),events=[];
   s.subscribe((e,source)=>{if(source==='remote')events.push(e)});
   window.pair={s,d,events,env:(revision,business)=>({status:'success',enabled:true,contract:business?M.BUSINESS:M.NAMES,rows:[{directorate:d,agentId:'T1',revision,type:'showroom',name:'معرض اختبار',status:'ACTIVE',...(business?{addr:'عنوان',phone:'770000001'}:{})}]})};
  });
  const begin=p=>p.evaluate(async()=>{pair.ticket=await pair.s.begin(pair.d);});
  const save=(p,rev,business)=>p.evaluate(async({rev,business})=>(await pair.s.commit(pair.d,pair.env(rev,business),pair.ticket)).status,{rev,business});
  const read=p=>p.evaluate(async()=>{const r=await pair.s.read(pair.d);return r.snapshot?.rows[0]||r.status;});
  await begin(first);await begin(second);
  assert.equal(await save(second,2,true),'COMMITTED');
  assert.equal(await save(first,1,true),'STALE_TICKET');
  for(const p of [first,second])assert.equal((await read(p)).revision,2);
  checks.push('two-tabs-newer-generation-wins');
  await begin(second);await begin(first);assert.equal(await save(first,3,false),'COMMITTED');
  assert.equal(await save(second,4,true),'STALE_TICKET');
  for(const p of [first,second]){
   const r=await read(p);assert.equal(r.revision,3);assert(!('phone' in r||'addr' in r));
   await p.evaluate(async()=>{
    const until=performance.now()+5000;
    while(!pair.events.length&&performance.now()<until)await new Promise(r=>setTimeout(r,20));
    if(!pair.events.length||pair.events.some(e=>Object.keys(e).sort().join()!=='kind,scope'))throw Error('notice');
   });
  }
  checks.push('two-tabs-downgrade-metadata-only');
  await begin(second);
  assert.equal(await second.evaluate(async()=>(await pair.s.invalidate(pair.d,pair.ticket,'FEATURE_DISABLED')).status),'INVALIDATED');
  for(const p of [first,second])assert.equal(await read(p),'NO_CACHE');
  checks.push('two-tabs-revocation');
 }finally{await first.evaluate(()=>window.pair?.s.close());await second.close();}
};
