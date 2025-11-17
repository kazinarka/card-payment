# Оплата картой — одностраничное приложение

Приложение для приема платежей: пользователь вводит email, выбирает банк (привязан к одной из карт из переменных окружения) и вводит сумму в EUR. Сервер конвертирует EUR → UZS по курсу и перенаправляет на страницу оплаты Payme Business (Merchant API). Stripe удалён.

## Возможности
- Один HTML-файл без фреймворков, аккуратная стилизация
- Бэкенд на Express с защитой (helmet) и сжатием (compression)
- Валидация email
- Выбор банка в модальном окне; каждый банк соответствует карте из `RECIPIENT_CARDS`
- Сумма вводится в EUR; конвертация в UZS выполняется сервером
- Тесты (Jest) для валидаторов

## Настройка (локально)

1. Клонируйте репозиторий:

```sh
git clone https://github.com/kazinarka/card-payment.git
cd card-payment
```

2. Скопируйте файл переменных окружения и заполните значения:

```sh
cp .env.example .env
# Отредактируйте .env: PAYME_MERCHANT_ID, PAYME_MERCHANT_KEY, RECIPIENT_CARDS, RECIPIENT_BANKS
# Опционально: RATE_EUR_TO_UZS (жёсткая фиксация курса), PAYME_CHECKOUT_BASE (sandbox), PAYME_CALLBACK_URL
```

3. Установите зависимости и запустите сервер разработки:

```sh
npm install
npm run dev
```

4. Откройте http://localhost:3000 и выполните быструю проверку API:

```sh
curl http://localhost:3000/api/config
```

Если `paymeEnabled: false`, значит не указаны обязательные PAYME_* переменные.

## Docker

Продакшн или серверный запуск удобен через контейнер.

### Сборка образа

```sh
docker build -t card-payment:latest .
```

### Запуск контейнера (используя .env)

```sh
docker run --env-file .env -p 3000:3000 --name card-payment card-payment:latest
```

Проверка:

```sh
curl http://localhost:3000/api/health
curl http://localhost:3000/api/config
```

### Обновление контейнера

```sh
docker pull ghcr.io/your-org/card-payment:latest   # (если публикуете образ)
docker stop card-payment && docker rm card-payment
docker build -t card-payment:latest .
docker run --env-file .env -p 3000:3000 --name card-payment card-payment:latest --restart unless-stopped
```

Добавьте `--restart unless-stopped` для автозапуска после перезагрузки сервера.

### Минимальные переменные окружения
- `PAYME_MERCHANT_ID` — идентификатор мерчанта Payme
- `PAYME_MERCHANT_KEY` — ключ мерчанта (секрет)
- `RECIPIENT_CARDS` — список номеров карт получателей (через запятую)
- `RECIPIENT_BANKS` — список названий банков (в той же последовательности)
- `RATE_EUR_TO_UZS` — (опц.) зафиксированный курс; если не указан — берём из цепочки бесплатных источников
- `PAYME_CHECKOUT_BASE` — (опц.) URL песочницы Payme (`https://checkout.test.paycom.uz`)
- `PAYME_CALLBACK_URL` — (опц.) куда Payme вернёт пользователя
- `PORT` — (опц.) порт внутри контейнера / процесса (по умолчанию 3000)

## Серверное развёртывание (шаги)
1. Установите Docker/Container Runtime
2. Клонируйте репозиторий: `git clone https://github.com/kazinarka/card-payment.git && cd card-payment`
3. Создайте `.env` из `.env.example` и заполните значения
4. Соберите образ: `docker build -t card-payment:latest .`
5. Запустите контейнер: `docker run --env-file .env -p 3000:3000 --restart unless-stopped --name card-payment card-payment:latest`
6. Проверьте: `curl http://SERVER_HOST:3000/api/config`
7. Откройте веб: `http://SERVER_HOST:3000`
8. Обновление: пересобираете образ и пересоздаёте контейнер (шаги 4–5)

## API

- GET `/api/config` — `{ ok, currency: 'EUR', recipients: [{ index, bank }], paymeEnabled, eurToUzsRate }`
- POST `/api/create-intent` — `{ email, amount (EUR), recipientIndex }` → `{ ok, paymeUrl, orderId, eurAmount, uzsAmount, rate, tiyins }`
- POST `/api/payme/merchant` — JSON-RPC endpoint для Payme (Merchant API). Payme вызывает этот URL для методов:
	`CheckPerformTransaction`, `CreateTransaction`, `PerformTransaction`, `CancelTransaction`, `CheckTransaction`, `GetStatement`.
	В демо реализовано простое состояние транзакций в памяти.

## Сквозные замечания
- В демо-режиме Payme хранит транзакции в памяти процесса. В продакшне используйте БД и строгую бизнес-валидацию счёта (`account`).
- Для тестов используйте песочницу: `PAYME_CHECKOUT_BASE=https://checkout.test.paycom.uz`.
- Курс EUR→UZS берётся из цепочки бесплатных источников: `frankfurter.app` → `open.er-api.com` → официальный курс `cbu.uz`; если все недоступны — используется `RATE_EUR_TO_UZS` или дефолт.


## Скрипты
- `npm run dev` — запуск с авто-перезапуском
- `npm start` — обычный запуск
- `npm test` — тесты
- `npm run lint` — проверка кода ESLint
