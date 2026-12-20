import React from 'react';
import { Search } from 'lucide-react';
import { cityOptions } from '../discovery';

const statuses = ['All statuses', 'Available', 'Requested', 'Accepted', 'Collected',
  'Distributed', 'Expired', 'Rejected', 'Cancelled'];

export function DonationFilters({ donations, user, filters, onChange, onReset, count }) {
  const ngo = user.role === 'ngo';
  const cities = cityOptions(donations, user.city);
  if (filters.city && !cities.includes(filters.city)) cities.push(filters.city);
  const bind = key => ({
    value: filters[key],
    onChange: event => onChange({ ...filters, [key]: event.target.value })
  });

  return (
    <>
      <div className="filters discovery">
        <label className="search">
          <Search size={19}/>
          <input type="search" aria-label="Search donations" placeholder="Food, organisation or city" {...bind('query')}/>
        </label>
        {ngo && <select aria-label="Pickup city" {...bind('city')}>
          <option value="">All cities</option>
          {cities.map(city => <option key={city} value={city}>{city}{city === user.city.trim() ? ' (your city)' : ''}</option>)}
        </select>}
        <select aria-label="Filter status" {...bind('status')}>
          {statuses.map(status => <option key={status}>{status}</option>)}
        </select>
        {ngo && <select aria-label="Sort donations" {...bind('order')}>
          <option value="pickup">Earliest pickup first</option>
          <option value="newest">Newest first</option>
        </select>}
      </div>
      <div className="discovery-summary">
        <p className="result-count" aria-live="polite">{count} {count === 1 ? 'donation' : 'donations'}</p>
        <button className="link" onClick={onReset}>Reset filters</button>
      </div>
    </>
  );
}
