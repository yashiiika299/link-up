from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from ..config import settings
from ..schemas import StreamTokenResponse
from ..utils import create_stream_token

router = APIRouter(prefix="/api/stream", tags=["stream"])


class TokenRequest(BaseModel):
    # Guests get ephemeral ids like "guest-abc123"; the default user uses "user-1"
    user_id: str = Field(min_length=1, max_length=64)


@router.post("/token", response_model=StreamTokenResponse)
def issue_stream_token(payload: TokenRequest):
    """Replaces the old Next.js server action (actions/stream.actions.ts).
    The API secret never leaves the backend; the browser only sees a JWT."""
    try:
        token, expires_at = create_stream_token(payload.user_id)
    except ValueError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    return StreamTokenResponse(
        token=token,
        api_key=settings.stream_api_key,
        user_id=payload.user_id,
        expires_at=expires_at,
    )
