export class AppError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
export function requireValue(condition, message, status = 400) {
  if (!condition) throw new AppError(message, status);
}
export function cleanText(value, label, max = 200) {
  requireValue(typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max, `${label} is required (maximum ${max} characters).`);
  return value.trim();
}
export const ROLES = ['donor', 'ngo', 'sponsor', 'admin'];
export const PICKUP_PENDING = ['Available', 'Requested', 'Accepted'];
export const ACTIVE = [...PICKUP_PENDING, 'Collected'];
export const RATE_PAISE = 1000;
export const MAX_REWARDED_SERVINGS = 30;
export const rewardFor = servings => Math.min(servings, MAX_REWARDED_SERVINGS) * RATE_PAISE;
export function validDate(value, label) {
  const date = new Date(value);
  requireValue(value && Number.isFinite(date.getTime()), `Invalid ${label}.`);
  return date;
}
export function donationInput(body, now = new Date()) {
  const name = cleanText(body.name, 'Food name', 100);
  const category = body.category;
  const holding = body.holding;
  requireValue(['Vegetarian', 'Non-vegetarian', 'Packaged'].includes(category), 'Invalid food category.');
  requireValue(['Hot', 'Cold', 'Shelf-stable'].includes(holding), 'Invalid holding method.');
  requireValue(holding !== 'Shelf-stable' || category === 'Packaged', 'Only shelf-stable packaged food may use this holding method.');
  const servings = Number(body.servings);
  requireValue(Number.isInteger(servings) && servings > 0 && servings <= 1000, 'Quantity must be 1–1000 whole servings.');
  const preparedAt = validDate(body.preparedAt, 'preparation/packing time');
  const deadline = validDate(body.deadline, 'consumption deadline');
  const pickupDeadline = validDate(body.pickupDeadline, 'pickup deadline');
  requireValue(preparedAt <= now && deadline > now && deadline > preparedAt, 'Check preparation time and future consumption deadline.');
  requireValue(pickupDeadline > now && pickupDeadline < deadline, 'Pickup deadline must be in the future and strictly before consumption deadline.');
  if (category !== 'Packaged') requireValue(deadline - preparedAt <= 2 * 60 * 60 * 1000, 'Demo policy: cooked food deadline must be within two hours of preparation.');
  requireValue(body.unserved === true && body.cleanPackaging === true && body.storageConfirmed === true, 'Confirm unserved food, clean packaging and safe storage history.');
  const temperature = holding === 'Shelf-stable' ? null : checkTemperature(body.temperature, holding, category);
  return { name, category, holding, servings, preparedAt, pickupDeadline, deadline, temperature,
    city: cleanText(body.city, 'City', 80), address: cleanText(body.address, 'Pickup address', 300),
    allergens: cleanText(body.allergens, 'Ingredients/allergens (or none known)', 300),
    unserved: true, cleanPackaging: true, storageConfirmed: true };
}
export function checkTemperature(value, holding, category) {
  requireValue(value !== '' && value != null && Number.isFinite(Number(value)), 'Temperature measurement required.');
  const temperature = Number(value);
  const min = category === 'Non-vegetarian' ? 70 : 65;
  requireValue(temperature >= -40 && temperature <= 100, 'Invalid food temperature.');
  requireValue(holding === 'Hot' ? temperature >= min : temperature <= 5, 'Temperature is outside the demo holding policy.');
  return temperature;
}
export function inspectInput(body, donation, now = new Date()) {
  requireValue(donation.deadline > now, 'Consumption deadline passed.', 409);
  // Records created before this feature use the consumption deadline as their pickup cutoff.
  requireValue((donation.pickupDeadline ?? donation.deadline) > now, 'Pickup deadline passed.', 409);
  requireValue(body.packaging === true && body.appearance === true && body.storage === true && body.label === true && body.transport === true, 'All safety checks must pass. Reject the donation if any check fails.');
  return { packaging: true, appearance: true, storage: true, label: true, transport: true,
    temperature: donation.holding === 'Shelf-stable' ? null : checkTemperature(body.temperature, donation.holding, donation.category),
    checkedAt: now };
}
export function canTransition(current, target) {
  const transitions = { Available: ['Requested', 'Cancelled'], Requested: ['Accepted', 'Available', 'Cancelled'], Accepted: ['Collected', 'Rejected', 'Cancelled'], Collected: ['Distributed', 'Rejected'] };
  return transitions[current]?.includes(target) ?? false;
}
export function ensureTransition(current, target) {
  requireValue(canTransition(current, target), `Cannot move ${current} to ${target}.`, 409);
}
export function amountToPaise(value) {
  const amount = Number(value);
  requireValue(Number.isFinite(amount) && amount >= 100 && amount <= 100000 && Number.isInteger(Math.round(amount * 100)) && Math.abs(amount * 100 - Math.round(amount * 100)) < 0.00001, 'Enter a sponsorship amount between Rs 100 and Rs 100,000, with up to two decimal places.');
  return Math.round(amount * 100);
}
