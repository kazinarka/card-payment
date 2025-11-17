const { luhnCheck, validateEmail, validateExpiry, validateCvv, pickRecipient } = require('../src/utils');

describe('utils validation', () => {
  test('luhnCheck valid', () => {
    expect(luhnCheck('4242 4242 4242 4242')).toBe(true);
    expect(luhnCheck('4000056655665556')).toBe(true);
  });
  test('luhnCheck invalid', () => {
    expect(luhnCheck('4242 4242 4242 4243')).toBe(false);
  });

  test('validateEmail', () => {
    expect(validateEmail('a@b.co')).toBe(true);
    expect(validateEmail('bad')).toBe(false);
  });

  test('validateExpiry', () => {
    // pick a future date relative to now
    const now = new Date();
    const mm = String(((now.getMonth() + 1) % 12) + 1).padStart(2, '0');
    const yy = String((now.getFullYear() + 1) % 100).padStart(2, '0');
    expect(validateExpiry(`${mm}/${yy}`)).toBe(true);
    expect(validateExpiry('13/20')).toBe(false);
    expect(validateExpiry('00/20')).toBe(false);
  });

  test('validateCvv', () => {
    expect(validateCvv('123')).toBe(true);
    expect(validateCvv('1234')).toBe(true);
    expect(validateCvv('12')).toBe(false);
  });

  test('pickRecipient', () => {
    const list = ['1111 2222 3333 4444', '5555 6666 7777 8888'];
    const chosen = pickRecipient(list);
    expect(list.includes(chosen)).toBe(true);
  });
});
