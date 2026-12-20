import React, { useState } from 'react';
import { dateTime, money } from '../api';
import { Empty, Field } from './ui';

function Batch({ item, label }) {
  if (!item) return <p>Earlier record unavailable.</p>;
  return <section className="donation-card">
    <p className="eyebrow">{label}</p>
    <h3>{item.name}</h3>
    <p>{item.distribution?.servings} servings · {item.city}</p>
    <p>Prepared {dateTime(item.preparedAt)}</p>
    <p>Distributed {dateTime(item.distribution?.checkedAt)} in {item.distribution?.area}</p>
    <p>Reward credited {money(item.rewardPaise)}</p>
  </section>;
}

function Review({ item, busy, decide }) {
  const [reason, setReason] = useState('');
  const [decision, setDecision] = useState('');
  return <article className="panel">
    <h2>{item.donor?.name ?? 'Unknown donor'}</h2>
    <p>Both records have the same food name and preparation minute. Check whether these were separate batches.</p>
    <div className="form-grid">
      <Batch item={item.review.match} label="Earlier distribution"/>
      <Batch item={item} label="Awaiting review"/>
    </div>
    <form className="form" onSubmit={event => {
      event.preventDefault();
      decide(item._id, { decision, reason: reason.trim() });
    }}>
      <Field label="Reward decision">
        <select value={decision} onChange={e => setDecision(e.target.value)} required>
          <option value="">Choose a decision</option>
          <option value="Approved">Approve separate batch and apply today's limits</option>
          <option value="Denied">Deny duplicate reward</option>
        </select>
      </Field>
      <Field label="Reason for decision (admin only)">
        <textarea required maxLength={200} value={reason} onChange={e => setReason(e.target.value)}/>
      </Field>
      <button className="primary" disabled={busy || !reason.trim() || !decision}>
        {decision === 'Denied' ? 'Confirm denial' : decision === 'Approved' ? 'Confirm approval' : 'Confirm decision'}
      </button>
    </form>
  </article>;
}

export function ReviewQueue({ items, busy, decide }) {
  if (!items?.length) return busy ? null : <Empty text="No rewards awaiting review."/>;
  return items.map(item => <Review key={item._id} item={item} busy={busy} decide={decide}/>);
}
