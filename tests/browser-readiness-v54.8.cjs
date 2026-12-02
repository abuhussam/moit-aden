'use strict';
const assert=require('node:assert/strict');
function mountCssProbe(){
 const p=document.createElement('span');p.id='moit-ci-utility-probe';p.className='h-7 w-7';p.setAttribute('aria-hidden','true');
 p.style.cssText='position:fixed;left:-10000px;top:0;visibility:hidden;pointer-events:none;display:block;';
 document.body.appendChild(p);
}
function cssReady(mode){
 const p=document.getElementById('moit-ci-utility-probe'),b=document.querySelector('.price-step-btn');if(!p||!b)return false;
 const utility=getComputedStyle(p),button=getComputedStyle(b),mobile=matchMedia('(max-width: 768px)').matches;
 const engine=mode==='runtime'?typeof window.tailwind==='object':mode==='compiled'&&!!document.getElementById('moit-compiled-tailwind')?.sheet?.cssRules.length;
 return !!engine&&utility.height==='28px'&&utility.width==='28px'&&button.height===(mobile?'38px':'28px')&&button.width===(mobile?'36px':'28px');
}
async function waitForEditorCss(page,mode,label,timeout=20000){
 await page.evaluate(mountCssProbe);
 try{await page.waitForFunction(cssReady,mode,{timeout});}
 catch(e){
  const diagnostic=await page.evaluate(()=>{
   const p=document.getElementById('moit-ci-utility-probe'),b=document.querySelector('.price-step-btn');
   const size=el=>el?{height:getComputedStyle(el).height,width:getComputedStyle(el).width}:null;
   return {viewport:innerWidth,mobile:matchMedia('(max-width: 768px)').matches,readyState:document.readyState,utility:size(p),button:size(b),runtime:typeof window.tailwind,compiledRules:document.getElementById('moit-compiled-tailwind')?.sheet?.cssRules.length||0,prices:document.querySelectorAll('.price-input').length};
  }).catch(()=>null);
  console.error('CSS_READINESS_DIAGNOSTIC',JSON.stringify({label,mode,diagnostic}));throw e;
 }finally{await page.evaluate(()=>document.getElementById('moit-ci-utility-probe')?.remove());}
}
async function verifyReadinessContract(browser,source,name){
 const mobileRule=source.match(/\.price-step-btn,\s*\.gas-step-btn,\s*\.counter-step-btn\s*\{[^}]+\}/)?.[0];
 assert(mobileRule&&mobileRule.includes('height: 38px !important')&&mobileRule.includes('width: 36px !important'),'approved mobile rule retained');
 for(const width of [360,390,768,1440]){
  const page=await browser.newPage({viewport:{width,height:844}});
  try{
   await page.setContent('<style>@media(max-width:768px){'+mobileRule+'}</style><button class="price-step-btn h-7 w-7">+</button>');
   await page.evaluate(()=>{window.tailwind={};});
   await page.evaluate(mountCssProbe);
   assert.equal(await page.evaluate(cssReady,'runtime'),false,'missing utility rejected at '+width);
   await page.addStyleTag({content:'.h-7{height:1.75rem}.w-7{width:1.75rem}'});
   assert.equal(await page.evaluate(cssReady,'runtime'),true,'responsive readiness at '+width);
   const result=await page.evaluate(()=>({old:getComputedStyle(document.querySelector('button')).height==='28px',button:getComputedStyle(document.querySelector('button')).height}));
   assert.equal(result.old,width>768,'old predicate reproduced');
   assert.equal(result.button,width<=768?'38px':'28px');
  }finally{await page.close();}
 }
 console.log('CSS_READINESS_CONTRACT_PASS '+name+' 16 assertions including missing-CSS negative controls');
}
module.exports={waitForEditorCss,verifyReadinessContract};
