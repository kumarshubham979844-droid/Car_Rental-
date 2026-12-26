const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function isValidDateString(str) {
  if (typeof str !== 'string' || !DATE_REGEX.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function diffDays(pickupDate, returnDate) {
  const [py, pm, pd] = pickupDate.split('-').map(Number);
  const [ry, rm, rd] = returnDate.split('-').map(Number);
  const start = Date.UTC(py, pm - 1, pd);
  const end = Date.UTC(ry, rm - 1, rd);
  return Math.round((end - start) / (1000 * 60 * 60 * 24));
}

function calculateFare(pricePerDay, totalDays, gstRate = Number(process.env.GST_RATE || 18)) {
  const rate = roundCurrency(pricePerDay);
  const days = Math.max(1, Number(totalDays));
  const subtotal = roundCurrency(rate * days);
  const taxAmount = roundCurrency((subtotal * gstRate) / 100);
  const totalAmount = roundCurrency(subtotal + taxAmount);
  return {
    price_per_day: rate,
    total_days: days,
    gst_rate: gstRate,
    subtotal,
    tax_amount: taxAmount,
    total_amount: totalAmount
  };
}

function roundCurrency(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function validateBookingDates(pickupDate, returnDate, { allowPastPickup = false } = {}) {
  if (!isValidDateString(pickupDate) || !isValidDateString(returnDate)) {
    return { valid: false, error: 'Please provide valid dates in YYYY-MM-DD format.' };
  }
  const today = getTodayDateString();
  if (!allowPastPickup && pickupDate < today) {
    return { valid: false, error: 'Pickup date cannot be in the past.' };
  }
  const days = diffDays(pickupDate, returnDate);
  if (days < 1) {
    return { valid: false, error: 'Return date must be at least 1 day after pickup date.' };
  }
  if (days > 60) {
    return { valid: false, error: 'Maximum rental duration is 60 days per booking.' };
  }
  return { valid: true, totalDays: days };
}

module.exports = {
  isValidDateString,
  getTodayDateString,
  diffDays,
  calculateFare,
  roundCurrency,
  validateBookingDates
};
