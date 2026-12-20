import React from 'react';
import { BadgeCheck } from 'lucide-react';
import './impact.css';

const dayLabel = new Intl.DateTimeFormat('en-IN', {
  weekday: 'short', timeZone: 'Asia/Kolkata'
});

export function Impact({ stats, role }) {
  if (!stats.week) return null;
  const total = stats.week.reduce((sum, day) => sum + day.servings, 0);
  const max = Math.max(1, ...stats.week.map(day => day.servings));
  const platform = ['admin', 'sponsor'].includes(role);

  return <section className="panel impact" aria-label="Distribution impact">
    <div className="impact-summary">
      <p className="eyebrow">{platform ? 'Platform impact' : 'Your impact'} &middot; 7 days</p>
      <h2>{total.toLocaleString('en-IN')} {total === 1 ? 'serving' : 'servings'} distributed</h2>
      <p>{total ? 'Based on portions confirmed by NGOs.' : 'No distributions recorded in the last seven days.'}</p>
      <div className="impact-pickups"><BadgeCheck size={20} aria-hidden="true"/>
        {stats.pickups} OTP-verified {stats.pickups === 1 ? 'pickup' : 'pickups'} overall
      </div>
      <img src="/harvest.svg" alt=""/>
    </div>
    <div className="impact-chart">
    <h3>Daily servings <span>Last 7 days (IST)</span></h3>
    <ol aria-label="Servings distributed by day">
      {stats.week.map(({ date, servings }, index) => <li key={date}>
        <time dateTime={date} title={date}>{index === 6 ? 'Today' : dayLabel.format(new Date(date))}</time>
        <span aria-hidden="true"><i style={{ height: (100 * servings / max) + '%' }}/></span>
        <b>{servings.toLocaleString('en-IN')}</b>
      </li>)}
    </ol></div>
  </section>;
}
