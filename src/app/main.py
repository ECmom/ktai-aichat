import os
from pathlib import Path
from dotenv import load_dotenv

import httpx

from fastapi import FastAPI
from fastapi.responses import FileResponse, JSONResponse
from postgrest.exceptions import APIError
from fastapi.staticfiles import StaticFiles
import src.app.aichat_app as aichat
import src.app.board_app as board
import src.app.item_app as item


app = FastAPI(title="냉장고 파먹기 AI 셰프", version="1.0.0")


@app.exception_handler(httpx.RequestError)
async def unavailable(request, exc):
    return JSONResponse(status_code=503, content={"detail": "Supabase 연결을 확인하세요."})

@app.exception_handler(APIError)
async def database_error(request, exc):
    if exc.code in {"PGRST205", "PGRST204", "42P01", "42703"}:
        status, detail = 503, "Supabase 냉장고 테이블과 컬럼을 확인하세요."
    elif exc.code in {"23505", "23503"}:
        status, detail = 409, "중복 값 또는 연결된 데이터를 확인해 주세요."
    elif exc.code == "42501":
        status, detail = 403, "데이터에 접근할 권한이 없습니다."
    else:
        status, detail = 502, "데이터베이스 요청을 처리하지 못했습니다."
    return JSONResponse(status_code=status, content={"detail": detail})

WEB = Path(__file__).resolve().parent / "web"
app.mount("/assets", StaticFiles(directory=WEB / "assets"), name="assets")


@app.get("/", include_in_schema=False)
@app.get("/ui/items", include_in_schema=False)
@app.get("/ui/chat", include_in_schema=False)
@app.get("/ui/board", include_in_schema=False)
def home():
    return FileResponse(WEB / "index.html")


app.include_router(aichat.router, prefix="/aichat", tags=["AI 셰프"])
app.include_router(board.router, prefix="/board", tags=["레시피 보관함"])
app.include_router(item.router, prefix="/item", tags=["식재료 관리"])


@app.get("/health")
def health():
    return {"status": "OK"}


@app.get("/ui/map-config")
def map_config():
    load_dotenv()
    return {"key": os.getenv("KAKAO_MAP_JS_KEY", "").strip()}
