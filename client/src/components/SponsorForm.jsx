import React, { useState } from 'react';
import { Field, Notice } from './ui';
export function SponsorForm({submit,close}) {
  const [f,setF]=useState({title:'',amount:''});
  return <form className="form" onSubmit={e=>{e.preventDefault();submit(f)}}><Notice>This is a simulated sponsorship. No real payment is taken.</Notice><Field label="Campaign name"><input required maxLength="100" value={f.title} onChange={e=>setF({...f,title:e.target.value})}/></Field><Field label="Demo budget (INR)"><input type="number" min="100" max="100000" step="0.01" required value={f.amount} onChange={e=>setF({...f,amount:e.target.value})}/></Field><div className="modal-actions"><button type="button" className="secondary" onClick={close}>Cancel</button><button className="primary">Create sponsorship</button></div></form>;
}
