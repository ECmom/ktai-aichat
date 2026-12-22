from uuid import UUID

from fastapi import FastAPI, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field, HttpUrl

import src.db.item as db_item

app = FastAPI()


class Category(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    name: str = Field(min_length=1, examples=["아우터"])


class ItemCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    name: str = Field(min_length=1, examples=["코튼 재킷"])
    price: int = Field(ge=0, description="가격(원)", examples=[59000])
    rate: float = Field(ge=0, allow_inf_nan=False, description="평점", examples=[4.5])
    category_id: UUID | None = None
    description: str | None = None
    image_url: HttpUrl | None = None


class Option(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    color: str = Field(min_length=1, examples=["네이비"])
    size: str = Field(min_length=1, examples=["M"])
    stock: int = Field(ge=0, le=2147483647, examples=[10])


@app.get("/", summary="상품 목록과 상품명 검색")
def list_items(q: str | None = Query(None, max_length=100, description="상품명 일부"),
               category_id: UUID | None = None):
    return db_item.list_items(q.strip() if q else None, category_id)


@app.get("/categories", summary="카테고리 목록")
def categories():
    return db_item.list_categories()


@app.post("/categories", summary="카테고리 등록", status_code=201)
def add_category(body: Category):
    return db_item.create_category(body.name)


def require_item(row):
    if not row:
        raise HTTPException(404, "해당 상품을 찾을 수 없습니다.")
    return row


@app.get("/{item_id}", summary="상품 상세 조회")
def get_item(item_id: str):
    return require_item(db_item.get_item(item_id))


@app.get("/{item_id}/options", summary="색상·사이즈별 재고 조회")
def options(item_id: str):
    get_item(item_id)
    return db_item.list_options(item_id)


@app.put("/{item_id}/options", summary="옵션 등록 또는 재고 설정")
def set_stock(item_id: str, body: Option):
    """같은 상품, 색상, 사이즈가 있으면 재고를 입력한 수량으로 교체합니다."""
    get_item(item_id)
    return db_item.set_stock(item_id, **body.model_dump())


@app.post("/", summary="상품 등록")
def create_item(body: ItemCreate):
    result = db_item.create_item(**body.model_dump(mode="json", exclude_unset=True))
    return {"message": f"{result['name']} 등록 되었습니다.", "item": result}


@app.put("/{item_id}", summary="상품 수정")
def update_item(item_id: str, body: ItemCreate):
    data = body.model_dump(mode="json", exclude_unset=True)
    updated = require_item(db_item.update_item(item_id, **data))
    return {"message": f"{item_id}가 수정 완료 되었습니다.", "item": updated}


@app.delete("/{item_id}", summary="상품 삭제")
def delete_item(item_id: str):
    require_item(db_item.delete_item(item_id))
    return {"message": f"{item_id}가 삭제 완료 되었습니다."}
