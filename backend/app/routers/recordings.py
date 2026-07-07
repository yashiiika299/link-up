from datetime import datetime, timezone
from typing import List, Optional, Union

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from .. import stream_api
from ..database import get_db
from ..models import Meeting, User
from .meetings import get_optional_user

router = APIRouter(prefix="/api/recordings", tags=["recordings"])


class RecordingOut(BaseModel):
    meeting_code: str
    meeting_title: str
    filename: str
    url: str
    start_time: Optional[str] = None
    end_time: Optional[str] = None


def to_iso(value: Union[str, int, float, None]) -> Optional[str]:
    """Stream returns timestamps either as ISO strings or epoch nanoseconds."""
    if value is None or isinstance(value, str):
        return value
    return datetime.fromtimestamp(value / 1e9, tz=timezone.utc).isoformat()


@router.get("", response_model=List[RecordingOut])
def list_recordings(
    db: Session = Depends(get_db),
    acting_user: Optional[User] = Depends(get_optional_user),
):
    """Cloud recordings for the user's meetings, fetched from Stream.
    Recordings live in Stream's storage; we only keep meeting metadata."""
    from .users import get_default_user

    owner = acting_user or get_default_user(db)

    # Only meetings that actually started can have recordings; cap the scan
    meetings = (
        db.query(Meeting)
        .filter(Meeting.host_id == owner.id, Meeting.started_at.isnot(None))
        .order_by(Meeting.started_at.desc())
        .limit(25)
        .all()
    )

    results: List[RecordingOut] = []
    for meeting in meetings:
        try:
            recordings = stream_api.list_recordings(meeting.code)
        except Exception:
            continue  # Stream unreachable/unconfigured → just skip
        for rec in recordings:
            results.append(
                RecordingOut(
                    meeting_code=meeting.code,
                    meeting_title=meeting.title,
                    filename=rec.get("filename", "recording.mp4"),
                    url=rec.get("url", ""),
                    start_time=to_iso(rec.get("start_time")),
                    end_time=to_iso(rec.get("end_time")),
                )
            )

    results.sort(key=lambda r: r.start_time or "", reverse=True)
    return results
