const pending = new Set(['Available', 'Requested', 'Accepted']);
const normalize = value => (value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

export function cityOptions(donations, homeCity) {
  const cities = new Map();
  for (const city of [homeCity, ...donations.map(item => item.city)]) {
    const key = normalize(city);
    if (key && !cities.has(key)) cities.set(key, city.trim().replace(/\s+/g, ' '));
  }
  return [...cities.values()].sort((a, b) => a.localeCompare(b));
}

export function pickupTime(item) {
  return Date.parse(item.pickupDeadline ?? item.deadline);
}

export function discover(donations, { query = '', status = 'All statuses', city = '', order = 'newest' }, now = Date.now()) {
  const search = normalize(query);
  const location = normalize(city);
  const matches = donations.filter(item => {
    if (status !== 'All statuses' && item.status !== status) return false;
    if (location && normalize(item.city) !== location) return false;
    return [item.name, item.city, item.donor?.name, item.category]
      .some(value => normalize(value).includes(search));
  });
  if (order === 'pickup') {
    const rank = item => {
      const cutoff = pickupTime(item);
      return pending.has(item.status) && cutoff > now ? cutoff : Infinity;
    };
    // Keep the API's newest-first order for ties and completed pickups.
    matches.sort((a, b) => rank(a) === rank(b) ? 0 : rank(a) - rank(b));
  }
  return matches;
}
