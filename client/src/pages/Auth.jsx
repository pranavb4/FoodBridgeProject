import React, { useState } from 'react';
import { Eye, EyeOff, Mail, LockKeyhole, ArrowRight } from 'lucide-react';
import { Brand, Field, Notice } from '../components/ui';
import { api } from '../api';
const initialAuth = { name: '', email: '', password: '', role: 'donor', city: '', registration: '' };
export function Auth({ onAuth }) {
  const [signup,setSignup] = useState(false), [form,setForm] = useState(initialAuth), [error,setError] = useState(''), [busy,setBusy] = useState(false);
  const [show,setShow] = useState(false);
  const change = (key,value) => setForm(f=>({...f,[key]:value}));
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('');
    try { onAuth(await api(signup ? '/auth/register' : '/auth/login', { method:'POST', body:form })); }
    catch(err) { setError(err.message); } finally { setBusy(false); }
  }
  return <main className="auth-page">
    <section className="auth-visual">
      <Brand/>
      <div className="auth-copy">
        <h1>Good food deserves<br/><em>a second chance.</em></h1>
        <p>Share surplus meals with local NGOs and see how many servings reach your community.</p>
      </div>
      <img src="/harvest.svg" alt="" className="harvest"/>
    </section>
    <section className="auth-form">
      <div className="mobile-brand"><Brand/></div>
      <h2>{signup?'Create your account':'Welcome back'}</h2>
      <p>{signup?'Choose how you want to help.':'Sign in to your FoodBridge account.'}</p>
      {error && <div role="alert"><Notice type="error">{error}</Notice></div>}
    <form onSubmit={submit} className="form">
      {signup && <><Field label="Account type"><select value={form.role} onChange={e=>change('role',e.target.value)}><option value="donor">Restaurant / household donor</option><option value="ngo">NGO / distribution partner</option><option value="sponsor">Sponsor</option></select></Field><Field label="Name or organisation"><input required value={form.name} onChange={e=>change('name',e.target.value)}/></Field><Field label="City"><input required value={form.city} onChange={e=>change('city',e.target.value)}/></Field>{form.role !== 'sponsor' && <Field label="Registration / identification details" hint="Admin must review donor and NGO registrations before participation. Do not submit sensitive identity documents in this prototype."><input required value={form.registration} onChange={e=>change('registration',e.target.value)}/></Field>}</>}
      <Field label="Email address"><div className="input-shell"><Mail size={18}/><input placeholder="you@example.com" type="email" autoComplete="email" required value={form.email} onChange={e=>change('email',e.target.value)}/></div></Field>
      <div className="field"><label htmlFor="password">Password</label>
        <div className="input-shell"><LockKeyhole size={18}/>
          <input id="password" placeholder={signup?'At least 8 characters':'Enter your password'} type={show?'text':'password'} autoComplete={signup?'new-password':'current-password'} required minLength={signup?8:1} value={form.password} onChange={e=>change('password',e.target.value)}/>
          <button type="button" className="icon-button" onClick={()=>setShow(!show)} aria-label={show?'Hide password':'Show password'}>{show?<EyeOff size={18}/>:<Eye size={18}/>}</button>
        </div>
      </div>
      <button className="primary full" disabled={busy}>{busy?'Please wait…':signup?'Create account':'Sign in'}<ArrowRight size={17}/></button>
    </form><div className="auth-switch">{signup?'Already have an account?':'New to FoodBridge?'} <button className="link" disabled={busy} onClick={()=>{setSignup(!signup);setError('');setShow(false);change('password','')}}>{signup?'Sign in':'Create an account'}</button></div></section></main>;
}
