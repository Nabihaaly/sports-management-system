# Court Connect chatbot

RAG chatbot for Court Connect. Answers questions from the Markdown files in
`knowledge-base/`, stored as vectors in the Supabase `documents` table.

## How a message flows

```
Browser chat widget (Next.js, :3000)
   │  POST /chat  { message }   (login cookie)
   ▼
NestJS (:3001)  server/src/chat/
   │  checks login, adds userId + role from the session
   │  POST http://localhost:8000/chat  + X-Internal-Key header
   ▼
This service (FastAPI, :8000)  src/chatbot/api.py
   │  retrieve from Supabase (filtered by role) → prompt → Groq LLM
   │  (src/chatbot/GetData.py)
   ▼
{ answer } → NestJS → browser
```

The browser never calls this service directly; only NestJS can, using the
shared secret.

## Setup

`Chatbot/.env` needs:

| Variable | What |
|---|---|
| `SUPABASE_URL_FORDATABASE` | Supabase project URL |
| `SUPABASE_KEY` | Supabase key (server-side only) |
| `GROQ_API_KEY` | Groq API key |
| `CHATBOT_INTERNAL_KEY` | Shared secret; must equal `CHATBOT_INTERNAL_KEY` in `server/.env` |

`server/.env` needs `CHATBOT_URL=http://localhost:8000` and the same
`CHATBOT_INTERNAL_KEY`.

## Loading the knowledge base

From `Chatbot/src/chatbot/`:

```powershell
uv run python Load.py
```

It embeds `knowledge-base/**/*.md` with `intfloat/multilingual-e5-small` and
tags each chunk with `audience` (OWNER / PLAYER / ALL, from its folder). It
inserts every time it runs, so clear the `documents` table first when
re-loading, or you'll get duplicates.

Searches use the `match_documents` SQL function; it accepts the audience as
one value or a list (e.g. `["PLAYER", "ALL"]`).

## Running

From the `Chatbot/` folder:

```powershell
uv run uvicorn chatbot.api:app --port 8000
```

Then start the NestJS server (`server/`) and the Next.js app (`client/`) as
usual. Log in and use the 💬 button in the bottom-right corner.

Check it's up: `GET http://localhost:8000/health` returns `{"status": "ok"}`.
