from fastapi import FastAPI
from pydantic import BaseModel

from GetData import answer_question

app = FastAPI()


class ChatRequest(BaseModel):
    question: str


@app.post("/chat")
def chat(request: ChatRequest):

    answer = answer_question(request.question)

    return {
        "answer": answer
    }