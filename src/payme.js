const express = require('express');

// In-memory storage for demo purposes only
const store = {
  transactions: new Map(), // txId -> { id, create_time, perform_time, cancel_time, state, amount, account }
};

function getCheckoutBase() {
  return process.env.PAYME_CHECKOUT_BASE || 'https://checkout.paycom.uz';
}

function isPaymeEnabled() {
  return Boolean(process.env.PAYME_MERCHANT_ID);
}

function buildCheckoutUrl({ amount, account, lang = 'ru', callback }) {
  if (!isPaymeEnabled()) throw new Error('Payme not configured');
  const merchant = process.env.PAYME_MERCHANT_ID;
  const payload = {
    merchant,
    amount, // integer, sum in tiyins (UZS * 100)
    account, // object, e.g., { order_id: '123' }
    lang,
  };
  if (callback) payload.callback = callback;
  const token = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64');
  return `${getCheckoutBase()}/${token}`;
}

function decodeBasicAuth(authHeader) {
  if (!authHeader || !authHeader.startsWith('Basic ')) return null;
  try {
    const creds = Buffer.from(authHeader.slice(6), 'base64').toString('utf8');
    const idx = creds.indexOf(':');
    if (idx === -1) return null;
    return { login: creds.slice(0, idx), password: creds.slice(idx + 1) };
  } catch {
    return null;
  }
}

function rpcError(code, messageObj, data) {
  return {
    error: {
      code,
      message: messageObj,
      data,
    },
  };
}

// See Payme Merchant API: JSON-RPC methods
function paymeRouter() {
  const router = express.Router();

  router.post('/merchant', express.json(), (req, res) => {
    const rpc = req.body || {};
    const id = rpc.id ?? null;
    const unauthorized = () => res.status(200).json({
      ...rpcError(-32504, { ru: 'Недостаточно привилегий для выполнения метода' }, 'AUTH'),
      id,
    });

    // Basic auth check from env
    const header = req.get('authorization') || req.get('Authorization');
    const auth = decodeBasicAuth(header);
    const expectedLogin = process.env.PAYME_MERCHANT_LOGIN || process.env.PAYME_MERCHANT_ID || '';
    const expectedPassword = process.env.PAYME_MERCHANT_KEY || '';
    if (!auth || auth.login !== expectedLogin || auth.password !== expectedPassword) {
      return unauthorized();
    }

    const method = rpc.method;
    const params = rpc.params || {};

    const finish = (result) => res.status(200).json({ result, id });
    const fail = (code, data, msg = { ru: 'Ошибка обработки запроса' }) => res.status(200).json({ ...rpcError(code, msg, data), id });

    try {
      switch (method) {
        case 'CheckPerformTransaction': {
          // Validate that account/order exists and amount is acceptable
          // For demo accept any positive amount
          if (!params.amount || params.amount <= 0) return fail(-31001, 'amount', { ru: 'Неверная сумма' });
          if (!params.account || !params.account.order_id) return fail(-31050, 'order_id', { ru: 'Счет не найден' });
          return finish({ allow: true });
        }
        case 'CreateTransaction': {
          const txId = params.id;
          if (!txId) return fail(-31008, 'id', { ru: 'Неверный идентификатор транзакции' });
          const now = Date.now();
          const existing = store.transactions.get(txId);
          if (existing) {
            // If already created, return current state
            return finish({
              create_time: existing.create_time,
              transaction: txId,
              state: existing.state,
            });
          }
          const record = {
            id: txId,
            create_time: now,
            perform_time: 0,
            cancel_time: 0,
            state: 1, // 1 — created, 2 — performed, -1 — cancelled
            amount: params.amount,
            account: params.account,
          };
          store.transactions.set(txId, record);
          return finish({ create_time: now, transaction: txId, state: 1 });
        }
        case 'PerformTransaction': {
          const txId = params.id;
          const rec = store.transactions.get(txId);
          if (!rec) return fail(-31003, 'transaction', { ru: 'Транзакция не найдена' });
          if (rec.state === -1) return fail(-31008, 'state', { ru: 'Транзакция отменена' });
          if (rec.state === 1) {
            rec.state = 2;
            rec.perform_time = Date.now();
          }
          return finish({ perform_time: rec.perform_time, transaction: txId, state: rec.state });
        }
        case 'CancelTransaction': {
          const txId = params.id;
          const rec = store.transactions.get(txId);
          if (!rec) return fail(-31003, 'transaction', { ru: 'Транзакция не найдена' });
          if (rec.state === 2) {
            // In real world, apply cancellation rules. Here we allow cancel.
          }
          rec.state = -1;
          rec.cancel_time = Date.now();
          return finish({ cancel_time: rec.cancel_time, transaction: txId, state: rec.state });
        }
        case 'CheckTransaction': {
          const txId = params.id;
          const rec = store.transactions.get(txId);
          if (!rec) return fail(-31003, 'transaction', { ru: 'Транзакция не найдена' });
          return finish({
            create_time: rec.create_time,
            perform_time: rec.perform_time,
            cancel_time: rec.cancel_time,
            transaction: rec.id,
            state: rec.state,
          });
        }
        case 'GetStatement': {
          // Return empty statement for demo
          return finish({ transactions: [] });
        }
        default:
          return fail(-32601, 'method', { ru: 'Метод не найден' });
      }
    } catch (e) {
      return fail(-32400, 'internal', { ru: 'Внутренняя ошибка' });
    }
  });

  return router;
}

module.exports = {
  paymeRouter,
  buildCheckoutUrl,
  isPaymeEnabled,
};
