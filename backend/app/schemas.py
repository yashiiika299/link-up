from datetime import datetime, timezone
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field, field_serializer

from .models import MeetingStatus, MeetingType, ParticipantRole


def as_utc(dt: Optional[datetime]) -> Optional[datetime]:
    """DB datetimes are naive UTC — tag them so JSON output ends in +00:00/Z
    and browsers convert to the viewer's local timezone correctly."""
    if dt is None:
        return None
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    full_name: str
    email: str
    avatar_url: Optional[str]
    personal_meeting_id: str


class MeetingCreate(BaseModel):
    type: MeetingType = MeetingType.INSTANT
    title: Optional[str] = None
    description: Optional[str] = None
    scheduled_at: Optional[datetime] = None
    duration_minutes: int = Field(default=40, ge=1, le=1440)
    passcode: Optional[str] = Field(default=None, max_length=10)


class MeetingUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    scheduled_at: Optional[datetime] = None
    duration_minutes: Optional[int] = Field(default=None, ge=1, le=1440)


class ParticipantOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    display_name: str
    role: ParticipantRole
    joined_at: datetime
    left_at: Optional[datetime]

    @field_serializer("joined_at", "left_at")
    def _utc(self, dt: Optional[datetime]) -> Optional[datetime]:
        return as_utc(dt)


class MeetingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    title: str
    description: Optional[str]
    type: MeetingType
    status: MeetingStatus
    passcode: Optional[str]
    scheduled_at: Optional[datetime]
    duration_minutes: int
    started_at: Optional[datetime]
    ended_at: Optional[datetime]
    created_at: datetime
    host: UserOut
    invite_link: str = ""  # filled in by the router (needs the frontend origin)
    participant_count: int = 0

    @field_serializer("scheduled_at", "started_at", "ended_at", "created_at")
    def _utc(self, dt: Optional[datetime]) -> Optional[datetime]:
        return as_utc(dt)


class MeetingDetail(MeetingOut):
    participants: List[ParticipantOut] = []


class JoinRequest(BaseModel):
    display_name: str = Field(min_length=1, max_length=100)
    passcode: Optional[str] = None


class JoinResponse(BaseModel):
    meeting: MeetingOut
    participant: ParticipantOut
    # Stream identity for this join session (host-<id> / guest-<id>) — unique
    # per session so two tabs never collide as the same call participant
    stream_user_id: str


class StreamTokenResponse(BaseModel):
    token: str
    api_key: str
    user_id: str
    expires_at: datetime
