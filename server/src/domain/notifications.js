const messages = {
  request: 'New pickup request',
  accept: 'Pickup request accepted',
  decline: 'Pickup request declined',
  withdraw: 'Pickup request withdrawn',
  cancel: 'Donation cancelled',
  collect: 'Donation collected',
  reject: 'Donation rejected by NGO'
};

// Store alerts in the same write as the event. Declines retain their original recipient.
export function alertsFor(action, donation, now = new Date()) {
  const { donor, ngo, rewardPaise } = donation;
  const recipient = ['accept', 'decline', 'cancel'].includes(action) ? ngo : donor;
  if (!recipient) return [];
  if (action === 'distribute') {
    const title = rewardPaise > 0
      ? 'Simulated reward credited: INR ' + (rewardPaise / 100).toFixed(2)
      : 'Food distributed without a reward';
    return [{ recipient, title, at: now }];
  }
  const alerts = [{ recipient, title: messages[action], at: now }];
  if (action === 'accept') {
    const cutoff = donation.pickupDeadline ?? donation.deadline;
    if (!Number.isFinite(cutoff?.getTime())) return alerts;
    const at = new Date(Math.max(now.getTime(), cutoff.getTime() - 15 * 60000));
    for (const user of [donor, ngo]) {
      alerts.push({ recipient: user, title: 'Pickup due soon', at, pickupBy: cutoff });
    }
  }
  return alerts;
}

export function inboxPipeline(recipient, now = new Date()) {
  return [
    { $match: { 'alerts.recipient': recipient } },
    { $project: { name: 1, status: 1, alerts: 1 } },
    { $unwind: '$alerts' },
    { $match: {
      'alerts.recipient': recipient,
      'alerts.at': { $lte: now },
      $or: [
        { 'alerts.pickupBy': null },
        { status: 'Accepted', 'alerts.pickupBy': { $gt: now } }
      ]
    } },
    { $sort: { 'alerts.at': -1, 'alerts._id': -1 } },
    { $limit: 50 },
    { $project: {
      _id: '$alerts._id', donationId: '$_id', name: 1, title: '$alerts.title',
      at: '$alerts.at', pickupBy: '$alerts.pickupBy', readAt: '$alerts.readAt'
    } }
  ];
}
