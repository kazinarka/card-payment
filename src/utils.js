function luhnCheck(number) {
  const s = String(number).replace(/\D/g, '');
  if (!s) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = s.length - 1; i >= 0; i--) {
    let digit = parseInt(s[i], 10);
    if (Number.isNaN(digit)) return false;
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

function validateEmail(email) {
  if (typeof email !== 'string') return false;
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(email.trim());
}

function validateExpiry(expiry) {
  if (typeof expiry !== 'string') return false;
  const m = expiry.trim().match(/^(0[1-9]|1[0-2])\/(\d{2})$/);
  if (!m) return false;
  const month = parseInt(m[1], 10);
  const year = 2000 + parseInt(m[2], 10);
  const now = new Date();
  // Set to last day of expiry month
  const lastOfMonth = new Date(year, month, 0, 23, 59, 59, 999);
  return lastOfMonth >= now;
}

function validateCvv(cvv) {
  const s = String(cvv).trim();
  return /^\d{3,4}$/.test(s);
}

function pickRecipient(cards) {
  if (!Array.isArray(cards) || cards.length === 0) return null;
  const idx = Math.floor(Math.random() * cards.length);
  return cards[idx];
}

module.exports = {
  luhnCheck,
  validateEmail,
  validateExpiry,
  validateCvv,
  pickRecipient,
};
