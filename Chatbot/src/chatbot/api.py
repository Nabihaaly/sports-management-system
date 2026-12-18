

import os
import secrets
from contextlib import asynccontextmanager
from typing import Literal

from dotenv import load_dotenv
from fastapi import FastAPI, Header, HTTPException
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field

load_dotenv()

INTERNAL_KEY = os.environ.get("CHATBOT_INTERNAL_KEY", "")

# Set at startup: GetData.answer_question(query, user_role)
answer_question = None


@asynccontextmanager
async def lifespan(_: FastAPI):
    global answer_question
    if not INTERNAL_KEY:
        raise RuntimeError("CHATBOT_INTERNAL_KEY is not set in Chatbot/.env")
    # Importing GetData loads the embedding model and connects to Supabase
    # once, at startup.
    from chatbot.GetData import answer_question as fn

    answer_question = fn
    yield


app = FastAPI(title="Court Connect chatbot", lifespan=lifespan)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1000)
    # Sent by NestJS from the login session (never from the browser).
    userId: str
    role: Literal["PLAYER", "OWNER", "ADMIN"]


class ChatResponse(BaseModel):
    answer: str


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/chat", response_model=ChatResponse)
async def chat(
    body: ChatRequest,
    x_internal_key: str = Header(default=""),
):
    if not secrets.compare_digest(x_internal_key, INTERNAL_KEY):
        raise HTTPException(status_code=401, detail="Unauthorized")

    assert answer_question is not None
    # The RAG pipeline is blocking (model + network calls), so run it off
    # the event loop. The role picks which documents can be searched.
    answer = await run_in_threadpool(
        answer_question, body.message.strip(), body.role
    )
    return ChatResponse(answer=str(answer))
