import { PhotoPicker } from './Photos';
import React, { useState } from 'react';
import { Field, Notice, Check } from './ui';
import { localInput } from '../api';
const blankDonation = () => ({ name: '', category: 'Vegetarian', holding: 'Hot', servings: '', preparedAt: localInput(Date.now() - 60000 * 10), pickupDeadline: localInput(Date.now() + 60000 * 30), deadline: localInput(Date.now() + 60000 * 60), temperature: '', city: '', address: '', allergens: '', unserved: false, cleanPackaging: false, storageConfirmed: false });
export function DonationForm({ existing, city, submit, close }) {
  const [form,setForm] = useState(existing?{ ...existing,preparedAt:localInput(existing.preparedAt),pickupDeadline:localInput(existing.pickupDeadline ?? existing.deadline),deadline:localInput(existing.deadline),temperature:existing.temperature??'' }:{...blankDonation(),city});
  const [processing, setProcessing] = useState(false);
  const change = (k,v) => setForm(f=>({...f,[k]:v}));
  return <form className="form" onSubmit={e=>{e.preventDefault();if(processing)return;submit({...form,preparedAt:new Date(form.preparedAt).toISOString(),pickupDeadline:new Date(form.pickupDeadline).toISOString(),deadline:new Date(form.deadline).toISOString()});}}>
    <div className="form-grid">
      <Field label="Food name"><input required maxLength="100" value={form.name} onChange={e=>change('name',e.target.value)} placeholder="e.g. Rice and dal"/></Field>
      <Field label="Servings"><input required type="number" min="1" max="1000" value={form.servings} onChange={e=>change('servings',e.target.value)}/></Field>
      <Field label="Food category"><select value={form.category} onChange={e=>{change('category',e.target.value);if(e.target.value!=='Packaged'&&form.holding==='Shelf-stable')change('holding','Hot')}}><option>Vegetarian</option><option>Non-vegetarian</option><option>Packaged</option></select></Field>
      <Field label="Holding method"><select value={form.holding} onChange={e=>change('holding',e.target.value)}><option>Hot</option><option>Cold</option>{form.category==='Packaged'&&<option>Shelf-stable</option>}</select></Field>
      <Field label="Prepared / packed at"><input type="datetime-local" required value={form.preparedAt} onChange={e=>change('preparedAt',e.target.value)}/></Field>
      <Field label="Pickup before" hint="Leave time for transport and distribution."><input type="datetime-local" required value={form.pickupDeadline} onChange={e=>change('pickupDeadline',e.target.value)}/></Field>
      <Field label="Consume before"><input type="datetime-local" required value={form.deadline} onChange={e=>change('deadline',e.target.value)}/></Field>
      {form.holding!=='Shelf-stable'&&<Field label="Measured temperature (°C)"><input type="number" step="0.1" required value={form.temperature} onChange={e=>change('temperature',e.target.value)}/></Field>}
      <Field label="City"><input required value={form.city} onChange={e=>change('city',e.target.value)}/></Field>
    </div>
    <Field label="Pickup address"><textarea required value={form.address} onChange={e=>change('address',e.target.value)}/></Field>
    <Field label="Ingredients and known allergens"><textarea required value={form.allergens} onChange={e=>change('allergens',e.target.value)}/></Field>
    <Notice>Prototype policy: cooked food has a maximum two-hour window. The pickup cutoff must be earlier than consumption. Neither deadline certifies food safety.</Notice>
    <Check label="Unused food has not been served to customers." checked={form.unserved} onChange={v=>change('unserved',v)}/>
    <Check label="Food is in clean, covered, food-grade packaging." checked={form.cleanPackaging} onChange={v=>change('cleanPackaging',v)}/>
    <Check label="Safe handling and storage history is known and documented." checked={form.storageConfirmed} onChange={v=>change('storageConfirmed',v)}/>
    {!existing && <PhotoPicker label="Food photo" value={form.photo}
      onBusy={setProcessing} onChange={photo => change('photo', photo)}/>}
    <div className="modal-actions"><button type="button" className="secondary" onClick={close}>Cancel</button><button className="primary" disabled={processing}>{existing?'Save changes':'Publish donation'}</button></div>
  </form>;
}
