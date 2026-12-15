'use strict';
const fs=require('node:fs'),cp=require('node:child_process'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const lock=JSON.parse(fs.readFileSync('docs/engineering/smart-agent-sync-unified-storage/protected-source-lock.json','utf8'));
const head=cp.execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),entries=[];
for(const r of lock.protectedPaths){const got=cp.execFileSync('git',['hash-object','--',r.path],{encoding:'utf8'}).trim();assert.equal(got,r.gitBlob,'unapproved source difference '+r.path);entries.push({...r,sha256:crypto.createHash('sha256').update(fs.readFileSync(r.path)).digest('hex')});}
fs.mkdirSync('qualification-evidence',{recursive:true});fs.writeFileSync('qualification-evidence/source-freeze.json',JSON.stringify({head,frozen:lock.sourceSha,entries},null,2)+'\n');
console.log('SOURCE_FREEZE_PASS '+entries.length+' files; '+head);
