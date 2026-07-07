import secrets
from datetime import datetime, timedelta, timezone
from typing import Tuple

import jwt
from sqlalchemy.orm import Session

from .config import settings
from .models import Meeting, User


def generate_meeting_code(db: Session) -> str:
    """Zoom-style 10-digit meeting ID, guaranteed unique across meetings and PMIs."""
    while True:
        # first digit non-zero so the ID is always 10 digits when displayed
        code = str(secrets.randbelow(9) + 1) + "".join(
            str(secrets.randbelow(10)) for _ in range(9)
        )
        code_taken = (
            db.query(Meeting).filter(Meeting.code == code).first()
            or db.query(User).filter(User.personal_meeting_id == code).first()
        )
        if not code_taken:
            return code


def build_invite_link(code: str) -> str:
    # mirrors Zoom's https://zoom.us/j/<meeting-id> URL shape
    return f"{settings.frontend_url}/j/{code}"


def create_stream_token(user_id: str) -> Tuple[str, datetime]:
    """Mint a Stream Video JWT (HS256 over the API secret) — the Python
    equivalent of what @stream-io/node-sdk's createToken did in the old
    Next.js server action."""
    if not settings.stream_api_key or not settings.stream_api_secret:
        raise ValueError("Stream API credentials are not configured")

    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(seconds=settings.stream_token_ttl_seconds)
    payload = {
        "user_id": user_id,
        "iat": int(now.timestamp()) - 60,  # small backdate for clock skew
        "exp": int(expires_at.timestamp()),
    }
    token = jwt.encode(payload, settings.stream_api_secret, algorithm="HS256")
    return token, expires_at
