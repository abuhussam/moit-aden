'use strict';
// Offline, fail-closed source transformer. Never reads Script Properties or calls Gemini.
function patch(source){
 if(typeof source!=='string'||!source.includes('function preflightV556DirectGasReadOnly(')||!source.includes("gasDirect:'gas-public-v1'")||!source.includes('v55.2.6-direct-gemini-import'))throw Error('INPUT_MUST_BE_V556_FULL_SOURCE');
 if(source.includes('function preflightV553TurboCoreReadOnly('))throw Error('ALREADY_PATCHED');
 const anchor="            result = reason ? ai542Error_(reason, code === 400 ? {providerHttpStatus:400, providerReject:v555RejectKind_(body), retrySafe:false} : null) : { status: 'success', text: txt, model: model, finishReason: 'STOP' };";
 if(source.split(anchor).length!==2)throw Error('PROVIDER_RESULT_ANCHOR_MISMATCH');
 const add=`
            // v55.3 diagnostic extension; quota ledger, admission and retry semantics stay unchanged.
            var v553Finish = candidate && candidate.finishReason;
            if (typeof v553Finish === 'string' && /^(STOP|MAX_TOKENS|SAFETY|RECITATION|LANGUAGE|OTHER|BLOCKLIST|PROHIBITED_CONTENT|SPII|MALFORMED_FUNCTION_CALL|IMAGE_SAFETY|NO_IMAGE|IMAGE_OTHER|UNEXPECTED_TOOL_CALL|FINISH_REASON_UNSPECIFIED)$/.test(v553Finish))
                result.finishReason = v553Finish;
            var v553Usage = body && body.usageMetadata;
            if (v553Usage && typeof v553Usage === 'object') {
                result.usageMetadata = {};
                ['promptTokenCount','candidatesTokenCount','thoughtsTokenCount','totalTokenCount','cachedContentTokenCount'].forEach(function(k) {
                    var n = v553Usage[k]; result.usageMetadata[k] = Number.isSafeInteger(n) && n >= 0 ? n : null;
                });
            }
            if (documentClass && code === 200 && reason === 'INCOMPLETE_RESPONSE' && v553Finish === 'MAX_TOKENS') {
                result.code = 'MAX_TOKENS'; result.error = 'بلغ توليد المستند حد المخرجات؛ لم تُعتمد النتيجة'; result.retrySafe = false;
            } else if (documentClass && code === 200 && (reason === 'CONTENT_BLOCKED' || reason === 'INCOMPLETE_RESPONSE' && /^(SAFETY|IMAGE_SAFETY|BLOCKLIST|PROHIBITED_CONTENT|SPII)$/.test(v553Finish || ''))) {
                result.code = 'SAFETY_BLOCK'; result.error = 'أوقف مزود التحليل توليد المستند لأسباب السلامة'; result.retrySafe = false;
            }`;
 const out=source.replace(anchor,()=>anchor+add)+`
function preflightV553TurboCoreReadOnly() {
    var out = preflightV556DirectGasReadOnly();
    out.release = 'v55.3-diagnostics-compat'; out.readOnly = true; out.providerCalls = 0;
    out.finishReasonMetadata = true; out.usageMetadata = true;
    out.batchEnabled = false; out.adaptiveModelSettings = false; out.providerSchemaMode = 'JSON_MODE_STRICT_VALIDATION';
    out.turboCoreReady = false;
    Logger.log(JSON.stringify(out)); return out;
}
`;
 new Function(out);
 return out;
}
if(typeof module!=='undefined'&&module.exports){
 module.exports={patch};
 if(require.main===module){
   const fs=require('node:fs'),p=process.argv[2],o=process.argv[3];
   if(!p||!o||require('node:path').resolve(p)===require('node:path').resolve(o))throw Error('Usage: node patch-v55.3-diagnostics.cjs FULL_V556.txt NEW_OUTPUT.txt');
   fs.writeFileSync(o,patch(fs.readFileSync(p,'utf8')),{encoding:'utf8',flag:'wx'});
   console.log('PASS: new candidate written, original untouched; no provider calls.');
 }
}
