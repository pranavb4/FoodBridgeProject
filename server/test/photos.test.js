import { issuePickup, pickupCode } from '../src/domain/pickup.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { crc32, deflateSync } from 'node:zlib';
import { cleanPhoto, mayViewPhoto } from '../src/domain/photos.js';
import { storePhoto, readPhoto, discardPhoto } from '../src/services/photos.js';
import { Donation, User } from '../src/models/index.js';
import { createApp } from '../src/app.js';
import { tokenFor } from '../src/middleware/auth.js';

function chunk(type, data) {
  const part = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(part.length + 8);
  out.writeUInt32BE(data.length);
  part.copy(out,4);
  out.writeUInt32BE(crc32(part),out.length - 4);
  return out;
}
function sample(width = 1) {
  const header = Buffer.from('00000001000000010806000000','hex');
  header.writeUInt32BE(width);
  return 'data:image/png;base64,' + Buffer.concat([
    Buffer.from('89504e470d0a1a0a','hex'), chunk('IHDR',header),
    chunk('tEXt',Buffer.from('private location')),
    chunk('IDAT',deflateSync(Buffer.from([0,0,0,0,255]))),chunk('IEND',Buffer.alloc(0))
  ]).toString('base64');
}
test('valid PNG is stripped of metadata and can be read back', async () => {
  process.env.PHOTO_STORAGE = 'mongodb';
  const saved = await storePhoto(sample());
  assert.equal(saved.bytes.includes('private location'),false);
  assert.deepEqual(await readPhoto(saved),cleanPhoto(sample()));
});
test('rejects bad signatures, corrupt, oversized and truncated PNGs', () => {
  for (const input of [null, 'data:image/png;base64,QQ==', sample(851),sample(2),sample().slice(0,-8),sample().replace('IHDR','X').slice(0,50)]) {
    assert.throws(() => cleanPhoto(input));
  }
});
test('inspection evidence is restricted to admin and assigned verified NGO', () => {
  const record = { donor:'d', ngo:'n', status:'Collected' };
  const allowed = (role, id, kind, verified = true) => mayViewPhoto({role,_id:id,verified},record,kind);
  assert.equal(allowed('admin','a','inspection'),true);
  assert.equal(allowed('ngo','n','inspection'),true);
  assert.equal(allowed('ngo','n','inspection',false),false);
  assert.equal(allowed('donor','d','inspection'),false);
  assert.equal(allowed('donor','d','food'),true);
  assert.equal(allowed('ngo','other','food'),false);
  assert.equal(allowed('sponsor','s','food'),false);
  record.status='Available';
  assert.equal(allowed('ngo','other','food'),true);
});
test('Cloudinary transport requests authenticated storage, delivery and cleanup', async t => {
  Object.assign(process.env,{PHOTO_STORAGE:'cloudinary',CLOUDINARY_CLOUD_NAME:'demo',
    CLOUDINARY_API_SECRET:'test-only',CLOUDINARY_API_KEY:'test'});
  t.after(()=>{process.env.PHOTO_STORAGE='mongodb';});
  const calls = [];
  t.mock.method(globalThis,'fetch',async (url,options) => {
    calls.push(url);
    if (options.body) {
      assert.equal(options.body.get('type'),'authenticated');
      assert.ok(options.body.get('signature'));
      return Response.json({public_id:options.body.get('public_id'),type:'authenticated'});
    }
    return new Response(cleanPhoto(sample()),{headers:{'content-type':'image/png'}});
  });
  const photo = await storePhoto(sample());
  assert.deepEqual(await readPhoto(photo),cleanPhoto(sample()));
  await discardPhoto(photo);
  assert.match(calls[1],/image\/authenticated\/s--/);
  assert.ok(calls[2].endsWith('/destroy'));
});
test('photo API returns PNG only to allowed accounts and excludes bytes from create response', async t => {
  process.env.JWT_SECRET='isolated-test-secret-for-photos-only';
  process.env.PHOTO_STORAGE='mongodb';
  const id='000000000000000000000001';
  const user={role:'donor',_id:id,verified:true};
  const record = new Donation({donor:id,foodImage:{bytes:cleanPhoto(sample())},hasFoodImage:true});
  t.mock.method(User,'findById',async()=>user);
  t.mock.method(Donation,'findById',()=>({select:async()=>record}));
  t.mock.method(Donation,'create',async data=>new Donation(data));
  const server=createApp().listen(0,'127.0.0.1');
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  await new Promise(resolve=>server.once('listening',resolve));
  const url='http://127.0.0.1:'+server.address().port+'/api/donations';
  const headers={Authorization:'Bearer '+tokenFor(user),'Content-Type':'application/json'};
  const payload={name:'Test',city:'Panvel',address:'Demo',allergens:'Rice',category:'Packaged',
    holding:'Shelf-stable',servings:5,preparedAt:new Date(),pickupDeadline:new Date(Date.now()+60000),
    deadline:new Date(Date.now()+120000),unserved:true,cleanPackaging:true,storageConfirmed:true,photo:sample()};
  const result=await fetch(url,{method:'POST',headers,body:JSON.stringify(payload)});
  assert.equal(result.status,201);
  const {donation}=await result.json();
  assert.equal(donation.foodImage,undefined);
  assert.equal(donation.hasFoodImage,true);
  const path=url+'/'+record._id+'/photos/food';
  const response=await fetch(path,{headers});
  assert.equal(response.status,200);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()),cleanPhoto(sample()));
  const assigned = '000000000000000000000002';
  const row = { _id:record._id, donor:id, ngo:assigned, status:'Accepted', holding:'Shelf-stable',
    pickupDeadline:new Date(Date.now()+60000), deadline:new Date(Date.now()+120000) };
  Object.assign(row, issuePickup(row));
  t.mock.method(Donation,'updateMany',async()=>({}));
  Donation.findById.mock.mockImplementation(()=>row);
  const update = t.mock.method(Donation,'findOneAndUpdate', async (filter,changes) => {
    assert.equal(filter.ngo,assigned);
    assert.deepEqual(changes.$set.inspectionImage.bytes,cleanPhoto(sample()));
    return { ...row, ...changes.$set };
  });
  user.role='ngo';
  user._id=assigned;
  const inspected = await fetch(url+'/'+record._id+'/action',{method:'POST',headers,
    body:JSON.stringify({action:'collect',code:pickupCode(row),photo:sample(),packaging:true,appearance:true,
      storage:true,label:true,transport:true})});
  assert.equal(inspected.status,200);
  assert.equal(update.mock.callCount(),1);
  const collected=(await inspected.json()).donation;
  assert.equal(collected.inspectionImage,undefined);
  assert.equal(collected.hasInspectionImage,true);
  Donation.findById.mock.mockImplementation(()=>({select:async()=>record}));
  user.role='sponsor';
  assert.equal((await fetch(path,{headers})).status,404);
  assert.equal((await fetch(path)).status,401);
});
