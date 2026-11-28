from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from backend.models import BookStatus


class BookCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    author: str = Field(min_length=1, max_length=100)
    status: BookStatus = BookStatus.WANT_TO_READ

    @field_validator("title", "author", mode="before")
    @classmethod
    def normalize_text(cls, value: object) -> object:
        return " ".join(value.split()) if isinstance(value, str) else value


class BookUpdate(BaseModel):
    status: BookStatus


class BookResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    author: str
    status: BookStatus
    created_at: datetime
    updated_at: datetime
