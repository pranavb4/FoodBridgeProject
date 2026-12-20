import React from 'react';
import { Leaf, Package, CheckCircle2, CircleAlert } from 'lucide-react';
export const roles = { donor: 'Food donor', ngo: 'NGO partner', sponsor: 'Sponsor', admin: 'Administrator' };
const statusClass = s => s.toLowerCase().replaceAll(' ', '-');
export function Brand() { return <div className="brand"><div className="brand-icon"><Leaf size={26}/></div><div>Food<span>Bridge</span><small>Food with purpose</small></div></div>; }
export function Field({ label, children, hint }) { return <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>; }
export function Check({ label, checked, onChange }) { return <label className="check"><input type="checkbox" checked={!!checked} onChange={e=>onChange(e.target.checked)}/><span>{label}</span></label>; }
export function Status({ status }) { return <span className={'status '+statusClass(status)}><i/>{status}</span>; }
export function Empty({ text = 'No records yet.' }) { return <div className="empty"><Package size={34}/><p>{text}</p></div>; }
export function Notice({ children, type = 'info' }) { return <div className={'notice '+type}>{type === 'success' ? <CheckCircle2 size={19}/> : <CircleAlert size={19}/>}<span>{children}</span></div>; }
