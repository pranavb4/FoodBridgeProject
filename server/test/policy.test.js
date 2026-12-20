import test from 'node:test';
import assert from 'node:assert/strict';
import { donationInput, inspectInput, checkTemperature, ensureTransition, rewardFor, amountToPaise } from '../src/domain/policy.js';
const now = new Date('2026-12-20T12:00:00Z');
const valid = { name:'Rice', category:'Vegetarian', holding:'Hot', servings:25, preparedAt:'2026-12-20T11:45:00Z', pickupDeadline:'2026-12-20T12:30:00Z', deadline:'2026-12-20T13:00:00Z', temperature:67, city:'Panvel',address:'Pickup point',allergens:'Rice',unserved:true,cleanPackaging:true,storageConfirmed:true };
test('accepts and normalizes a valid donation',()=>{ const d=donationInput(valid,now); assert.equal(d.servings,25); assert.ok(d.deadline instanceof Date); assert.ok(d.pickupDeadline instanceof Date); });
test('rejects zero, negative or fractional servings',()=>{ for(const servings of [0,-2,4.2,1001]) assert.throws(()=>donationInput({...valid,servings},now),/Quantity/); });
test('rejects expired or out-of-policy deadline',()=>{ for (const deadline of ['2026-12-20T11:59:00Z','2026-12-20T15:00:00Z']) assert.throws(()=>donationInput({...valid,deadline},now)); });
test('requires a separate future pickup cutoff before consumption',()=>{
  for(const pickupDeadline of [undefined,'2026-12-20T11:59:00Z','2026-12-20T12:00:00Z','2026-12-20T13:00:00Z','2026-12-20T13:01:00Z']) {
    assert.throws(()=>donationInput({...valid,pickupDeadline},now),/pickup/i);
  }
});
test('inspection rejects a passed pickup cutoff even with time left to consume',()=>{
  const d=donationInput(valid,now);
  const checks={packaging:true,appearance:true,storage:true,label:true,transport:true,temperature:65};
  assert.throws(()=>inspectInput(checks,d,new Date('2026-12-20T12:30:00Z')),/Pickup deadline/);
  assert.doesNotThrow(()=>inspectInput(checks,{...d,pickupDeadline:undefined},new Date('2026-12-20T12:45:00Z')));
});
test('rejects unknown safety history',()=>assert.throws(()=>donationInput({...valid,storageConfirmed:false},now),/Confirm/));
test('rejects insufficient hot holding temperature',()=>assert.throws(()=>checkTemperature(55,'Hot','Vegetarian'),/temperature/i));
test('non-vegetarian holding threshold is stricter',()=>{assert.throws(()=>checkTemperature(66,'Hot','Non-vegetarian'));assert.equal(checkTemperature(70,'Hot','Non-vegetarian'),70)});
test('cold holding and missing measurements',()=>{assert.equal(checkTemperature(4,'Cold','Vegetarian'),4);assert.throws(()=>checkTemperature(8,'Cold','Vegetarian'));assert.throws(()=>checkTemperature('','Cold','Vegetarian'))});
test('only packaged foods can use shelf-stable policy',()=>assert.throws(()=>donationInput({...valid,holding:'Shelf-stable'},now)));
test('inspection requires all checks and a live deadline',()=>{ const d=donationInput(valid,now);const checks={packaging:true,appearance:true,storage:true,label:true,transport:true,temperature:65};assert.ok(inspectInput(checks,d,now).checkedAt);assert.throws(()=>inspectInput({...checks,appearance:false},d,now));assert.throws(()=>inspectInput(checks,d,new Date('2026-12-20T14:00:00Z'))); });
test('valid transitions and prohibited jumps',()=>{ for(const [a,b] of [['Available','Requested'],['Requested','Accepted'],['Accepted','Collected'],['Collected','Distributed']]) assert.doesNotThrow(()=>ensureTransition(a,b));for(const [a,b] of [['Available','Distributed'],['Distributed','Collected'],['Expired','Requested']]) assert.throws(()=>ensureTransition(a,b)); });
test('reward is limited to thirty actual servings at demo rate',()=>{assert.equal(rewardFor(12),12000);assert.equal(rewardFor(100),30000)});
test('sponsorship budget converts currency into integer paise',()=>{assert.equal(amountToPaise(100.25),10025);assert.throws(()=>amountToPaise(20));assert.throws(()=>amountToPaise(100.123));});
