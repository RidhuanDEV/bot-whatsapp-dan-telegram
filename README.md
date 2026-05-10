# IoT Water Analytics WhatsApp Bot Backend

A robust, production-ready backend designed specifically to handle WhatsApp Webhooks via the Meta Cloud API. This service processes incoming messages asynchronously, queries IoT water sensor data from a MySQL database, and replies to users with actionable analytics.

Built on an opinionated Express + TypeScript starter kit, this project leverages BullMQ for reliable background job processing and Sequelize ORM for database interactions.

## 🚀 Key Features

- **Multi-Platform Support**: Seamlessly run WhatsApp (via Meta Graph API) and Telegram (via Telegram Bot API) simultaneously or independently.
- **Asynchronous Processing (BullMQ)**: Implements dedicated background workers for WhatsApp and Telegram using Redis to immediately return HTTP 200, preventing timeouts while processing complex database queries in the background.
- **IoT Sensor Analytics**: Queries and analyzes water quality data (pH, turbidity, temperature) recorded by multiple towers.
- **Automated Alerts & Status**: Bot replies with current status, daily summaries, and warnings if water turbidity exceeds normal thresholds (>5 NTU).
- **Vendor-Agnostic AI Integration**: Generate human-like analytics dynamically using any OpenAI-compatible API (OpenAI, Groq, NVIDIA NIM).
- **Express 5 + TypeScript Strict**: Predictable application code with the latest framework features.
- **Sequelize ORM**: Centralized model management (`SensorData`) with MySQL.
- **HMAC Signature Validation**: Secures WhatsApp webhook endpoints by verifying the `X-Hub-Signature-256` header from Meta.

## 🤖 Bot Commands

The bot recognizes the following natural language intents via WhatsApp:

| User Message | Bot Response |
| :--- | :--- |
| `cek kepadatan tower 1` | Latest turbidity, pH, and temperature data for Tower 1. Alerts if turbidity > 5 NTU. |
| `rangkuman hari ini` | Daily summary showing average pH, turbidity, and temperature across all towers. |
| `status semua tower` | Quick summary of the latest reading from every registered tower. |
| *(Any unknown text)* | Help message with a list of available commands. |

## 📁 Project Structure

```text
src/
├── app.ts                # App entry point (Express configuration)
├── server.ts             # Server entry point (Port listening & worker initialization)
├── config/               # Global configurations (Database, Redis, Env Vars)
├── constants/            # Cross-cutting constants (Bot commands, Tower names, Thresholds)
├── core/                 # Shared infrastructure (Middleware, Logging, Error handling)
├── database/             # Persistent data layer (Migrations, Sequelize models)
├── modules/              
│   ├── sensor/           # IoT Domain: Sensor data models, repository, and services
│   ├── telegram/         # Telegram Domain: Webhook controllers, schemas, and BullMQ worker
│   └── whatsapp/         # WhatsApp Domain: Webhook controllers, schemas, and BullMQ worker
├── queues/               # Dedicated BullMQ queue definitions (`message.queue.ts`)
├── scripts/              # Internal utility scripts (`seed-sensor.ts`)
├── types/                # Project-wide TypeScript type declarations (`whatsapp.types.ts`)
└── utils/                # Helper functions
```

## 🛠️ Tech Stack

- **Runtime**: Node.js 20+
- **Framework**: Express 5
- **Language**: TypeScript (Strict Mode)
- **Database**: MySQL (via `mysql2` driver)
- **ORM**: Sequelize
- **Caching & Queueing**: Redis & BullMQ
- **HTTP Client**: Axios (for Meta Graph API)
- **Validation**: Zod
- **Logging**: Pino

## 🏁 Complete Guide: From Scratch

### Part 1: Initial Setup (For Both Dev & Prod)

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Configure Environment Variables**:
   Copy the example config:
   ```bash
   cp .env.example .env
   ```
   Edit `.env` with your desired configuration:

   **Bot Toggles** (Enable one or both):
   - `WHATSAPP_BOT`: Set to `true` to enable WhatsApp.
   - `TELEGRAM_BOT`: Set to `true` to enable Telegram.
   - `IS_REDIS_BULLMQ`: Set to `true` to use Redis/BullMQ (Required for high performance). Set to `false` for Serverless/Vercel (In-memory fallback).

   **WhatsApp Cloud API** (Required if WHATSAPP_BOT=true):
   - `META_VERIFY_TOKEN`: Your custom string (e.g., `mySecretVerifyToken123`).
   - `META_ACCESS_TOKEN`: The temporary or permanent token from Meta.
   - `META_PHONE_NUMBER_ID`: The 15-digit internal Meta Phone Number ID (Not your actual phone number).
   - `META_APP_SECRET`: Your Meta App Secret.

   **Telegram Bot API** (Required if TELEGRAM_BOT=true):
   - `TELEGRAM_BOT_TOKEN`: The token provided by BotFather.

   **Vendor-Agnostic AI Integration**:
   - `USE_AI`: Set to `true` to enable dynamic AI responses instead of static rule-based replies.
   - `AI_API_KEY`: Your AI Provider API Key (OpenAI, NVIDIA NIM, Groq, etc).
   - `AI_BASE_URL`: The Base URL of the API (e.g., `https://integrate.api.nvidia.com/v1`).
   - `AI_MODEL`: Set to `auto` to automatically detect the model based on the URL, or specify manually.

