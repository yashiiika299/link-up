from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Meeting, MeetingType, User
from ..schemas import MeetingOut, UserOut
from ..utils import generate_meeting_code
from .meetings import serialize_meeting

router = APIRouter(prefix="/api/users", tags=["users"])


def get_default_user(db: Session) -> User:
    """Fallback identity when auth isn't configured (assignment allows a
    default logged-in user). The seed script creates them."""
    user = db.query(User).filter(User.clerk_id.is_(None)).order_by(User.id).first()
    if not user:
        raise HTTPException(status_code=500, detail="Database not seeded — run `python -m app.seed`")
    return user


def get_current_user(
    x_user_id: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
) -> User:
    """Resolve the acting user. Authenticated clients send their backend user
    id in X-User-Id (set after /api/users/sync); guests fall back to the
    default user for meeting attribution."""
    if x_user_id and x_user_id.isdigit():
        user = db.query(User).filter(User.id == int(x_user_id)).first()
        if user:
            return user
    return get_default_user(db)


class SyncRequest(BaseModel):
    clerk_id: str = Field(min_length=1, max_length=64)
    email: str = Field(min_length=3, max_length=255)
    full_name: str = Field(min_length=1, max_length=100)
    avatar_url: Optional[str] = None


@router.post("/sync", response_model=UserOut)
def sync_user(payload: SyncRequest, db: Session = Depends(get_db)):
    """Get-or-create the SQLite user for a Clerk account (Google/email login).
    Called by the frontend right after sign-in."""
    user = db.query(User).filter(User.clerk_id == payload.clerk_id).first()
    if not user:
        # Same email signing in through a new provider links to the same row
        user = db.query(User).filter(User.email == payload.email).first()

    if user:
        user.clerk_id = payload.clerk_id
        user.full_name = payload.full_name
        user.avatar_url = payload.avatar_url
    else:
        base_username = payload.email.split("@")[0][:40] or "user"
        username = base_username
        suffix = 1
        while db.query(User).filter(User.username == username).first():
            suffix += 1
            username = f"{base_username}{suffix}"
        user = User(
            clerk_id=payload.clerk_id,
            username=username,
            full_name=payload.full_name,
            email=payload.email,
            avatar_url=payload.avatar_url,
            personal_meeting_id=generate_meeting_code(db),
        )
        db.add(user)

    db.commit()
    db.refresh(user)
    return user


@router.get("/me", response_model=UserOut)
def read_current_user(user: User = Depends(get_current_user)):
    return user


@router.get("/me/personal-room", response_model=MeetingOut)
def read_personal_room(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    """Get-or-create the user's Personal Meeting Room (Zoom's PMI room)."""
    meeting = (
        db.query(Meeting)
        .filter(Meeting.code == user.personal_meeting_id)
        .first()
    )
    if not meeting:
        meeting = Meeting(
            code=user.personal_meeting_id,
            title=f"{user.full_name}'s Personal Meeting Room",
            type=MeetingType.PERSONAL,
            host_id=user.id,
        )
        db.add(meeting)
        db.commit()
        db.refresh(meeting)
    return serialize_meeting(meeting)
