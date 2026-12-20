import test from 'node:test';
import assert from 'node:assert/strict';
import { issuePickup, pickupCode, checkPickup, pickupMatch } from '../src/domain/pickup.js';
import { credit } from '../src/services/rewards.js';
import { Donation, User } from '../src/models/index.js';
import { createApp } from '../src/app.js';
import { tokenFor } from '../src/middleware/auth.js';

process.env.JWT_SECRET = 'testing-only-pickup-verification-secret';
const now = new Date('2026-12-20T12:00:00Z');
function accepted(start = now) {
  const row = { _id:'000000000000000000000001', donor:'donor', ngo:'ngo', status:'Accepted',
    holding:'Shelf-stable', deadline:new Date(+start + 3600000), pickupDeadline:new Date(+start + 1800000) };
  return Object.assign(row, issuePickup(row, start));
}

test('code lasts 15 minutes at most and expires exactly at pickup cutoff', () => {
  const row = accepted();
  assert.equal(+row.pickupExpires, +now + 900000);
  row.pickupDeadline = new Date(+now + 30000);
  Object.assign(row, issuePickup(row, now));
  const code = pickupCode(row);
  assert.match(code, /^[0-9]{6}$/);
  assert.ok(checkPickup(row, code, now));
  assert.throws(() => checkPickup(row, code, row.pickupDeadline), /fresh/);
  assert.throws(() => issuePickup(row, row.pickupDeadline), /deadline/);
});
test('malformed, incorrect, locked and reused codes fail', () => {
  const row = accepted();
  const code = pickupCode(row);
  assert.throws(() => checkPickup(row, '12', now), /six digits/);
  assert.equal(checkPickup(row, code === '000000' ? '999999' : '000000', now), false);
  assert.throws(() => checkPickup({...row, pickupFailures:5}, code, now), /locked/);
  assert.throws(() => checkPickup({...row, status:'Collected'}, code, now), /pending/);
});
test('rotation invalidates the previous conditional write', () => {
  const row = accepted();
  const before = pickupMatch(row, now);
  Object.assign(row, issuePickup(row, now));
  assert.notEqual(before.pickupKey, row.pickupKey);
  assert.equal(before.status, 'Accepted');
  assert.equal(before.ngo, row.ngo);
  assert.equal(before.pickupFailures.$lt, 5);
  assert.equal(before.pickupExpires.$gt, now);
});
test('legacy collections cannot debit sponsorships', async () => {
  assert.match(await credit({}, {verified:true}, null, now), /verification required/);
});

test('Express gates disclosure, locks wrong guesses, renews and consumes a code once', async t => {
  const row = accepted(new Date());
  const donor = { role:'donor', _id:'donor', verified:true };
  const ngo = { role:'ngo', _id:'ngo', verified:true };
  t.mock.method(User,'findById',async id => id === 'donor' ? donor : ngo);
  t.mock.method(Donation,'updateMany',async()=>({}));
  t.mock.method(Donation,'findById',async()=>({...row}));
  t.mock.method(Donation,'findOne',filter=>({select:async()=>
    filter.donor === row.donor && filter.status === row.status ? {...row} : null}));
  t.mock.method(Donation,'findOneAndUpdate',(filter, update)=>{
    assert.equal(filter.pickupKey,row.pickupKey);
    if (update.$inc) row.pickupFailures++;
    if (update.$set) Object.assign(row,update.$set);
    if (update.$unset) {
      for (const key of Object.keys(update.$unset)) delete row[key];
      return {...row};
    }
    return {select:async()=>({...row})};
  });
  const server=createApp().listen(0,'127.0.0.1');
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  await new Promise(resolve=>server.once('listening',resolve));
  const base='http://127.0.0.1:'+server.address().port+'/api/donations/'+row._id;
  const post=(account,path,body={})=>fetch(base+path,{method:'POST',headers:{
    Authorization:'Bearer '+tokenFor(account),'Content-Type':'application/json'
  },body:JSON.stringify(body)});
  const collect=code=>post(ngo,'/action',{action:'collect',code,packaging:true,appearance:true,storage:true,label:true,transport:true});
  assert.equal((await post(ngo,'/pickup-code')).status,403);
  const reveal = await post(donor,'/pickup-code');
  assert.match(reveal.headers.get('cache-control'),/no-store/);
  const {code} = await reveal.json();
  for(let i=1;i<=5;i++) assert.equal((await collect(code==='000000'?'111111':'000000')).status,i===5?429:400);
  assert.equal((await collect(code)).status,429);
  const fresh=await (await post(donor,'/pickup-code',{renew:true})).json();
  const response=await collect(fresh.code);
  assert.equal(response.status,200);
  const {donation}=await response.json();
  assert.ok(donation.pickupVerifiedAt);
  assert.equal(row.pickupKey,undefined);
  assert.equal((await collect(fresh.code)).status,409);
});
