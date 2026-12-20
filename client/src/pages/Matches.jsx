import React from 'react';
import { RemotePanel } from '../components/RemotePanel';
import { Empty } from '../components/ui';
import { dateTime } from '../api';

export function Matches({ role, request, busy, ...props }) {
  const ngo = role === 'ngo';
  return <RemotePanel {...props} path="/matches">{({ city, matches }) => <>
    <h2>{city}</h2>
    <p>{ngo ? 'Up to 50 open pickups, earliest deadline first.' :
      'Up to 50 verified NGOs in your city. Post food in Donations so they can request it.'}</p>
    {!matches.length ? <Empty text="No local matches yet."/> :
      <div className="donation-grid">{matches.map(item =>
        <article key={item._id} className="donation-card">
          <h3>{item.name}</h3>
          <p>{item.city}</p>
          {ngo && <>
            <p>{item.servings} servings &middot; {item.category}</p>
            <p>Allergens: {item.allergens || 'Ask donor'}</p>
            <p>Pick up by {dateTime(item.pickupDeadline)}</p>
            <button className="primary" disabled={busy} onClick={() => request(item)}>Request food</button>
          </>}
        </article>)}</div>}
  </>}</RemotePanel>;
}
