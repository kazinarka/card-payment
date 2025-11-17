const form = document.getElementById('payForm');
const msg = document.getElementById('message');
const btn = document.getElementById('payBtn');
const modal = document.getElementById('modal');
const banksList = document.getElementById('banksList');
const modalNext = document.getElementById('modalNext');

let CONFIG = { recipients: [], paymeEnabled: false, currency: 'EUR', eurToUzsRate: null };
let SELECTED_RECIPIENT_INDEX = null;

// Card fields removed; Payme collects card data.

// Load config (amount + banks)
init();

async function init() {
  try {
    const res = await fetch('/api/config');
    const body = await res.json();
    if (res.ok && body.ok) {
      CONFIG = body;
      const amountLabel = document.getElementById('amountLabel');
      if (amountLabel && CONFIG && CONFIG.currency) {
        amountLabel.textContent = `Сумма (${CONFIG.currency})`;
      }
      if (CONFIG.eurToUzsRate) {
        const hint = document.getElementById('receiptNotice');
        if (hint) hint.textContent = `Курс: 1 EUR = ${CONFIG.eurToUzsRate} UZS. Введите сумму в EUR.`;
      }
    }
  } catch {
    // ignore; form still usable but banks list may be empty
  }
}

aSyncSubmit(form, async () => {
  msg.textContent = '';
  // open modal to choose bank
  openModal();
  renderBanks();
});

function openModal() { modal.style.display = 'flex'; }
function closeModal() { modal.style.display = 'none'; }
modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
if (modalNext) {
  modalNext.addEventListener('click', () => {
    if (SELECTED_RECIPIENT_INDEX === null) return;
    closeModal();
    doPay(SELECTED_RECIPIENT_INDEX);
  });
}

function renderBanks() {
  banksList.innerHTML = '';
  if (!CONFIG.recipients || CONFIG.recipients.length === 0) {
    const d = document.createElement('div');
    d.textContent = 'Банки не настроены';
    banksList.appendChild(d);
    return;
  }
  CONFIG.recipients.forEach((r) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.dataset.index = String(r.index);
  item.style.cssText = bankItemStyle(false);
  item.innerHTML = `<div style="font-weight:600;">${escapeHtml(r.bank)}</div>`;
    item.addEventListener('click', () => {
      SELECTED_RECIPIENT_INDEX = r.index;
      updateSelectionStyles();
      if (modalNext) {
        modalNext.disabled = false;
        modalNext.style.cursor = 'pointer';
        modalNext.style.opacity = '1';
      }
    });
    banksList.appendChild(item);
  });
}

function bankItemStyle(selected) {
  return selected
    ? 'text-align:left; padding:12px; border-radius:10px; border:2px solid #60a5fa; background:#0f172a; color:#e5e7eb; cursor:pointer; box-shadow:0 0 0 2px rgba(96,165,250,0.2) inset;'
    : 'text-align:left; padding:12px; border-radius:10px; border:1px solid #374151; background:#0b1220; color:#e5e7eb; cursor:pointer;';
}

function updateSelectionStyles() {
  const items = banksList.querySelectorAll('button[data-index]');
  items.forEach((btn) => {
    const idx = Number(btn.dataset.index);
    const selected = SELECTED_RECIPIENT_INDEX === idx;
    btn.style.cssText = bankItemStyle(selected);
    btn.setAttribute('aria-pressed', selected ? 'true' : 'false');
  });
}

async function doPay(recipientIndex) {
  btn.disabled = true; btn.textContent = 'Обработка…';
  try {
    const base = collectForm();
    const create = await fetch('/api/create-intent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: base.email, amount: base.amount, recipientIndex }),
    });
    const created = await create.json();
    if (!create.ok || !created.ok) {
      const errors = created.errors || { error: created.error || 'Не удалось создать платёж' };
      msg.className = 'msg err';
      msg.textContent = Object.values(errors).join('. ');
      return;
    }
    if (created.paymeUrl) {
      msg.className = 'msg';
      msg.textContent = 'Перенаправление на Payme…';
      window.location.href = created.paymeUrl;
      return;
    }
    msg.className = 'msg err';
    msg.textContent = 'Не получен URL Payme.';
  } catch (_e) {
    msg.className = 'msg err';
    msg.textContent = 'Сетевая ошибка. Попробуйте еще раз.';
  } finally {
    btn.disabled = false; btn.textContent = 'Оплатить';
  }
}

function aSyncSubmit(form, handler) {
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    handler(collectForm());
  });
}

function collectForm() {
  return {
    email: document.getElementById('email').value.trim(),
    amount: parseFloat(document.getElementById('amount').value),
  };
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"]+/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
}
