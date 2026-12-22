from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse, JSONResponse
from postgrest.exceptions import APIError
from fastapi.staticfiles import StaticFiles
import src.app.aichat_app as aichat
import src.app.board_app as board
import src.app.item_app as item


app = FastAPI(title="의류 쇼핑몰 API", version="0.2.0",
              openapi_tags=[{"name": "상품과 재고"}])


@app.exception_handler(APIError)
async def database_error(request, exc):
    if exc.code in {"PGRST205", "PGRST204", "42P01", "42703"}:
        status, detail = 503, "Supabase에 sql/schema.sql 적용 여부를 확인해 주세요."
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
def home():
    return FileResponse(WEB / "index.html")


app.include_router(
    aichat.app.router,
    prefix="/aichat",
    tags=["Ai Chat"]
)
app.include_router(
    board.app.router,
    prefix="/board",
    tags=["Board API"]
)
app.include_router(
    item.app.router,
    prefix="/item",
    tags=["상품과 재고"]
)

@app.get("/health")
def health():
    return{"status":"OK"}
