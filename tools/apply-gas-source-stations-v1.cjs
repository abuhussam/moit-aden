'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm');
const helper=fs.readFileSync(path.join(__dirname,'../backend-patches/gas-source-stations-v1.gs'),'utf8');
function apply(src){
 assert(!src.includes('function gasStationRegistryV1_('),'already patched');
 const publicAnchor="if (a === 'agent_registry_choices_v3') return out_(gasAgentPublicChoicesV3_(getSS_(),d));",auth="var s = auth_(d);";
 assert.equal(src.split(publicAnchor).length,2);const at=src.indexOf(publicAnchor),post=src.indexOf('function doPost(');
 assert(post>=0&&post<at&&/held = lock\.tryLock\(25000\);\s*check_\(held, 'SERVER_BUSY'/.test(src.slice(post,at)),'lock proof missing');
 assert(src.slice(at+publicAnchor.length).trimStart().startsWith(auth),'auth anchor missing');
 const nl=src.includes('\r\n')?'\r\n':'\n';
 const publicLine="if (a === 'gas_station_read_v1') return out_(gasStationReadV1_(d));"+nl+"    ";
 const writeLine=nl+"    if (a === 'gas_station_add_v1' || a === 'gas_station_rename_v1') return out_(gasStationWriteV1_(d,s));";
 const tail=nl+helper.replace(/\r?\n/g,nl);
 const prefix=src.slice(0,at)+publicLine+src.slice(at),p=prefix.indexOf(auth,at+publicLine.length+publicAnchor.length)+auth.length;
 const result=prefix.slice(0,p)+writeLine+prefix.slice(p)+tail;
 assert.equal(result.slice(0,-tail.length).replace(publicLine,'').replace(writeLine,''),src,'source preservation');new vm.Script(result);return result;
}
function selfTest(){
 let saved=null,serial=0;const c={props_:()=>({getProperty:()=>saved,setProperty:(k,v)=>{saved=v;}}),check_:(v,code)=>{if(!v)throw Error(code);},fail_:code=>{throw Error(code);},dir_:v=>v,newId_:()=> 'ST-TEST-'+(++serial),Utilities:{newBlob:s=>({getBytes:()=>Buffer.from(s)})}};
 vm.createContext(c);vm.runInContext(helper,c);
 const district={role:'directorate',dir:'الشيخ عثمان'},admin={role:'admin'},read=()=>c.gasStationReadV1_({action:'gas_station_read_v1'}),add=n=>c.gasStationWriteV1_({action:'gas_station_add_v1',directorate:district.dir,name:n},district),rename=(id,rev,n,s=admin)=>c.gasStationWriteV1_({action:'gas_station_rename_v1',stationId:id,baseRevision:rev,name:n,directorate:district.dir},s);
 assert.equal(read().rows.length,8);assert.equal(saved,null);
 const one=add('محطة اختبار');assert.equal(one.rows.length,9);const id=one.selectedId;assert.equal(add('  محطة  إختبار ').selectedId,id);assert.equal(read().revision,1);
 assert.throws(()=>rename(id,1,'اسم معدل',district),/FORBIDDEN/);
 const two=rename(id,1,'محطة تجريبية');assert.equal(two.rows.length,9);assert(two.rows.find(r=>r.id===id).aliases.includes('محطة اختبار'));
 assert.equal(add('محطة اختبار').selectedId,id);assert.equal(read().revision,2);
 assert.throws(()=>rename(id,1,'اسم ثالث'),/REVISION_CONFLICT/);
 assert.throws(()=>rename(id,2,'محطة جعولة'),/STATION_NAME_CONFLICT/);
 assert.throws(()=>add('=bad'),/VALIDATION_ERROR/);
 assert.throws(()=>c.gasStationWriteV1_({action:'gas_station_delete_v1'},admin),/UNKNOWN_ACTION/);
 assert.throws(()=>c.gasStationWriteV1_({action:'gas_station_add_v1',directorate:'المعلا',name:'اختبار'},district),/FORBIDDEN/);
 assert.equal(read().rows.length,9);assert.equal(read().revision,2);
 const original=saved;saved='{';assert.throws(read,/STATION_REGISTRY_CORRUPT/);saved=original;
 console.log('PASS stations: 8 defaults, shared append, idempotency, admin rename, historical alias, concurrent revision conflict, no delete, corrupt fail closed');
}
module.exports={apply,selfTest};
if(require.main===module){selfTest();if(process.argv[2]!=='--test'){const [src,dst]=process.argv.slice(2);assert(src&&dst&&!fs.existsSync(dst)&&path.resolve(src)!==path.resolve(dst));fs.writeFileSync(dst,apply(fs.readFileSync(src,'utf8')),{flag:'wx'});}}
