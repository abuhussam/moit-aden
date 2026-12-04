'use strict';
// Opt-in, server-owned capability. Default off. No automatic property writes or provider calls.
function patch(source){
 if(typeof source!=='string'||!source.includes('function preflightV553TurboCoreReadOnly(')||source.includes('function v553BatchCapability_('))throw Error('INPUT_MUST_BE_V553_DIAGNOSTICS');
 let s=source;
 const replace=(a,b)=>{if(s.split(a).length!==2)throw Error('ANCHOR_MISMATCH:'+a.slice(0,80));s=s.replace(a,()=>b);};
 const helpers=`
function v553BatchCapability_(scope) {
    try {
        var p=props_(), raw=p.getProperty('V553_TEXT_BATCH_POLICY');
        if (!raw || p.getProperty('V552_PUBLIC_AUTO_POLICY')==='NO' || p.getProperty('V552_PUBLIC_OCR_ENABLED')!=='YES' || !ai547Enabled_() || !ai542Limits_().verified || scope==='ADMIN') return null;
        var c=JSON.parse(raw), registry=v55ActiveRegistry_(), project=registry && v55ProjectForDir_(scope,registry), now=Date.now();
        if (!project || c.enabled!==true || c.freeOnly!==true || !(c.schemaMode==='JSON_MODE_STRICT_VALIDATION'||c.schemaMode==='PROVIDER_JSON_SCHEMA'&&c.providerSchemaVerified===true) || c.model!==project.model || !Number.isSafeInteger(c.expiresAt) || c.expiresAt<=now || c.expiresAt>project.expiresAt || !Number.isSafeInteger(c.maxPages)||c.maxPages<2||c.maxPages>4 || !Number.isSafeInteger(c.maxInputTokens)||c.maxInputTokens<8192||c.maxInputTokens>Math.min(project.tpm,ai542Limits_().tpm) || !Number.isSafeInteger(c.maxWireBytes)||c.maxWireBytes<1024||c.maxWireBytes>(c.visionBatch===true||c.nativePdfVerified===true?4*1024*1024:160000) || !Number.isSafeInteger(c.maxOutputTokens)||c.maxOutputTokens<512||c.maxOutputTokens>8192) return null;
        return {contract:'moit-v553-batch-1',enabled:true,freeOnly:true,quotaVerified:true,structuredOutput:c.schemaMode==='PROVIDER_JSON_SCHEMA',schemaMode:c.schemaMode,model:c.model,maxPages:c.maxPages,maxWireBytes:c.maxWireBytes,maxInputTokens:c.maxInputTokens,maxOutputTokens:c.maxOutputTokens,textBatch:true,visionBatch:c.visionBatch===true,nativePdf:c.nativePdfVerified===true,thinking:v553ThinkingPolicy_(c)};
    } catch (_) { return null; }
}
function v553ThinkingPolicy_(c){
    var t=c.thinking;
    if(!t||t.verified!==true||!t.values||!Number.isSafeInteger(t.reserveTokens)||t.reserveTokens<0||t.reserveTokens>4096)return null;
    var values={}, keys=['simple','balanced','hard'];
    if(t.kind==='thinkingLevel'&&Array.isArray(t.allowed)){
        for(var k of keys){var v=t.values[k];if(typeof v!=='string'||!['minimal','low','medium','high'].includes(v)||!t.allowed.includes(v))return null;values[k]=v;}
        return {kind:t.kind,allowed:t.allowed.filter(v=>['minimal','low','medium','high'].includes(v)),values:values,reserveTokens:t.reserveTokens};
    }
    if(t.kind==='thinkingBudget'&&Number.isSafeInteger(t.min)&&Number.isSafeInteger(t.max)&&t.min>=0&&t.max>=t.min&&t.max<=32768){
        for(var k of keys){var v=t.values[k];if(!Number.isSafeInteger(v)||v<t.min||v>t.max||v>t.reserveTokens)return null;values[k]=v;}
        return {kind:t.kind,min:t.min,max:t.max,values:values,reserveTokens:t.reserveTokens};
    }
    return null;
}
function v553BatchManifest_(prompt,vision,nativePdf) {
    var marker=nativePdf?'\\n=== صفحات PDF أصلية V553_BATCH ===\\n':vision?'\\n=== صفحات مصورة V553_BATCH ===\\n':'\\n=== خلايا الصفحة V553_BATCH ===\\n', at=prompt.indexOf(marker);
    if(at<0||at!==prompt.lastIndexOf(marker)) return null;
    try {
        var pages=JSON.parse(prompt.slice(at+marker.length));
        if(!Array.isArray(pages)||pages.length<2||pages.length>(vision&&!nativePdf?2:4))return null;
        var seen=new Set();
        for(var page of pages){
            if(!page||Object.keys(page).length!==(vision&&!nativePdf?2:3)||!/^page-[1-9][0-9]?$/.test(page.pageId)||seen.has(page.pageId)||!Number.isSafeInteger(page.rows)||page.rows<1||page.rows>(vision?75:500))return null;
            if(nativePdf){if(Object.keys(page).some(k=>!['pageId','pageNumber','rows'].includes(k))||page.pageNumber!==seen.size+1)return null;}
            else if(vision){if(Object.keys(page).some(k=>!['pageId','rows'].includes(k)))return null;}
            else if(typeof page.text!=='string'||page.text.length<60||page.text.length>40000||page.rows!==page.text.split('\\n').length)return null;
            seen.add(page.pageId);
        }
        return pages;
    }catch(_){return null;}
}
function v553BatchNormalize_(value,pages,scope) {
    if(!value||Object.keys(value).length!==1||!Array.isArray(value.pages)||value.pages.length>pages.length)return null;
    var ids=new Set(pages.map(p=>p.pageId)), seen=new Set(), rows=[];
    for(var p of value.pages){
        if(!p||typeof p.pageId!=='string'||!ids.has(p.pageId)||seen.has(p.pageId)||Object.keys(p).some(k=>!['pageId','state','result'].includes(k)))return null;
        seen.add(p.pageId);
        if(p.state==='complete'&&v552DocumentResultOK_(p.result,'PUBLIC_PRICES',scope))rows.push({pageId:p.pageId,state:'complete',result:p.result});
        else rows.push({pageId:p.pageId,state:'incomplete',result:null});
    }
    for(var id of ids)if(!seen.has(id))rows.push({pageId:id,state:'incomplete',result:null});
    return {pages:rows};
}
function v553BatchSchema_(){
    return {type:'object',required:['pages'],additionalProperties:false,properties:{pages:{type:'array',maxItems:4,items:{type:'object',required:['pageId','state','result'],additionalProperties:false,properties:{pageId:{type:'string'},state:{type:'string',enum:['complete','incomplete']},result:{anyOf:[v552DocumentSchema_('PUBLIC_PRICES'),{type:'null'}]}}}}}};
}
`;
 replace("function v552PublicRouteClass_(d, s, parts) {",helpers+"\nfunction v552PublicRouteClass_(d, s, parts) {");
 // Existing public classifier/privacy check runs first. Batch class cannot bypass it.
 replace("        documentClass = v552RequireApprovedVision_(d, s, parts);","        documentClass = v552RequireApprovedVision_(d, s, parts);\n        if(d.ocrBatchContract!==undefined){\n            var batchCap=v553BatchCapability_(s.dir), nativePdf=d.ocrBatchKind==='native-pdf', batchPages=v553BatchManifest_(prompt,vision,nativePdf), batchWire=prompt.length*3+parts.slice(1).reduce((n,p)=>n+p.inline_data.data.length+64,0);\n            check_(d.ocrBatchContract==='moit-v553-batch-1' && batchCap && batchPages && documentClass==='PUBLIC_PRICES' && (d.ocrBatchKind===undefined||nativePdf) && (nativePdf?vision&&batchCap.nativePdf===true&&parts.length===2&&parts[1].inline_data.mime_type==='application/pdf'&&parts[1].inline_data.data.length<=349528&&parts[1].inline_data.data.startsWith('JVBERi0'):vision?batchCap.visionBatch===true&&parts.length===batchPages.length+1&&parts.slice(1).every(p=>/^image\\/(jpeg|png|webp)$/.test(p.inline_data.mime_type)):d.action==='gemini_brief') && batchPages.length<=batchCap.maxPages && batchWire<=batchCap.maxWireBytes, 'OCR_ROUTE_MISMATCH','عقد دفعات الأسعار غير مؤهل');\n            var batchOutput=Math.max(512,256+batchPages.length*192+batchPages.reduce((n,p)=>n+p.rows,0)*100);\n            var batchThinking=batchCap.thinking, batchDifficulty=vision?'hard':batchPages.reduce((n,p)=>n+p.rows,0)>35?'balanced':'simple';\n            var batchBudget=batchThinking?Math.max(4096,batchOutput+batchThinking.reserveTokens):batchCap.maxOutputTokens;\n            check_(batchOutput<=batchCap.maxOutputTokens && batchBudget<=batchCap.maxOutputTokens && estimated+JSON.stringify(v553BatchSchema_()).length+256<=batchCap.maxInputTokens,'OCR_ROUTE_MISMATCH','تتجاوز الدفعة السعة الموثقة');\n            documentClass='PUBLIC_PRICES_BATCH';\n        }");
 // Only broaden the known public-price vision route; legacy gas, admin and report routes are unchanged.
 replace("if (d.action === 'gemini_vision') {\n        if (parts.length !== 2 || !/^image\\/(jpeg|png|webp)$/.test(parts[1].inline_data.mime_type)) return null;","if (d.action === 'gemini_vision') {\n        if(kind==='PUBLIC_PRICES'&&d.ocrBatchContract==='moit-v553-batch-1'){\n            var vc=v553BatchCapability_(s.dir), native=d.ocrBatchKind==='native-pdf', vp=v553BatchManifest_(text,true,native);\n            if(!vc||!vp||(native?vc.nativePdf!==true||parts.length!==2||parts[1].inline_data.mime_type!=='application/pdf'||parts[1].inline_data.data.length>349528:vc.visionBatch!==true||parts.length!==vp.length+1||!parts.slice(1).every(p=>/^image\\/(jpeg|png|webp)$/.test(p.inline_data.mime_type))))return null;\n        }else if (parts.length !== 2 || !/^image\\/(jpeg|png|webp)$/.test(parts[1].inline_data.mime_type)) return null;");
 replace("var t = Date.now(), res, code, body;\n            attempt++;","if(documentClass==='PUBLIC_PRICES_BATCH'&&vision&&!nativePdf)providerParts=[providerParts[0]].concat(batchPages.flatMap((p,i)=>[{text:'PAGE_ID: '+p.pageId},parts[i+1]]));\n            var t = Date.now(), res, code, body;\n            attempt++;");
 replace("dataClass: d.aiDataClass } : { action: d.action, parts: parts, json: json }","dataClass: d.aiDataClass, ...(documentClass==='PUBLIC_PRICES_BATCH'?{batchContract:'moit-v553-batch-1',batchKind:nativePdf?'native-pdf':vision?'vision':'text'}:{}) } : { action: d.action, parts: parts, json: json }");
 replace("function v552DocumentSchema_(kind) {","function v552DocumentSchema_(kind) {\n    if(kind==='PUBLIC_PRICES_BATCH')return v553BatchSchema_();");
 replace("if (!v552DocumentResultOK_(JSON.parse(replay.text), documentClass, s.dir))","if (documentClass==='PUBLIC_PRICES_BATCH' ? !v553BatchNormalize_(JSON.parse(replay.text),batchPages,s.dir) : !v552DocumentResultOK_(JSON.parse(replay.text), documentClass, s.dir))");
 replace("var cfg = { temperature: json ? 0.1 : 0.2, maxOutputTokens: 8192 };","var cfg = { temperature: json ? 0.1 : 0.2, maxOutputTokens: 8192 };\n            if(documentClass==='PUBLIC_PRICES_BATCH'){\n                if(model!==batchCap.model){result=ai542Error_('AI_POLICY_UNVERIFIED');break;}\n                cfg.maxOutputTokens=batchBudget;\n                if(batchThinking){var tv=batchThinking.values[batchDifficulty];cfg.thinkingConfig=batchThinking.kind==='thinkingLevel'?{thinkingLevel:tv.toUpperCase()}:{thinkingBudget:tv};}\n                if(batchCap.structuredOutput===true)cfg.responseJsonSchema=v553BatchSchema_();\n            }");
 replace("if (documentClass && !v552DocumentResultOK_(parsed, documentClass, s.dir))\n                                reason = 'INVALID_DOCUMENT_SCHEMA';","if(documentClass==='PUBLIC_PRICES_BATCH'){\n                                var normalized=v553BatchNormalize_(parsed,batchPages,s.dir);\n                                if(!normalized)reason='INVALID_DOCUMENT_SCHEMA';else txt=JSON.stringify(normalized);\n                            }else if (documentClass && !v552DocumentResultOK_(parsed, documentClass, s.dir))\n                                reason = 'INVALID_DOCUMENT_SCHEMA';");
 replace("if (a === 'ai_capabilities_v547') {\n        auth_(d);","if (a === 'ai_capabilities_v547') {\n        var batchSession=auth_(d);");
 // The actual deployed v55.2.6 has gasDirect in both doGet and authenticated capabilities.
 const capAt=s.indexOf("if (a === 'ai_capabilities_v547') {"), capEnd=s.indexOf('}',s.indexOf("gasDirect:'gas-public-v1'",capAt));
 if(capAt<0||capEnd<capAt)throw Error('CAPABILITY_REGION_MISMATCH');
 const capRegion=s.slice(capAt,capEnd);
 if(capRegion.split("gasDirect:'gas-public-v1'").length!==2)throw Error('CAPABILITY_GAS_ANCHOR_MISMATCH');
 s=s.slice(0,capAt)+capRegion.replace("gasDirect:'gas-public-v1'","gasDirect:'gas-public-v1', turboBatch:v553BatchCapability_(batchSession.dir)")+s.slice(capEnd);
 replace("out.batchEnabled = false; out.adaptiveModelSettings = false;","out.batchEnabled = false; out.batchPolicyConfigured = props_().getProperty('V553_TEXT_BATCH_POLICY') !== null; out.batchScopes = DIRS.filter(function(dir){return !!v553BatchCapability_(dir);}); out.batchEnabled = out.batchScopes.length>0; out.adaptiveModelSettings = out.batchScopes.some(function(dir){return !!v553BatchCapability_(dir).thinking;}); out.providerSchemaEnabled = out.batchScopes.some(function(dir){return v553BatchCapability_(dir).structuredOutput===true;});");
 new Function(s);return s;
}
if(typeof module!=='undefined'&&module.exports){module.exports={patch};if(require.main===module){const fs=require('node:fs'),p=process.argv[2],o=process.argv[3];if(!p||!o||require('node:path').resolve(p)===require('node:path').resolve(o))throw Error('Usage: node patch-v55.3-text-batch.cjs V553_DIAGNOSTICS.txt NEW_OUTPUT.txt');fs.writeFileSync(o,patch(fs.readFileSync(p,'utf8')),{encoding:'utf8',flag:'wx'});console.log('Candidate written. Flag remains off unless explicitly configured; zero provider calls.');}}
