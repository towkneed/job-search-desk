import assert from 'node:assert/strict'
import {makeLink,parseTicket,accepted} from '../lib/local-files.ts'
import {pickerResponse} from '../lib/interview-ids.ts'
import {job} from '../lib/model.ts'
const key='ab'.repeat(16),nonce='fe'.repeat(16)
const row={id:'DEMO-001',company:'Test',role:'Test'}
const parsed=job.parse({...row,localResume:key,resume:'sensitive.pdf',notes:'private'})
assert.equal(job.parse(row).localLetter,'')
assert.throws(()=>job.parse({...row,localLetter:'file:///bad'}))
for(const kind of ['resume','letter']){
 const code='IN3:DEMO-001:'+kind+':'+key
 const receipt=code+':'+nonce
 const p={[kind]:nonce}
 assert.equal(makeLink(row.id,kind,'choose',nonce),'jobdesk-notes://documents/DEMO-001/'+kind+'/choose/'+nonce)
 assert.equal(accepted(receipt,row.id,p).key,key)
 assert.equal(accepted(receipt,row.id,{}),null)
 assert.equal(accepted(receipt,'DEMO-002',p),null)
 assert.equal(accepted(receipt,row.id,{[kind]:key}),null)
 assert.equal(accepted(code,row.id,p,true).key,key)
 assert.equal(accepted(code,row.id,p),null)
 assert.equal(accepted(receipt,row.id,p,true),null)
 assert.equal(parseTicket(code+'/extra'),null)
}
assert.throws(()=>makeLink('../bad','resume','history',''))
assert.throws(()=>makeLink('A','resume','open',''))
const sync=await pickerResponse(nonce,[parsed]).json()
assert.equal(sync.jobs[0].localResume,key)
assert.equal(sync.jobs[0].localLetter,'')
assert.ok(!JSON.stringify(sync).includes('sensitive.pdf'))
assert.ok(!JSON.stringify(sync).includes('private'))
console.log('Job and version validation, manual and automatic return, privacy projection and legacy records passed.')
import {readFragment,pendingMatches,mergeLinkChange,ttl} from '../lib/local-files.ts'
const t=readFragment('#link=IN3:DEMO-001:resume:'+key+':'+nonce)
const pending=JSON.stringify({job:row.id,kind:'resume',previous:'',nonce,at:1000})
assert.equal(pendingMatches(pending,t,'',1050),true)
assert.equal(pendingMatches(pending,t,'',1000+ttl),false)
assert.equal(pendingMatches(pending,t,key,1050),false)
assert.equal(pendingMatches(null,t,'',1050),false)
assert.equal(pendingMatches(pending,{...t,kind:'letter'},'',1050),false)
assert.equal(pendingMatches(pending,{...t,job:'OTHER'},'',1050),false)
assert.equal(pendingMatches(pending,{...t,nonce:key},'',1050),false)
assert.equal(readFragment('#link=%'),null)
assert.equal(readFragment('#link=IN3:DEMO-001:resume:'+key),null)
assert.deepEqual(readFragment('#link='+encodeURIComponent('IN3:DEMO-001:resume:'+key+':'+nonce)),t)
const base=job.parse({...row,rev:1})
const live={...base,rev:2,localResume:key}
const draft={...base,notes:'unsaved'}
assert.deepEqual(mergeLinkChange(base,draft,live),{...live,notes:'unsaved'})
assert.equal(mergeLinkChange(base,draft,{...live,notes:'separate edit'}),null)
assert.equal(mergeLinkChange(base,{...draft,localResume:nonce},live),null)
console.log('Pending requests, expiry, fragment parsing and draft conflict handling passed.')
