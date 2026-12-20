export async function dashboardData(call, role) {
  const paths = ['/donations', '/stats'];
  if (role === 'admin' || role === 'sponsor') paths.push('/sponsorships');
  if (role === 'donor') paths.push('/rewards');
  if (role === 'admin') paths.push('/admin/users', '/admin/reviews');

  const results = await Promise.allSettled(paths.map(path => call(path)));
  const failed = [];
  const data = { donations: [], stats: {}, rewards: [], sponsorships: [], users: [] };
  results.forEach((result, i) => {
    if (result.status === 'rejected') {
      if (result.reason.status === 401) throw result.reason;
      failed.push(paths[i].split('/').pop());
    } else if (paths[i] === '/stats') data.stats = result.value;
    else Object.assign(data, result.value);
  });
  return { data: { ...data, failed }, failed };
}
