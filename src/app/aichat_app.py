import logging
import os

from dotenv import dotenv_values
from fastapi import FastAPI, HTTPException

from src.api.llm_api import ask_llm
from src.model.AiChatModel import AiChatModel
import src.db.aichat as aichat

app = FastAPI()
logger = logging.getLogger(__name__)


@app.post("/")
def chat(chat_model: AiChatModel):
    settings = dotenv_values()
    for name in ("GEMINI_API_KEY", "GEMINI_MODEL"):
        if not os.getenv(name, "").strip() and settings.get(name):
            os.environ[name] = settings[name]
    if not all(os.getenv(name, "").strip() for name in ("GEMINI_API_KEY", "GEMINI_MODEL")):
        raise HTTPException(503, "서버의 .env 파일에 GEMINI_API_KEY와 GEMINI_MODEL을 설정해 주세요.")

    use_db = bool(os.getenv("SUPABASE_URL") and os.getenv("SUPABASE_KEY"))
    history = []
    if use_db:
        try:
            history = aichat.list_chat(chat_model.user_id, 15)
        except Exception as exc:
            logger.warning("대화 조회 실패 (%s)", type(exc).__name__)

    prompt = f"한국어로 친절하게 답변해 줘.\n이전 대화: {history}\n현재 질문: {chat_model.question}"
    try:
        answer = ask_llm(prompt, "gemini")
    except Exception as exc:
        code = getattr(exc, "code", None)
        logger.warning("Gemini 호출 실패 (%s, %s)", type(exc).__name__, code)
        message = {
            400: "Gemini 요청이 거부됐습니다. API 키와 요청 내용을 확인해 주세요.",
            403: "Gemini API 키의 사용 권한을 확인해 주세요.",
            404: "Gemini 모델을 찾을 수 없습니다. GEMINI_MODEL 설정을 확인해 주세요.",
            429: "Gemini 사용 한도에 도달했습니다. 할당량을 확인해 주세요.",
        }.get(code, "Gemini에서 답변을 받지 못했습니다. 잠시 후 다시 시도해 주세요.")
        raise HTTPException(502, message) from exc

    if use_db:
        try:
            aichat.create_chat(chat_model.user_id, chat_model.question, answer["answer"], answer["model"])
        except Exception as exc:
            logger.warning("대화 저장 실패 (%s)", type(exc).__name__)
    return answer["answer"]
