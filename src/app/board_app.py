from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, Field

from src.api import db_api as db

router = APIRouter()
TABLE = "recipes"


class Recipe(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    title: str = Field(min_length=1, examples=["달걀밥"])
    ingredients: str | None = Field(None, examples=["달걀 1개, 밥 1공기"])
    content: str = Field(min_length=1, examples=["달걀을 익혀 밥 위에 올려요."])


@router.get("/", summary="레시피 목록")
def recipes():
    return db.list_rows(TABLE)[::-1]


@router.post("/", status_code=201, summary="레시피 저장")
def add(body: Recipe):
    return db.save(TABLE, body)


@router.get("/{recipe_id}", summary="레시피 한 건 조회")
def get(recipe_id: int):
    return db.find(TABLE, recipe_id)


@router.put("/{recipe_id}", summary="레시피 전체 수정")
def update(recipe_id: int, body: Recipe):
    return db.save(TABLE, body, recipe_id)


@router.delete("/{recipe_id}", summary="레시피 삭제")
def delete(recipe_id: int):
    return db.remove(TABLE, recipe_id)
