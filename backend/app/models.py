import enum
from datetime import datetime, timezone
from typing import List, Optional

from sqlalchemy import DateTime, Enum, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


def utcnow() -> datetime:
    """Naive UTC — every datetime column stores UTC without tzinfo; the API
    layer re-attaches the UTC zone when serializing (see schemas.as_utc)."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


class MeetingType(str, enum.Enum):
    INSTANT = "instant"
    SCHEDULED = "scheduled"
    PERSONAL = "personal"


class MeetingStatus(str, enum.Enum):
    WAITING = "waiting"  # created, nobody joined yet
    LIVE = "live"        # at least one participant in the room
    ENDED = "ended"      # host ended it (or it was left empty)


class ParticipantRole(str, enum.Enum):
    HOST = "host"
    PARTICIPANT = "participant"


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    # Clerk user id when the account came from Login/Signup (Google etc.);
    # NULL for the seeded default user used when auth is not configured
    clerk_id: Mapped[Optional[str]] = mapped_column(String(64), unique=True)
    username: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(100), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    avatar_url: Mapped[Optional[str]] = mapped_column(String(500))
    # Zoom's PMI: a permanent 10-digit room every user owns
    personal_meeting_id: Mapped[str] = mapped_column(
        String(10), unique=True, nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    meetings_hosted: Mapped[List["Meeting"]] = relationship(back_populates="host")


class Meeting(Base):
    __tablename__ = "meetings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    # Public Zoom-style 10-digit meeting ID used in invite links and join-by-ID
    code: Mapped[str] = mapped_column(String(10), unique=True, index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text)
    type: Mapped[MeetingType] = mapped_column(Enum(MeetingType), nullable=False)
    status: Mapped[MeetingStatus] = mapped_column(
        Enum(MeetingStatus), default=MeetingStatus.WAITING, nullable=False
    )
    host_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    passcode: Mapped[Optional[str]] = mapped_column(String(10))

    # Scheduling fields (NULL for instant meetings)
    scheduled_at: Mapped[Optional[datetime]] = mapped_column(DateTime)
    duration_minutes: Mapped[int] = mapped_column(Integer, default=40)

    # Lifecycle timestamps
    started_at: Mapped[Optional[datetime]] = mapped_column(DateTime)
    ended_at: Mapped[Optional[datetime]] = mapped_column(DateTime)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    host: Mapped["User"] = relationship(back_populates="meetings_hosted")
    participants: Mapped[List["Participant"]] = relationship(
        back_populates="meeting", cascade="all, delete-orphan"
    )


class Participant(Base):
    __tablename__ = "participants"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    meeting_id: Mapped[int] = mapped_column(ForeignKey("meetings.id"), nullable=False)
    # NULL for guests who join with only a display name (no account)
    user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id"))
    display_name: Mapped[str] = mapped_column(String(100), nullable=False)
    role: Mapped[ParticipantRole] = mapped_column(
        Enum(ParticipantRole), default=ParticipantRole.PARTICIPANT
    )
    joined_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    left_at: Mapped[Optional[datetime]] = mapped_column(DateTime)

    meeting: Mapped["Meeting"] = relationship(back_populates="participants")
