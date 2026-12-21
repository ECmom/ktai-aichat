from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
import src.db.item as db_item

app = FastAPI()


class ItemCreate(BaseModel):
    name: str = Field(min_length=1, description="상품명")
    price: int = Field(ge=0, description="가격")
    rate: float = Field(ge=0, description="평점")


@app.get("/")
def list_items():
    return db_item.list_items()


@app.get("/{item_id}")
def get_item(item_id: str):
    result = db_item.get_item(item_id)
    if not result:
        raise HTTPException(status_code=404, detail="해당 ID를 찾을 수 없습니다.")
    return result


@app.post("/")
def create_item(body: ItemCreate):
    result = db_item.create_item(body.name, body.price, body.rate)
    return {
        "message": f"{result['name']} 등록 되었습니다.",
        "item": result,
    }


@app.put("/{item_id}")
def update_item(item_id: str, body: ItemCreate):
    try:
        updated_item = db_item.update_item(item_id, body.name, body.price, body.rate)
    except Exception:
        raise HTTPException(status_code=404, detail="해당 ID를 찾을 수 없습니다.")
    return {
        "message": f"{updated_item['id']}가 수정 완료 되었습니다.",
        "item": updated_item,
    }


@app.delete("/{item_id}")
def delete_item(item_id: str):
    try:
        db_item.delete_item(item_id)
    except Exception:
        raise HTTPException(status_code=404, detail="해당 ID를 찾을 수 없습니다.")
    return {"message": f"{item_id}가 삭제 완료 되었습니다."}