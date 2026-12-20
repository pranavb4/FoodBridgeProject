import { PickupCode } from './PickupCode';
import { PhotoViewer } from './Photos';
import React from 'react';
import { Utensils, MapPin, Clock, Users } from 'lucide-react';
import { Status } from './ui';
import { money, dateTime } from '../api';
export function DonationCard({ d,user,action,edit,token }) {
  const donor = user.role==='donor', ngo = user.role==='ngo', mine=String(d.ngo?._id||d.ngo)===String(user.id);
  const buttons=[];
  if(user.verified){
    if(donor&&d.status==='Available'){buttons.push(['Edit',()=>edit(d)],['Cancel',()=>action('cancel',d)]);}
    if(donor&&d.status==='Requested'){buttons.push(['Accept request',()=>action('accept',d)],['Decline',()=>action('decline',d)]);}
    if(donor&&d.status==='Accepted')buttons.push(['Cancel',()=>action('cancel',d)]);
    if(ngo&&d.status==='Available')buttons.push(['Request food',()=>action('request',d)]);
    if (ngo && mine && d.status === 'Requested') {
      buttons.push(['Withdraw request', () => action('withdraw', d)]);
    }
    if(ngo&&mine&&d.status==='Accepted')buttons.push(['Inspect & collect',()=>action('collect',d)],['Reject',()=>action('reject',d)]);
    if(ngo&&mine&&d.status==='Collected')buttons.push(['Confirm distribution',()=>action('distribute',d)],['Reject',()=>action('reject',d)]);
  }
  return <article className="donation-card"><div className="card-top"><div className={'food-icon '+(d.category==='Non-vegetarian'?'warm':'')}><Utensils size={23}/></div><Status status={d.status}/></div><h3>{d.name}</h3><div className="muted">{d.donor?.name||'Food donation'} · {d.category}</div><div className="card-quantity"><strong>{d.servings}</strong> servings <span>{d.holding}</span></div><div className="detail-row"><MapPin size={16}/>{d.city}</div><div className="detail-row"><Clock size={16}/> Pickup before {dateTime(d.pickupDeadline ?? d.deadline)}</div><div className="detail-row"><Clock size={16}/> Consume before {dateTime(d.deadline)}</div>{d.address&&<div className="detail-row"><MapPin size={16}/>{d.address}</div>}{d.ngo?.name&&<div className="detail-row"><Users size={16}/>{d.ngo.name}</div>}{d.review?.state && <p className="notice">Reward review: {d.review.state}</p>}
    {donor && user.verified && d.status === 'Accepted' && <PickupCode donationId={d._id} token={token}/>}
    {d.pickupVerifiedAt && <p className="notice success">Pickup verified {dateTime(d.pickupVerifiedAt)}</p>}
    {d.hasFoodImage && <PhotoViewer id={d._id} kind="food" token={token} name={d.name}/>}
    {d.hasInspectionImage && <PhotoViewer id={d._id} kind="inspection" token={token} name={d.name}/>}
    <details><summary>Food & activity details</summary>{user.role==='admin' && d.review?.reason && <p>Decision: {d.review.reason}</p>}<p>Prepared/packed: {dateTime(d.preparedAt)}</p><p>Ingredients/allergens: {d.allergens}</p><p>Listing temperature: {d.temperature??'N/A'}{d.temperature!=null?' °C':''}</p>{d.reason&&<p>Reason: {d.reason}</p>}{d.status==='Distributed'&&<p>Distributed: {d.distribution?.servings} servings · Reward: {money(d.rewardPaise)}</p>}<ul>{d.history?.map((h,i)=><li key={i}>{h.status} · {dateTime(h.at)} {h.note&&'– '+h.note}</li>)}</ul></details>{buttons.length>0&&<div className="card-actions">{buttons.map(([label,fn],i)=><button className={i===0?'primary':'secondary'} key={label} onClick={fn}>{label}</button>)}</div>}</article>;
}
