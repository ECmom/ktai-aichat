from fastapi import FastAPI
from pydantic import BaseModel
from src.api.llm_api import ask_llm
from src.db import aichat

app = FastAPI()

class ChatRequest(BaseModel):
    user_id: str = "jhlee"
    question: str

@app.get("/")
def root():
    return {"message": "chat API 서버가 정상 실행 중입니다."}

@app.post("/chat")
def chat(req: ChatRequest):
    # 1. 이전 대화 기록 10개 조회
    history = aichat.list_chat(req.user_id, 10)

    # 2. 프롬프트 구성
    prompt = f"""
        너는 한국말을 잘하는 도우미야.
        다음 질문에 대해 친절하게 답변해줘:
        {req.question}
        대화 히스토리는 {history} 입니다. 참고하세요.
    """

    # 3. LLM 답변 생성
    answer = ask_llm(prompt, "gemini")

    # 4. DB에 저장
    aichat.create_chat(req.user_id, req.question, answer["answer"], answer["model"])

    return {
        "user_id": req.user_id,
        "question": req.question,
        "answer": answer["answer"],
        "model": answer["model"],
    }

@app.get("/history/{user_id}")
def get_history(user_id: str, limit: int = 10):
    return aichat.list_chat(user_id, limit)