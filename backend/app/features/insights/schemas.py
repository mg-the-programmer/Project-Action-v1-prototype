from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field

class SearchRequest(BaseModel):
    query: str = Field(min_length=1)
    top_k: int = Field(default=15, ge=1)
    weight: float = Field(default=0.7, ge=0, le=1)


class IngestRequest(BaseModel):
    text: str = Field(min_length=1)
    source_type: Literal["voice_memo", "notion_note"]
    recorded_at: datetime | None = None


class TriggerWordRequest(BaseModel):
    word: str = Field(min_length=1)


class ActionReviewRequest(BaseModel):
    status: Literal["approved", "dismissed"]


class ActionExtractionRequest(BaseModel):
    dry_run: bool = False