3. **Create the Database (`myapp`)**:
   Since this is a fresh codebase, the database does not exist yet.
   - **Using Docker (Recommended)**:
     ```bash
     docker compose up -d mysql redis
     # Wait ~15 seconds for MySQL to initialize on the first run
     ```
     > ⚠️ *Note: If you get a port `3306` conflict, turn off your local XAMPP/MySQL or use the Local Setup below.*
   - **Using Local MySQL (XAMPP/Native)**:
     Log into MySQL (`mysql -u root -p`) and run `CREATE DATABASE myapp;`

4. **Run Migrations & Seeders**:
   This will create the required tables (`sensor_data`) and populate dummy data.
   ```bash
   npx sequelize-cli db:migrate
   npx sequelize-cli db:seed:all
   ```

---

### Part 2: Local Development 🛠️

In development mode, you will use `ngrok` to expose your local server to Meta. 
> 💡 **Important Note on `META_APP_SECRET`**: During development (`NODE_ENV=development`), the HMAC signature validation is intentionally **bypassed**. This allows you to easily test your endpoints using Postman or cURL without needing to generate complex SHA-256 signatures manually.

1. **Start the Development Server**:
   ```bash
   npm run dev
   ```

2. **Start Ngrok**:
   ```bash
   ngrok http 3000
   ```

3. **Configure Meta Webhook**:
   - Go to Meta Developer Dashboard -> WhatsApp -> Configuration.
   - Set **Callback URL** to `https://<id>.ngrok-free.app/api/webhook`
   - Set **Verify Token** to the exact value of your `META_VERIFY_TOKEN`.
   - Click "Verify and Save".
   - Under *Webhook fields*, click **Manage** and subscribe to the `messages` event.

4. **Test the Bot**: Send "cek kepadatan tower 1" to your bot's WhatsApp number.

---

### Part 3: Connecting Telegram Bot 🚀

1. **Create the Bot via BotFather**:
   - Open Telegram and search for [@BotFather](https://t.me/BotFather).
   - Send `/newbot` to start the creation process.
   - Provide a Name and a unique Username (must end in `bot`).
   - BotFather will reply with an API token (e.g., `123456789:ABCdefGHIjklMNOpqrSTUvwxyz`).
   - Add this token to your `.env` file as `TELEGRAM_BOT_TOKEN`.

2. **Set the Webhook via cURL**:
   Telegram does not use a dashboard for webhooks. Instead, you register your URL directly via the Telegram API. Run the following command in your terminal (PowerShell or Bash) while your Ngrok server is active:

   ```bash
   curl -X POST "https://api.telegram.org/bot<YOUR_TELEGRAM_TOKEN>/setWebhook" \
     -H "Content-Type: application/json" \
     -d '{"url": "https://<YOUR_NGROK_ID>.ngrok-free.app/api/telegram/webhook"}'
   ```
   *Note: Ensure you include the `/api/telegram/webhook` path at the end of the URL.*

3. **Verify the Webhook**:
   If successful, Telegram will respond with `{"ok":true,"result":true,"description":"Webhook was set"}`.
   You can check the active webhook status anytime by running:
   ```bash
   curl "https://api.telegram.org/bot<YOUR_TELEGRAM_TOKEN>/getWebhookInfo"
   ```

4. **Test the Bot**: Search for your bot's username in Telegram, click **Start**, and send "cek kepadatan tower 1".

---

### Part 5: Vercel Deployment (Serverless) ☁️

Since Vercel uses Serverless Functions, long-running processes like BullMQ Workers won't work. We have implemented a fallback mode.

1.  **Configure `.env` on Vercel**:
    - `IS_REDIS_BULLMQ`: Set to `false` (Wajib).
    - `REDIS_URL`: Kosongkan saja.
    - `NODE_ENV`: `production`.
    - Masukkan semua token Meta/Telegram dan Database URL.

2.  **Vercel Settings**:
    - **Build Command**: `npm run build`
    - **Output Directory**: Default (Vercel akan mendeteksi entry point)
    - **Install Command**: `npm install`

3.  **Project Configuration**:
    Pastikan `vercel.json` (jika ada) sudah mengarah ke `dist/server.js` atau gunakan Vercel for Express integration.

---

### Part 6: Production Deployment (Railway/VPS) 🔒

In production with `IS_REDIS_BULLMQ=true`, security and performance are strictly enforced.

1. **Build the Application**:
   Transpile the TypeScript codebase into optimized JavaScript.
   ```bash
   npm run build
   ```

2. **Set Production Environment**:
   Ensure your `.env` on the production server has the correct mode and actual credentials:
   ```env
   NODE_ENV=production
   IS_REDIS_BULLMQ=true
   REDIS_URL=redis://your-redis-url
   ```

3. **Start the Production Server**:
   ```bash
   npm start
   ```

4. **Update Webhooks**:
   - **WhatsApp**: Update your Callback URL in the Meta Dashboard to point to your actual production domain (e.g., `https://api.yourdomain.com/api/webhook`).
   - **Telegram**: Run the `setWebhook` cURL command again, this time pointing to your production domain (e.g., `https://api.yourdomain.com/api/telegram/webhook`).
