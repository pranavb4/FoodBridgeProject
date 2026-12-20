export function cityPattern(city) {
  const words = city.trim().split(/\s+/).map(word =>
    word.replace(/[.*+?^{}$()|[\]\\]/g, '\\$&'));
  return new RegExp('^\\s*' + words.join('\\s+') + '\\s*$', 'i');
}

export function localPickups(city, now) {
  return [
    { $match: { city: cityPattern(city), status: 'Available', deadline: { $gt: now } } },
    { $project: {
      name: 1, category: 1, city: 1, servings: 1, allergens: 1,
      pickupDeadline: { $ifNull: ['$pickupDeadline', '$deadline'] }
    } },
    { $match: { pickupDeadline: { $gt: now } } },
    { $sort: { pickupDeadline: 1, _id: 1 } },
    { $limit: 50 }
  ];
}
