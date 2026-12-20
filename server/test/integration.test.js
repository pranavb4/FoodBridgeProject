import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

test('MongoDB-backed end-to-end API workflow', { skip: !process.env.MONGODB_TEST_URI }, async t => {
  process.env.JWT_SECRET = 'test-only-jwt-secret-with-more-than-32-characters';
  const { default: mongoose } = await import('mongoose');
  const { default: bcrypt } = await import('bcryptjs');
  const { User, Donation, Sponsorship, Reward } = await import('../src/models/index.js');
  const { createApp } = await import('../src/app.js');
  process.env.DAILY_REWARD_RUPEES = '500';
  const dbName = 'foodbridge_test_' + randomUUID().replaceAll('-', '');
  await mongoose.connect(process.env.MONGODB_TEST_URI, { dbName });
  const server = createApp().listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening',resolve));
  t.after(async()=>{
    await new Promise(resolve=>server.close(resolve));
    // Only the randomly named isolated test database created above is dropped.
    if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  const base='http://127.0.0.1:'+server.address().port+'/api';
  async function request(route,method='GET',body,token){
    const response=await fetch(base+route,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});
    return {status:response.status,data:await response.json()};
  }
  await Promise.all([User.init(), Donation.init(), Sponsorship.init(), Reward.init()]);
  assert.equal((await request('/health')).status, 200);
  if (process.env.CHECK_BUILT_APP === '1') {
    const { checkDeployment } = await import('../scripts/check-deployment.js');
    await checkDeployment(base.replace(/\/api$/, ''));
  }
  const pass='Testing123!';
  await User.create({name:'Admin',email:'admin@test.example',passwordHash:await bcrypt.hash(pass,4),role:'admin',city:'Panvel',verified:true});
  const login=async email=>(await request('/auth/login','POST',{email,password:pass})).data.token;
  const admin=await login('admin@test.example');
  const register=async role=>{
    const r=await request('/auth/register','POST',{name:role,email:role+'@test.example',password:pass,role,city:'Panvel',registration:'Test only'});
    assert.equal(r.status,201);return r.data;
  };
  const donor=await register('donor'),ngo=await register('ngo'),sponsor=await register('sponsor');
  const payload={name:'Test rice',category:'Vegetarian',holding:'Hot',servings:12,preparedAt:new Date(Date.now()-60000),pickupDeadline:new Date(Date.now()+1800000),deadline:new Date(Date.now()+3600000),temperature:67,city:'Panvel',address:'Test pickup',allergens:'Rice',unserved:true,cleanPackaging:true,storageConfirmed:true};
  assert.equal((await request('/donations','POST',payload,donor.token)).status,403);
  for (const user of [donor,ngo]) assert.equal((await request('/admin/users/'+user.user.id+'/verify','PATCH',{name:user.user.name,verified:true},admin)).status,200);
  assert.equal((await request('/auth/login','POST',{email:'donor@test.example',password:'bad'})).status,401);
  assert.equal((await request('/sponsorships','POST',{title:'Test campaign',amount:1000},sponsor.token)).status,201);
  assert.equal((await request('/donations','POST',{...payload,servings:0},donor.token)).status,400);
  const created=await request('/donations','POST',payload,donor.token);assert.equal(created.status,201);
  const donationId=created.data.donation._id;
  const matches = await request('/matches','GET',undefined,ngo.token);
  assert.equal(matches.data.matches[0]._id, donationId);
  assert.equal(matches.data.matches[0].address, undefined);
  const partners = await request('/matches','GET',undefined,donor.token);
  assert.equal(partners.data.matches[0]._id, ngo.user.id);
  assert.equal(partners.data.matches[0].email, undefined);
  const report = await request('/admin/activity','GET',undefined,admin);
  assert.equal(report.data.activity.filter(row => row.action === 'Verified').length, 2);
  assert.equal(report.data.donations[0]._id, donationId);
  const action=(name,token,body={})=>request('/donations/'+donationId+'/action','POST',{...body,action:name},token);
  const listings=await request('/donations','GET',undefined,ngo.token);
  assert.equal(listings.data.donations[0].address,undefined);
  const first = await action('request',ngo.token);
  assert.equal(first.status,200);
  const inbox = async token => (await request('/notifications','GET',undefined,token)).data.items;
  const [alert] = await inbox(donor.token);
  assert.equal(alert.donationId, donationId);
  assert.equal(first.data.donation.alerts, undefined);
  const acknowledge = token => request('/notifications/read','PATCH',{ids:[alert._id]},token);
  await acknowledge(ngo.token);
  assert.equal((await inbox(donor.token))[0].readAt, undefined);
  assert.equal((await acknowledge(donor.token)).status, 200);
  assert.ok((await inbox(donor.token))[0].readAt);
  const oldRequest = {requestAt:first.data.donation.requestAt};
  assert.equal((await action('withdraw',donor.token,oldRequest)).status,403);
  const released = await action('withdraw',ngo.token,oldRequest);
  assert.equal(released.status,200);
  assert.equal(released.data.donation.status,'Available');
  assert.equal(released.data.donation.ngo,undefined);
  assert.equal(released.data.donation.requestAt,undefined);
  assert.equal((await action('withdraw',ngo.token,oldRequest)).status,409);
  const next = await action('request',ngo.token);
  assert.equal(next.status,200);
  const current = {requestAt:next.data.donation.requestAt};
  assert.equal((await action('accept',donor.token,oldRequest)).status,409);
  assert.equal((await action('request',ngo.token)).status,409);
  assert.equal((await action('accept',ngo.token)).status,403);
  assert.equal((await action('accept',donor.token,current)).status,200);
  assert.equal((await action('withdraw',ngo.token,current)).status,409);
  const accepted=await request('/donations','GET',undefined,ngo.token);
  assert.equal(accepted.data.donations[0].address,'Test pickup');
  const codeUrl = '/donations/'+donationId+'/pickup-code';
  assert.equal((await request(codeUrl,'POST',{},ngo.token)).status,403);
  const credentials = await request(codeUrl,'POST',{},donor.token);
  assert.match(credentials.data.code,/^[0-9]{6}$/);
  assert.equal(accepted.data.donations[0].pickupKey,undefined);
  const inspection={code:credentials.data.code,packaging:true,appearance:true,storage:true,label:true,transport:true,temperature:68};
  assert.equal((await action('collect',ngo.token,{...inspection,temperature:30})).status,400);
  const wrongCode = inspection.code === '000000' ? '999999' : '000000';
  assert.equal((await action('collect', ngo.token, { ...inspection, code: wrongCode })).status, 400);
  assert.equal((await Donation.findById(donationId)).status, 'Accepted');
  const collected = await action('collect',ngo.token,inspection);
  assert.equal(collected.status,200);
  assert.ok(collected.data.donation.pickupVerifiedAt);
  assert.equal((await action('collect',ngo.token,inspection)).status,409);
  assert.equal((await request(codeUrl,'POST',{},donor.token)).status,404);
  // Once collected, a passed pickup cutoff must not interrupt a timely distribution.
  await Donation.updateOne({_id:donationId},{$set:{pickupDeadline:new Date(Date.now()-1000)}});
  const distribute = () => action('distribute', ngo.token, {
    servings: 11, area: 'Panvel', temperature: 66, finalCheck: true
  });
  const attempts = await Promise.all([distribute(), distribute()]);
  assert.deepEqual(attempts.map(r => r.status).sort(), [200, 409]);
  assert.equal(await Reward.countDocuments({donation:donationId}),1);
  assert.equal((await Sponsorship.findOne({sponsor:sponsor.user.id})).remainingPaise,89000);
  const rewards=await request('/rewards','GET',undefined,donor.token);
  assert.equal(rewards.data.rewards[0].amountPaise,11000);
  assert.equal((await inbox(donor.token)).filter(item => item.title.includes('INR 110.00')).length, 1);
  assert.ok((await inbox(ngo.token)).some(item => item.title.includes('accepted')));
  assert.equal((await request('/admin/users','GET',undefined,donor.token)).status,403);
  // A second distribution for the same batch must not immediately draw down funds.
  const duplicate = await Donation.create({ ...payload, name: ' TEST   rice ', status: 'Collected', pickupVerifiedAt: new Date(),
    donor: donor.user.id, ngo: ngo.user.id });
  const sent = await request('/donations/'+duplicate._id+'/action','POST',{
    action:'distribute',servings:10,area:'Panvel',temperature:66,finalCheck:true
  },ngo.token);
  assert.equal(sent.status,200);
  assert.equal(sent.data.donation.rewardPaise,0);
  assert.equal(await Reward.countDocuments({donation:duplicate._id}),0);
  assert.equal((await request('/admin/reviews','GET',undefined,ngo.token)).status,403);
  const queue = await request('/admin/reviews','GET',undefined,admin);
  assert.equal(queue.data.reviews[0].review.match._id,donationId);
  const approve = () => request('/admin/reviews/'+duplicate._id,'PATCH',
    {decision:'Approved',reason:'Separate test batch'},admin);
  assert.equal((await approve()).status,200);
  assert.equal((await approve()).status,409);
  assert.equal(await Reward.countDocuments({donation:duplicate._id}),1);
  assert.equal((await Sponsorship.findOne({sponsor:sponsor.user.id})).remainingPaise,79000);
  for (const token of [donor.token, ngo.token]) {
    const stats = await request('/stats','GET',undefined,token);
    assert.equal(stats.status, 200);
    assert.equal(stats.data.pickups, 2);
    assert.equal(stats.data.completed, 2);
    assert.equal(stats.data.servings, 21);
    assert.equal(stats.data.rewards, 21000);
    assert.equal(stats.data.week.reduce((sum, row) => sum + row.servings, 0), 21);
  }
  const late = await request('/donations','POST',payload,donor.token);
  assert.equal(late.status,201);
  await Donation.updateOne({_id:late.data.donation._id},{$set:{pickupDeadline:new Date(Date.now()-1000)}});
  const expired = await request('/donations/'+late.data.donation._id+'/action','POST',{action:'request'},ngo.token);
  assert.equal(expired.status,409);
  assert.equal((await Donation.findById(late.data.donation._id)).status,'Expired');
});
