'use strict';
const assert=require('node:assert/strict'),{priceCategories}=require('../tools/v33-classified-price-pdf.cjs'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('ops.html','utf8'),start=source.indexOf('const COMMODITY_GROUPS = ['),end=source.indexOf('const ALL_ITEMS = ',start);assert(start>=0&&end>start);
const groups=vm.runInNewContext(source.slice(start,end)+'\nCOMMODITY_GROUPS;'),items=groups.flatMap(g=>g.items),map=priceCategories();
assert.equal(items.length,89);assert.equal(Object.keys(map).length,89);assert.equal(new Set(items.map(x=>x.id)).size,89);
const totals={};for(const item of items){assert(map[item.id],'unclassified '+item.id);totals[map[item.id]]=(totals[map[item.id]]||0)+1;}
assert.deepEqual(Object.values(totals),[15,12,11,14,12,9,3,2,5,6]);assert.equal(map.vm3,'الخضروات');assert.equal(map.vm4,'اللحوم الحمراء');
console.log('PASS V33 explicit PDF catalog 89/89 / 10 categories',JSON.stringify(totals));
