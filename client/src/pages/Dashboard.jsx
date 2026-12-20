import React, { useEffect, useState } from 'react';
import { dashboardData } from '../dashboardData';
import { Profile } from "./Profile";
import { Matches } from './Matches';
import { Reports } from './Reports';
import { ClipboardList, MapPin, UserRound, LayoutDashboard, Utensils, HandHeart, Wallet, ShieldCheck, LogOut, Plus, ArrowRight, CheckCircle2, Menu, X, Banknote, RefreshCw } from 'lucide-react';
import { Brand, Status, Empty, Notice, roles } from '../components/ui';
import { DonationForm } from '../components/DonationForm';
import { ActionForm } from '../components/ActionForm';
import { DonationCard } from '../components/DonationCard';
import { SponsorForm } from '../components/SponsorForm';
import { api, money, dateTime } from '../api';
import { discover } from '../discovery';
import { ReviewQueue } from '../components/ReviewQueue';
import { NotificationBell } from '../components/NotificationBell';
import { Impact } from '../components/Impact';
import { DonationFilters } from '../components/DonationFilters';

export function Dashboard({session,onLogout,onSession}) {
  const {token,user}=session;
  const [page,setPage]=useState('Overview'), [data,setData]=useState({donations:[],stats:{},sponsorships:[],rewards:[],users:[]}), [error,setError]=useState(''),[success,setSuccess]=useState(''),[busy,setBusy]=useState(false),[modal,setModal]=useState(null),[modalError,setModalError]=useState(''),[mobile,setMobile]=useState(false);
  const call=(path,options={})=>api(path,{...options,token});
  async function load(){
    setBusy(true);setError('');
    try{
      const { data: next, failed } = await dashboardData(call, user.role);
      setData(next);
      if (failed.length) setError('Could not load ' + failed.join(', ') + '. Refresh to retry.');
    }catch(e){if(e.status===401)onLogout();else setError(e.message)}finally{setBusy(false)}
  }
  useEffect(()=>{load()},[]);
  useEffect(() => {
    if (!mobile) return;
    const closeMenu = event => { if (event.key === 'Escape') setMobile(false); };
    document.addEventListener('keydown', closeMenu);
    return () => document.removeEventListener('keydown', closeMenu);
  }, [mobile]);
  const nav=[['Overview',LayoutDashboard],['Donations',Utensils],...(['donor','admin'].includes(user.role)?[['Rewards',Wallet]]:[]),...(['sponsor','admin'].includes(user.role)?[['Sponsorships',HandHeart]]:[]),...(user.role==='admin'?[['Verification',ShieldCheck],['Review rewards',Banknote],['Reports',ClipboardList]]:[])];
  function open(m){setModal(m);setModalError('');setSuccess('')}
  function close(){if(!busy){setModal(null);setModalError('')}}
  async function commit(path,options,message){setBusy(true);setModalError('');try{await call(path,options);setModal(null);setSuccess(message);await load()}catch(e){if(e.status===401)onLogout();else if(modal)setModalError(e.message);else setError(e.message)}finally{setBusy(false)}}
  if (['donor','ngo'].includes(user.role)) nav.push(['Local matches', MapPin]);
  nav.push(['Profile', UserRound]);
  const title={Reports:'Activity and reports','Local matches':user.role==='ngo'?'Local pickups':'Local NGOs',Profile:'Account settings',Overview:'Welcome back, '+user.name.split(' ')[0],Donations:user.role==='ngo'?'Available food & requests':'Food donations',Rewards:'Reward history',Sponsorships:'Sponsorship campaigns','Review rewards':'Review rewards',Verification:'Account verification'}[page];
  const stats=data.stats;
  const cards=[['Donations',stats.count??0,Utensils],['Distributed',stats.completed??0,CheckCircle2],['Servings shared',stats.servings??0,HandHeart],user.role==='sponsor'?['Your available funds',money(stats.remaining),Wallet]:[user.role==='donor'?'Rewards earned':'Donor rewards',money(stats.rewards),Banknote]];
  const defaults = { query: '', city: '', status: 'All statuses', order: user.role === 'ngo' ? 'pickup' : 'newest' };
  const [filters, setFilters] = useState(defaults);
  const [selectedId, setSelectedId] = useState(null);
  function visitDonation(id) {
    setPage('Donations');
    setSelectedId(id);
    setFilters(defaults);
    setSuccess('');
    load();
  }
  const filtered = selectedId
    ? data.donations.filter(item => item._id === selectedId)
    : discover(data.donations, filters);
  const unavailable = key => data.failed?.includes(key);
  const renderDonations=(list)=>unavailable('donations') ? null : list.length?<div className="donation-grid">{list.map(d=><DonationCard token={token} key={d._id} d={d} user={user} action={(action,donation)=>open({type:'action',action,donation})} edit={donation=>open({type:'donation',donation})}/>)}</div>:<Empty text="No donations match your view."/>;
  return <div className="app">{mobile && <button className="menu-shade" aria-label="Dismiss menu" onClick={() => setMobile(false)}/>}
  <aside className={'sidebar '+(mobile?'show':'')}><div className="sidebar-head"><Brand/>
    <button className="icon-button mobile-menu" aria-label="Close menu" onClick={() => setMobile(false)}><X size={20}/></button>
  </div><div className="workspace-label">WORKSPACE</div><nav>{nav.map(([label,Icon])=><button className={page===label?'active':''} key={label} aria-current={page===label?'page':undefined} onClick={()=>{setSelectedId(null);setPage(label);setMobile(false);setSuccess('')}}><Icon size={19}/>{label}</button>)}</nav><div className="sidebar-bottom"><div className="identity"><div className="avatar">{user.name.slice(0,1).toUpperCase()}</div><div><b>{user.name}</b><small>{roles[user.role]}</small></div></div><button className="logout" onClick={onLogout}><LogOut size={18}/> Sign out</button></div></aside>
  <div className="main"><header><button className="mobile-menu icon-button" onClick={()=>setMobile(!mobile)} aria-expanded={mobile} aria-label="Toggle menu"><Menu/></button><span className="breadcrumb"><span>Workspace / </span>{page}</span><div className="header-actions">
    {['donor', 'ngo'].includes(user.role) && <NotificationBell token={token} onLogout={onLogout}
      refreshKey={data.donations} onVisit={visitDonation}/>}
    <button className="icon-button" aria-label="Refresh" onClick={load} disabled={busy}><RefreshCw size={18}/></button><span className="role-chip">{roles[user.role]}</span></div></header>
  <main className="content"><div className="page-heading"><div><p className="eyebrow">{page==='Overview'?new Date().toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long'}):'FoodBridge'}</p><h1>{title}</h1><p>{page==='Overview'?(user.role==='sponsor'?'Platform totals and your available demo funds.':user.role==='admin'?'Platform totals across all accounts. Rewards are simulated.':'Your impact since joining FoodBridge. Rewards are simulated.'):page==='Donations'?'Track food from availability to distribution.':page==='Sponsorships'?'Manage simulated funding and track the impact of verified donations.':page==='Review rewards'?'Review possible duplicate batches before releasing simulated credits.':page==='Verification'?'Review donor and NGO registration details.':page==='Reports'?'Download up to 500 recent records per report.':page==='Local matches'?'Matches use your profile city. Update it in Profile.':page==='Profile'?'Manage your details and password.':'Incentives recorded after verified distribution.'}</p></div>{user.role==='donor'&&user.verified&&['Overview','Donations'].includes(page)&&<button className="primary" onClick={()=>open({type:'donation'})}><Plus size={19}/> New donation</button>}{user.role==='sponsor'&&['Overview','Sponsorships'].includes(page)&&<button className="primary" onClick={()=>open({type:'sponsor'})}><Plus size={19}/> Sponsor meals</button>}</div>
  {!user.verified&&<Notice>Account awaiting verification. Ask an administrator to review your registration, then sign out and back in.</Notice>}{error&&<Notice type="error">{error} <button className="link" disabled={busy} onClick={load}>Retry</button></Notice>}{success&&<Notice type="success">{success}</Notice>}{busy&&!modal&&<div className="loading">Loading…</div>}
  {page==='Overview'&&<>{stats.count != null && <div className="stat-grid">{cards.map(([label,value,Icon])=><div className="stat" key={label}><div className="stat-icon"><Icon size={21}/></div><span>{label}</span><strong>{value}</strong></div>)}</div>}<Impact stats={stats} role={user.role}/><div className="section-heading"><h2>Recent donations</h2><button className="link" onClick={()=>setPage('Donations')}>View all <ArrowRight size={15}/></button></div>{renderDonations(data.donations.slice(0,3))}</>}
  {page==='Reports' && user.role==='admin' && <Reports token={token} revision={data}/>}
  {page==='Local matches' && user.verified && <Matches token={token} role={user.role}
    revision={data} busy={busy} request={donation => open({type:'action', action:'request', donation})}/>}
  {page==='Profile' && <Profile user={user} call={call} onLogout={onLogout}
    save={result => { onSession({ token, ...result }); setSuccess(''); }}/>}
  {page==='Donations'&&selectedId&&<>
    <div className="section-heading"><button className="link" onClick={() => setSelectedId(null)}>View all donations</button></div>
    {!busy && !error && (filtered.length ? renderDonations(filtered) :
      <Empty text="This donation is no longer available in your listings."/>)}
  </>}
  {page==='Donations'&&!selectedId&&<><DonationFilters donations={data.donations} user={user}
    filters={filters} onChange={setFilters} onReset={() => setFilters(defaults)}
    count={filtered.length}/>{renderDonations(filtered)}</>}
  {page==='Sponsorships'&&!unavailable('sponsorships')&&<><Notice>Demo funding only. No real money or payment processing is involved.</Notice>{data.sponsorships?.length?<div className="donation-grid">{data.sponsorships.map(s=><article className="donation-card" key={s._id}><div className="food-icon"><HandHeart/></div><h3>{s.title}</h3><p>{s.sponsor?.name}</p><div className="sponsor-amount">{money(s.remainingPaise)} <small>remaining</small></div><div className="progress"><div style={{width:((s.amountPaise-s.remainingPaise)/s.amountPaise*100)+'%'}}/></div><p className="muted">{money(s.amountPaise-s.remainingPaise)} used of {money(s.amountPaise)}</p></article>)}</div>:<Empty text="No sponsorships yet."/>}</>}
  {page==='Rewards'&&<>{stats.allowance && <section className="panel">
    <h2>Daily reward allowance</h2>
    <p>{money(stats.allowance.credited)} credited today out of {money(stats.allowance.limit)}.</p>
    <progress style={{width:'100%', accentColor:'var(--green)'}} aria-label="Daily reward allowance used"
      max={stats.allowance.limit} value={Math.min(stats.allowance.limit, stats.allowance.credited)}/>
    <p>{money(Math.max(0,stats.allowance.limit-stats.allowance.credited))} remaining until midnight IST.</p>
  </section>}<Notice>All amounts are simulated. They are not withdrawable or payable.</Notice></>}
  {['Rewards','Sponsorships'].includes(page)&&!unavailable(user.role==='donor'?'rewards':'sponsorships')&&<section className="panel"><h2>Verified reward transactions</h2>{data.rewards?.length?<div className="table-wrap"><table><thead><tr><th>Donation</th><th>Servings distributed</th><th>Recorded reward</th><th>Date</th></tr></thead><tbody>{data.rewards.map(r=><tr key={r._id}><td>{r.donation?.name||'Donation'}</td><td>{r.donation?.distribution?.servings??'—'}</td><td>{money(r.amountPaise)}</td><td>{dateTime(r.createdAt)}</td></tr>)}</tbody></table></div>:<Empty text="No recorded rewards yet."/>}</section>}
  {page==='Review rewards' && data.reviews && <ReviewQueue items={data.reviews} busy={busy}
    decide={(id,body) => commit('/admin/reviews/'+id, {method:'PATCH',body}, 'Reward decision recorded.')}/>}
  {page==='Verification'&&!unavailable('users')&&<section className="panel"><div className="table-wrap"><table><thead><tr><th>Organisation</th><th>Role</th><th>Registration details</th><th>Status</th><th>Action</th></tr></thead><tbody>{data.users.map(u=><tr key={u._id}><td><b>{u.name}</b><br/><small>{u.email} · {u.city}</small></td><td>{roles[u.role]}</td><td>{u.registration||'—'}</td><td><Status status={u.verified?'Verified':'Pending'}/></td><td>{u.role!=='sponsor'&&<button className="secondary" disabled={busy} onClick={()=>open({type:'verify',person:u})}>{u.verified?'Revoke':'Verify'}</button>}</td></tr>)}</tbody></table></div></section>}
  </main></div>
  {modal&&<div className="modal-backdrop" onClick={close}><div className="modal" role="dialog" aria-modal="true" aria-label="FoodBridge action" onClick={e=>e.stopPropagation()}><div className="modal-title"><h2>{modal.type==='donation'?(modal.donation?'Edit donation':'New food donation'):modal.type==='sponsor'?'Create sponsorship':modal.type==='verify'?'Review verification':modal.action==='collect'?'Food safety inspection':modal.action==='distribute'?'Confirm distribution':modal.action==='withdraw'?'Withdraw request':modal.action[0].toUpperCase()+modal.action.slice(1)+' donation'}</h2><button className="icon-button" onClick={close} aria-label="Close"><X size={22}/></button></div>{modalError&&<Notice type="error">{modalError}</Notice>}<fieldset disabled={busy} className="modal-fields">{modal.type==='donation'&&<DonationForm existing={modal.donation} city={user.city} close={close} submit={body=>commit('/donations'+(modal.donation?'/'+modal.donation._id:''),{method:modal.donation?'PATCH':'POST',body},'Donation saved.')}/>}
  {modal.type==='action'&&<ActionForm modal={modal} close={close} submit={body=>commit('/donations/'+modal.donation._id+'/action',{method:'POST',body:{...body,action:modal.action}},'Donation updated.')}/>}
  {modal.type==='sponsor'&&<SponsorForm close={close} submit={body=>commit('/sponsorships',{method:'POST',body},'Simulated sponsorship created.')}/>}
  {modal.type==='verify'&&<div><p>{modal.person.verified?'Revoke approval for':'Confirm you reviewed the registration details for'} {modal.person.name}?</p><p>This approval is a platform record, not a government certification.</p><div className="modal-actions"><button className="secondary" onClick={close}>Cancel</button><button className="primary" onClick={()=>commit('/admin/users/'+modal.person._id+'/verify',{method:'PATCH',body:{name:modal.person.name,verified:!modal.person.verified}},'Verification updated.')}>Confirm</button></div></div>}</fieldset></div></div>}
  </div>;
}
