import React, { useState } from 'react';
import { HandHeart, ShieldCheck, Wallet, ArrowRight } from 'lucide-react';
import { Brand, Field, Notice } from '../components/ui';
import { api } from '../api';
const initialAuth = { name: '', email: '', password: '', role: 'donor', city: '', registration: '' };
export function Auth({ onAuth }) {
  const [signup,setSignup] = useState(false), [form,setForm] = useState(initialAuth), [error,setError] = useState(''), [busy,setBusy] = useState(false);
  const change = (key,value) => setForm(f=>({...f,[key]:value}));
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('');
    try { onAuth(await api(signup ? '/auth/register' : '/auth/login', { method:'POST', body:form })); }
    catch(err) { setError(err.message); } finally { setBusy(false); }
  }
  return <main className="auth-page"><section className="auth-visual"><Brand/><div className="auth-copy"><div className="auth-mark"><HandHeart size={42}/></div><h1>Good food deserves<br/>a second chance.</h1><p>Connect surplus food with community organisations and reward verified donations through sponsored meals.</p><div className="auth-features"><span><ShieldCheck/> Food handling checks</span><span><HandHeart/> Community impact</span><span><Wallet/> Sponsored rewards</span></div></div><small>Share responsibly. Reduce waste. Support your community.</small></section><section className="auth-form"><div className="mobile-brand"><Brand/></div><h2>{signup?'Create your account':'Welcome back'}</h2><p>{signup?'Join the FoodBridge community.':'Sign in to manage your FoodBridge activity.'}</p>{error && <Notice type="error">{error}</Notice>}
    <form onSubmit={submit} className="form">
      {signup && <><Field label="Account type"><select value={form.role} onChange={e=>change('role',e.target.value)}><option value="donor">Restaurant / household donor</option><option value="ngo">NGO / distribution partner</option><option value="sponsor">Sponsor</option></select></Field><Field label="Name or organisation"><input required value={form.name} onChange={e=>change('name',e.target.value)}/></Field><Field label="City"><input required value={form.city} onChange={e=>change('city',e.target.value)}/></Field>{form.role !== 'sponsor' && <Field label="Registration / identification details" hint="Admin must review donor and NGO registrations before participation. Do not submit sensitive identity documents in this prototype."><input required value={form.registration} onChange={e=>change('registration',e.target.value)}/></Field>}</>}
      <Field label="Email address"><input type="email" autoComplete="email" required value={form.email} onChange={e=>change('email',e.target.value)}/></Field>
      <Field label="Password"><input type="password" autoComplete={signup?'new-password':'current-password'} required minLength={signup?8:1} value={form.password} onChange={e=>change('password',e.target.value)}/></Field>
      <button className="primary full" disabled={busy}>{busy?'Please wait…':signup?'Create account':'Sign in'}<ArrowRight size={17}/></button>
    </form><div className="auth-switch">{signup?'Already have an account?':'New to FoodBridge?'} <button className="link" onClick={()=>{setSignup(!signup);setError('')}}>{signup?'Sign in':'Create an account'}</button></div></section></main>;
}
