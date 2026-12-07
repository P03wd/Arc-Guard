from pydantic import BaseModel, EmailStr, Field, field_validator
from typing import Literal

class Message(BaseModel):
    role: str = Field(min_length=1, max_length=40)
    content: str = Field(min_length=1, max_length=12000)

class ScoreRequest(BaseModel):
    messages: list[Message] = Field(min_length=1, max_length=100)

class ScoreResponse(BaseModel):
    id: int
    category_scores: dict[str, float]
    category_reasons: dict[str, str]
    overall_score: float
    flagged: bool
    threshold: float
    created_at: str

class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=200)

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"

class DecisionRequest(BaseModel):
    decision: Literal["Confirmed risk", "False alarm", "Needs follow-up"]
    note: str = Field(default="", max_length=2000)

class ConversationOut(BaseModel):
    id: int
    transcript: list
    category_scores: dict
    category_reasons: dict
    overall_score: float
    flagged: bool
    created_at: str
    def model_dump(self, *args, **kwargs):
        return super().model_dump(*args, **kwargs)
