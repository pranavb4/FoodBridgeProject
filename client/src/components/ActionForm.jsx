import { PhotoPicker } from './Photos';
import React, { useState } from 'react';
import { Field, Notice, Check } from './ui';
export function ActionForm({ modal, submit, close }) {
  const { action, donation }=modal;
  const [f,setF]=useState({ temperature:'', servings:donation?.servings||'', area:'', reason:'', packaging:false, appearance:false, storage:false, label:false, transport:false, finalCheck:false });
  const [processing, setProcessing] = useState(false);
  const change=(k,v)=>setF(x=>({...x,[k]:v}));
  return <form className="form" onSubmit={e=>{e.preventDefault();if(processing)return;submit({ ...f, requestAt: donation.requestAt });}}>
    {action==='collect'&&<><Notice>Physical inspection must be performed by trained personnel. Appearance alone cannot establish safety.</Notice>{[['packaging','Packaging is clean, covered and intact.'],['appearance','No visible contamination or spoilage.'],['storage','Safe storage history is documented.'],['label','Label, source and use-by details are complete.'],['transport','Appropriate clean temperature-controlled transport is ready.']].map(([k,label])=><Check key={k} label={label} checked={f[k]} onChange={v=>change(k,v)}/>)}</>}
    {(action==='collect'||action==='distribute')&&donation.holding!=='Shelf-stable'&&<Field label="Measured temperature (°C)"><input type="number" step=".1" required value={f.temperature} onChange={e=>change('temperature',e.target.value)}/></Field>}
    {action==='distribute'&&<><Field label="Actual servings distributed"><input type="number" min="1" max={donation.servings} required value={f.servings} onChange={e=>change('servings',e.target.value)}/></Field><Field label="Distribution area"><input required value={f.area} onChange={e=>change('area',e.target.value)}/></Field><Check label="Final holding, transport, labelling and deadline checks passed." checked={f.finalCheck} onChange={v=>change('finalCheck',v)}/><Notice>Eligible incentive is simulated and limited to 30 verified servings. No reward is paid if funding is unavailable.</Notice></>}
    {['reject','cancel'].includes(action)&&<Field label="Reason"><textarea required maxLength="200" value={f.reason} onChange={e=>change('reason',e.target.value)}/></Field>}
    {action === 'withdraw' && <p>Withdraw your request for <strong>{donation.name}</strong>? Other NGOs will be able to request it immediately.</p>}
    {['request','accept','decline'].includes(action)&&<p>{action==='request'?'Request this donation for your organisation?':action==='accept'?'Accept this NGO request and share your pickup address?':'Decline this request and make the listing available again?'}</p>}
    {action === 'collect' && <Field label="Pickup code" hint="Ask the donor for the six-digit code at handover. Five incorrect attempts lock this code.">
      <input className="pickup-entry" type="text" inputMode="numeric" autoComplete="off"
        required maxLength={6} pattern="[0-9]{6}" placeholder="000000" value={f.code ?? ''}
        onChange={e => change('code', e.target.value.replace(/[^0-9]/g, ''))}/>
    </Field>}
    {['collect','reject'].includes(action) && <PhotoPicker label="Inspection evidence" value={f.photo}
      onBusy={setProcessing} onChange={photo => change('photo', photo)}/>}
    <div className="modal-actions"><button type="button" className="secondary" onClick={close}>Back</button><button className="primary" disabled={processing}>{action==='collect'?'Verify code & collect':action==='distribute'?'Confirm distribution':action==='withdraw'?'Withdraw request':'Confirm '+action}</button></div>
  </form>;
}
