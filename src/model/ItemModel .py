from pydantic import BaseModel, Field, field_validator


class ItemModel(BaseModel):
    user_id: str = Field(min_length=1, description="사용자 고유 ID")
    question: str = Field(min_length=1, description="질문 내용")

    @field_validator("user_id", "question")
    @classmethod
    def check_not_blank(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("공백만 입력할 수 없습니다.")
        return stripped