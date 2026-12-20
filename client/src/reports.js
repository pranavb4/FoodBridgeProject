function cell(value) {
  let text = String(value ?? '');
  // Keep user text literal when opened by spreadsheet programs.
  if (/^[\s\u0000-\u001f]*[=+@-]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}

export function csv(rows) {
  return rows.map(row => row.map(cell).join(',')).join('\r\n');
}

export function activityRows(items) {
  return [
    ['Time UTC', 'Record ID', 'Subject', 'Action', 'Actor ID', 'Actor', 'Details'],
    ...items.map(row => [row.at, row._id, row.subject, row.action, row.actor, row.actorName, row.detail])
  ];
}

export function donationRows(items) {
  return [
    ['Created UTC', 'Donation ID', 'Food', 'City', 'Status', 'Offered', 'Distributed', 'Demo reward INR'],
    ...items.map(row => [row.createdAt, row._id, row.name, row.city, row.status, row.servings,
      row.status === 'Distributed' ? row.distribution?.servings ?? 0 : 0,
      ((row.rewardPaise ?? 0) / 100).toFixed(2)])
  ];
}
