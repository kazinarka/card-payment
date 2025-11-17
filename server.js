require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const { paymeRouter, buildCheckoutUrl, isPaymeEnabled } = require('./src/payme');
const { getEurToUzsRate } = require('./src/rates');

const { validateEmail, pickRecipient } = require('./src/utils');

const app = express();
const PORT = process.env.PORT || 3000;
// Stripe removed: Payme-only integration

// Security & performance middlewares
app.use(helmet());
app.use(compression());
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/api/payme', paymeRouter());

function parseRecipients() {
  const recipientsEnv = process.env.RECIPIENT_CARDS || '';
  const recipients = recipientsEnv
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  const banksEnv = (process.env.RECIPIENT_BANKS || '')
    .split(',')
    .map(s => s.trim())
    .filter(s => s.length > 0);
  const list = recipients.map((card, idx) => ({
    index: idx,
    card,
    bank: banksEnv[idx] || `Банк ${idx + 1}`,
    masked: maskCard(card),
  }));
  return list;
}

function parseConnectedAccounts() {
  const ids = (process.env.CONNECTED_ACCOUNT_IDS || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  return ids;
}

// Health check
app.get('/api/health', (req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

// Public config: amount and recipients for UI
app.get('/api/config', async (req, res) => {
  const recipients = parseRecipients();
  if (!recipients.length) {
    return res.status(500).json({ ok: false, error: 'Не настроены карты получателей. Укажите RECIPIENT_CARDS в переменных окружения.' });
  }
  // Always input in EUR; convert server-side
  let rate = null;
  try { rate = await getEurToUzsRate(); } catch { rate = null; }
  res.json({
    ok: true,
    currency: 'EUR',
    recipients: recipients.map(r => ({ index: r.index, bank: r.bank })),
    paymeEnabled: isPaymeEnabled(),
    eurToUzsRate: rate,
  });
});

// Payme checkout URL creation (EUR input converted to UZS tiyins)
app.post('/api/create-intent', async (req, res) => {
  try {
    const { email, amount, recipientIndex } = req.body || {};
    const errors = {};
    if (!validateEmail(email)) errors.email = 'Некорректный email';
    const amtEur = Number(amount);
    if (!Number.isFinite(amtEur) || amtEur <= 0) errors.amount = 'Укажите сумму больше нуля';

    const recipients = parseRecipients();
    if (!recipients.length) {
      return res.status(500).json({ ok: false, error: 'Не настроены банки-получатели. Укажите RECIPIENT_CARDS/RECIPIENT_BANKS.' });
    }
    const idx = Number(recipientIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx >= recipients.length) {
      errors.recipient = 'Выберите банк из списка';
    }

    if (Object.keys(errors).length) return res.status(400).json({ ok: false, errors });

    if (!isPaymeEnabled()) {
      return res.status(500).json({ ok: false, error: 'Payme не настроен. Укажите PAYME_MERCHANT_ID / PAYME_MERCHANT_KEY.' });
    }

    // Convert EUR -> UZS using provider (fallback to env/default)
    const rate = await getEurToUzsRate();
    const amountUzs = amtEur * rate;
    const tiyins = Math.round(amountUzs * 100);
    const orderId = 'ord_' + Math.random().toString(36).slice(2, 10);
    const callbackUrl = process.env.PAYME_CALLBACK_URL || undefined;
    const url = buildCheckoutUrl({ amount: tiyins, account: { order_id: orderId }, lang: 'ru', callback: callbackUrl });
    return res.json({ ok: true, paymeUrl: url, orderId, eurAmount: amtEur, uzsAmount: Math.round(amountUzs * 100) / 100, rate, tiyins });
  } catch (err) {
    console.error('Ошибка подготовки Payme URL:', err);
    return res.status(500).json({ ok: false, error: 'Не удалось подготовить платёж. Попробуйте позже.' });
  }
});

// Payment endpoint (production-style simulation)
// Legacy Stripe/card simulation endpoint removed

// No local card handling needed with Payme
function maskCard(num) {
  const s = String(num || '').replace(/\s+/g, '');
  if (s.length < 4) return '****';
  return '**** **** **** ' + s.slice(-4);
}

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
