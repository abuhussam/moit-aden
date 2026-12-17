'use strict';
const assert=require('node:assert/strict');
const NEW=Object.freeze({id:'v18',icon:'📋',name:'عدم وجود سجل تجاري'});
function enhance(html){
 function once(a,b){assert.equal(html.split(a).length,2,'V33 violation anchor '+a.slice(0,120));html=html.replace(a,()=>b);}
 const tail="      { id: 'v17', icon: '📝', name: 'أخرى (تُحدد)' }\n    ];";
 assert(!/\bid\s*:\s*['"]v18['"]/.test(html),'V18 already assigned');
 once(tail,"      { id: 'v17', icon: '📝', name: 'أخرى (تُحدد)' },\n      "+JSON.stringify(NEW)+"\n    ];");
 // A newly introduced counter absent in historical records is unobserved.
 const interp='$'+'{v.id}',initial='$'+"{v.id==='v18'?'':'0'}";
 once('value="0" data-viol-id="'+interp+'"','value="'+initial+'" data-viol-id="'+interp+'"');
 once("document.querySelectorAll('.viol-input').forEach(el=>el.value=state.restoreWarnings?.includes('MISSING_violations')?'':'0');","document.querySelectorAll('.viol-input').forEach(el=>el.value=state.restoreWarnings?.includes('MISSING_violations')||el.dataset.violId==='v18'?'':'0');");
 once("for(const inp of document.querySelectorAll('.viol-input,.act-input,#violatingFirmsInput'))inp.value='0';","for(const inp of document.querySelectorAll('.viol-input,.act-input,#violatingFirmsInput'))inp.value=inp.dataset.violId==='v18'?'':'0';");
 once("inp.classList.contains('viol-input') || inp.classList.contains('act-input') ? '0' : ''","(inp.classList.contains('viol-input') || inp.classList.contains('act-input'))&&inp.dataset.violId!=='v18' ? '0' : ''");
 // Old backup keys v_0..v_16 remain unchanged. New counter uses a named key.
 once("const v = parseNum(inp.value);\n        if (v > 0) viols[inp.id || ('v_' + idx)] = v;","const v = parseNum(inp.value);\n        if(inp.dataset.violId==='v18'){if(inp.value!=='')viols.v18=v;}else if (v > 0) viols[inp.id || ('v_' + idx)] = v;");
 once("const k = inp.id || ('v_' + idx);\n          inp.value = d.viols[k] ?? 0;","const k = inp.dataset.violId==='v18'?'v18':inp.id || ('v_' + idx);\n          inp.value = d.viols[k] ?? (k==='v18'?'':0);");
 once('placeholder="نوع المخالفة..." class="input-cell text-xs text-right log-type"','list="v33ViolationTypes" placeholder="نوع المخالفة..." class="input-cell text-xs text-right log-type"');
 once("quickViolationType.replaceChildren(...VIOLATIONS_LIST.map(v=>new Option(v.name,v.id)));","quickViolationType.replaceChildren(...VIOLATIONS_LIST.map(v=>new Option(v.name,v.id)));\n      const violationChoices=document.createElement('datalist');violationChoices.id='v33ViolationTypes';violationChoices.replaceChildren(...VIOLATIONS_LIST.map(v=>new Option(v.name,v.name)));document.body.append(violationChoices);");
 once("const label = inp.parentElement.querySelector('span:nth-child(2)').textContent.trim();","const label = VIOLATIONS_LIST.find(v=>v.id===inp.dataset.violId)?.name||inp.dataset.violId;");
 return html;
}
// Keep explicit totals authoritative. Never infer a missing total from a
// partial legacy map. Preserve historical absence and explicit zero.
function enhanceOps(html){
 const anchor='    function normalizeReport(r) {';
 const slot='        gasTotal, violTotal,';
 assert.equal(html.split(anchor).length,2);
 const index=html.indexOf(slot,html.indexOf(anchor));assert(index>0);
 const head=html.slice(0,index),tail=html.slice(index);
 return head.replace(anchor,()=>anchor+`
      const declaredViolations=(()=>{
        let e=r.extraDataJson??r.extraData??r.reportExtra;
        if(typeof e==='string'){try{e=JSON.parse(e);}catch(_){e=null;}}
        // A partial extra map must not erase other counters, especially v18.
        // For a shared key the extra map remains authoritative, including zero.
        const maps=[r.violations,e?.violations].filter(x=>x&&typeof x==='object'&&!Array.isArray(x));
        if(!maps.length)return undefined;
        return Object.fromEntries(maps.flatMap(x=>Object.entries(x)).filter(([key])=>/^v(?:[1-9]|1[0-8])$/.test(key)));
      })();`)+tail.replace(slot,slot+'\n        ...(declaredViolations?{violations:declaredViolations}:{}),');
}
module.exports={NEW,enhance,enhanceOps};
