# ShopDesk

**Voice-first khata, inventory, and daily closing assistant for small shops and neighborhood businesses** (*Livelihoods and small business* — Build for Bharat hackathon).

ShopDesk focuses on **one fast, end-to-end voice core flow**:
1. The shopkeeper speaks (or triggers a sample command / uploads audio) in **English, Hinglish, Hindi, or Kannada**.
2. ShopDesk parses the command into a structured action (**cash/UPI sale, credit/udhaar entry, udhaar repayment, stock check/update, or daily closing query**) and shows a **live editable preview**.
3. On confirmation, ShopDesk updates the **SQLite ledger and stock**, speaks back confirmation, and updates the **Daily Closing Summary** (cash sales, credit given, pending dues, low-stock alerts).

---

## Quick Start with Docker Compose (No `.env` or API Keys Required)

```bash
docker compose up --build
```

Open **http://localhost:3000** in your browser.

- **Zero-key ready:** Works out of the box without a `.env` file or any external API keys.
- **Persistent storage:** Data is stored in SQLite (`/app/data/shopdesk.db`) backed by the `shopdesk_data` Docker volume, so khata entries, stock counts, and daily totals persist across reloads and container restarts.
- **Reset anytime:** Click **Reset Demo** in the Daily Closing card to restore initial sample kirana inventory and customers.

---

## Supported Languages & Sample Commands

ShopDesk supports **English**, **Hinglish**, **Hindi (हिंदी)**, and **Kannada (ಕನ್ನಡ)**:

| Intent | Example Command |
| :--- | :--- |
| **Cash Sale** | `"2 kg rice and 1 litre milk cash 180"` / `"2 किलो चावल और 1 लीटर दूध नकद 180 रुपये"` |
| **Credit / Udhaar** | `"Ramesh ke khate mein 250 rupaye likh do"` / `"ರಮೇಶ್ ಖಾತೆಗೆ 200 ರೂಪಾಯಿ ಉದ್ರಿ ಬರೆಯಿರಿ"` |
| **Udhaar Repayment** | `"Ramesh paid 150 udhaar"` / `"Suresh ne 100 rupaye jama kiye"` |
| **Stock Check / Update** | `"Add 10 kg Atta to stock"` / `"10 ಕೆಜಿ ಗೋಧಿ ಹಿಟ್ಟು ಸ್ಟಾಕ್ ಸೇರಿಸಿ"` |
| **Daily Closing** | `"Aaj ka hisaab batao"` / `"Show daily closing summary"` / `"ಇಂದಿನ ಲೆಕ್ಕ ಹೇಳಿ"` |

---

## Third-Party Voice/Model Dependencies & Zero-Key Fallbacks

ShopDesk displays live provider status pills in the top bar. When an API key is not set, it clearly indicates **"Key Not Set"** and switches automatically to local/browser fallbacks:

| Stage | With API Key (`.env`) | Without API Key (Zero-Key Fallback) |
| :--- | :--- | :--- |
| **Speech-to-Text (STT)** | `/api/stt` calls **Sarvam AI** (`saarika:v2`), **Groq Whisper**, or **OpenAI Whisper** | **Browser Web Speech API** (`en-IN`, `hi-IN`, `kn-IN`) + 1-click **Sample Voice Command** triggers & text input |
| **Intent & Entity Parser** | `/api/parse` calls **Groq** or **OpenAI-compatible** LLM in JSON mode | Built-in **multilingual deterministic parser** (`server/parser/ruleParser.js`) for EN, Hinglish, HI, KN |
| **Text-to-Speech (TTS)** | `/api/tts` calls **Sarvam AI** (`bulbul:v1`) or **OpenAI TTS** | **Browser `speechSynthesis`** in `en-IN`, `hi-IN`, or `kn-IN` |

---

## Environment Variables (`.env.example`)

Copy `.env.example` to `.env` **only if** you want to enable cloud STT/LLM/TTS models:

```bash
cp .env.example .env
```

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `3000` | HTTP server port |
| `DB_PATH` | `/app/data/shopdesk.db` | SQLite database file path |
| `STT_PROVIDER` | `auto` | `auto \| sarvam \| groq \| openai \| browser` |
| `SARVAM_API_KEY` | *(unset)* | Optional Sarvam AI key for Indian-language STT & TTS |
| `GROQ_API_KEY` | *(unset)* | Optional Groq key for Whisper STT & Llama LLM parsing |
| `OPENAI_API_KEY` | *(unset)* | Optional OpenAI key for Whisper STT, GPT parsing & TTS |
| `LLM_PROVIDER` | `auto` | `auto \| groq \| openai \| local` |
| `LLM_BASE_URL` | `https://api.groq.com/openai/v1` | OpenAI-compatible chat completions base URL |
| `LLM_MODEL` | `llama-3.3-70b-versatile` | Model name for LLM parsing |
| `TTS_PROVIDER` | `auto` | `auto \| sarvam \| openai \| browser` |
| `SARVAM_TTS_SPEAKER` | `meera` | Sarvam Bulbul TTS speaker |
| `OPENAI_TTS_VOICE` | `alloy` | OpenAI TTS voice |

---

## Local Development (Without Docker)

```bash
npm install
npm --prefix client install
npm --prefix client run build
npm start
```
