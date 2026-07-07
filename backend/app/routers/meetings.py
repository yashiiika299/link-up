from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Query
from sqlalchemy.orm import Session

from .. import stream_api
from ..database import get_db
from ..models import (
    Meeting,
    MeetingStatus,
    MeetingType,
    Participant,
    ParticipantRole,
    User,
)
from ..schemas import (
    JoinRequest,
    JoinResponse,
    MeetingCreate,
    MeetingDetail,
    MeetingOut,
    MeetingUpdate,
    ParticipantOut,
)
from ..utils import build_invite_link, generate_meeting_code

router = APIRouter(prefix="/api/meetings", tags=["meetings"])


def utcnow() -> datetime:
    """Naive UTC — the convention used for every datetime column in SQLite."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def to_naive_utc(dt: Optional[datetime]) -> Optional[datetime]:
    """Normalize incoming (possibly timezone-aware) datetimes to the naive-UTC
    convention the database uses."""
    if dt is None or dt.tzinfo is None:
        return dt
    return dt.astimezone(timezone.utc).replace(tzinfo=None)


def serialize_meeting(meeting: Meeting, detail: bool = False) -> MeetingOut:
    schema = MeetingDetail if detail else MeetingOut
    out = schema.model_validate(meeting)
    out.invite_link = build_invite_link(meeting.code)
    out.participant_count = sum(
        1 for p in meeting.participants if p.left_at is None
    ) if meeting.status == MeetingStatus.LIVE else len(meeting.participants)
    return out


def get_meeting_or_404(db: Session, code: str) -> Meeting:
    meeting = db.query(Meeting).filter(Meeting.code == code.replace(" ", "")).first()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found. Check your meeting ID.")
    return meeting


def get_optional_user(
    x_user_id: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
) -> Optional[User]:
    """The signed-in user, or None for guests (no X-User-Id header)."""
    if x_user_id and x_user_id.isdigit():
        return db.query(User).filter(User.id == int(x_user_id)).first()
    return None


def require_host(db: Session, code: str, user: Optional[User]) -> Meeting:
    meeting = get_meeting_or_404(db, code)
    if not user or meeting.host_id != user.id:
        raise HTTPException(status_code=403, detail="Only the host can do this")
    return meeting


@router.post("", response_model=MeetingOut, status_code=201)
def create_meeting(
    payload: MeetingCreate,
    db: Session = Depends(get_db),
    acting_user: Optional[User] = Depends(get_optional_user),
):
    from .users import get_default_user

    host = acting_user or get_default_user(db)

    if payload.type == MeetingType.SCHEDULED and not payload.scheduled_at:
        raise HTTPException(status_code=422, detail="scheduled_at is required for scheduled meetings")

    meeting = Meeting(
        code=generate_meeting_code(db),
        title=payload.title or f"{host.full_name}'s Link-Up Meeting",
        description=payload.description,
        type=payload.type,
        host_id=host.id,
        passcode=payload.passcode,
        scheduled_at=to_naive_utc(payload.scheduled_at),
        duration_minutes=payload.duration_minutes,
    )
    db.add(meeting)
    db.commit()
    db.refresh(meeting)
    return serialize_meeting(meeting)


@router.get("", response_model=List[MeetingOut])
def list_meetings(
    filter: str = Query("all", pattern="^(all|upcoming|previous|recent)$"),
    db: Session = Depends(get_db),
    acting_user: Optional[User] = Depends(get_optional_user),
):
    from .users import get_default_user

    owner = acting_user or get_default_user(db)
    now = utcnow()
    query = db.query(Meeting).filter(
        Meeting.type != MeetingType.PERSONAL, Meeting.host_id == owner.id
    )

    if filter == "upcoming":
        meetings = (
            query.filter(
                Meeting.status != MeetingStatus.ENDED,
                Meeting.scheduled_at.isnot(None),
                Meeting.scheduled_at >= now,
            )
            .order_by(Meeting.scheduled_at.asc())
            .all()
        )
    elif filter == "previous":
        meetings = (
            query.filter(
                (Meeting.status == MeetingStatus.ENDED)
                | (Meeting.scheduled_at < now) & (Meeting.status != MeetingStatus.LIVE)
            )
            .order_by(Meeting.created_at.desc())
            .all()
        )
    elif filter == "recent":
        meetings = query.order_by(Meeting.created_at.desc()).limit(10).all()
    else:
        meetings = query.order_by(Meeting.created_at.desc()).all()

    return [serialize_meeting(m) for m in meetings]


@router.get("/{code}", response_model=MeetingDetail)
def read_meeting(code: str, db: Session = Depends(get_db)):
    """Validate meeting existence — used by the join flow before entering a room."""
    return serialize_meeting(get_meeting_or_404(db, code), detail=True)


@router.patch("/{code}", response_model=MeetingOut)
def update_meeting(code: str, payload: MeetingUpdate, db: Session = Depends(get_db)):
    meeting = get_meeting_or_404(db, code)
    for field, value in payload.model_dump(exclude_unset=True).items():
        if isinstance(value, datetime):
            value = to_naive_utc(value)
        setattr(meeting, field, value)
    db.commit()
    db.refresh(meeting)
    return serialize_meeting(meeting)


@router.delete("/{code}", status_code=204)
def delete_meeting(code: str, db: Session = Depends(get_db)):
    meeting = get_meeting_or_404(db, code)
    db.delete(meeting)
    db.commit()


@router.post("/{code}/join", response_model=JoinResponse)
def join_meeting(
    code: str,
    payload: JoinRequest,
    db: Session = Depends(get_db),
    acting_user: Optional[User] = Depends(get_optional_user),
):
    meeting = get_meeting_or_404(db, code)

    # A personal room is permanent — joining it again after it ended reopens it
    if meeting.status == MeetingStatus.ENDED:
        if meeting.type == MeetingType.PERSONAL:
            meeting.status = MeetingStatus.WAITING
            meeting.started_at = None
            meeting.ended_at = None
        else:
            raise HTTPException(status_code=410, detail="This meeting has ended")

    if meeting.passcode and payload.passcode != meeting.passcode:
        raise HTTPException(status_code=403, detail="Incorrect passcode")

    is_host = acting_user is not None and meeting.host_id == acting_user.id

    participant = Participant(
        meeting_id=meeting.id,
        user_id=acting_user.id if acting_user else None,
        display_name=payload.display_name.strip(),
        role=ParticipantRole.HOST if is_host else ParticipantRole.PARTICIPANT,
    )
    db.add(participant)

    if meeting.status == MeetingStatus.WAITING:
        meeting.status = MeetingStatus.LIVE
        meeting.started_at = utcnow()

    db.commit()
    db.refresh(meeting)
    db.refresh(participant)

    stream_user_id = f"{'host' if is_host else 'guest'}-{participant.id}"

    # Make sure the Stream call room exists with the host as its owner
    # (best effort — the client joins with create=true as a fallback)
    if is_host:
        try:
            stream_api.get_or_create_call(meeting.code, stream_user_id)
        except HTTPException:
            pass

    return JoinResponse(
        meeting=serialize_meeting(meeting),
        participant=ParticipantOut.model_validate(participant),
        stream_user_id=stream_user_id,
    )


@router.post("/{code}/leave", response_model=MeetingOut)
def leave_meeting(code: str, participant_id: int, db: Session = Depends(get_db)):
    meeting = get_meeting_or_404(db, code)
    participant = (
        db.query(Participant)
        .filter(Participant.id == participant_id, Participant.meeting_id == meeting.id)
        .first()
    )
    if participant and participant.left_at is None:
        participant.left_at = utcnow()
        db.commit()
        db.refresh(meeting)
    return serialize_meeting(meeting)


def host_stream_identity(db: Session, meeting: Meeting, host: User) -> str:
    """The host's Stream user id for this meeting = their latest join session.
    Stream requires muted_by to be a user that actually connected to the call."""
    session = (
        db.query(Participant)
        .filter(
            Participant.meeting_id == meeting.id,
            Participant.user_id == host.id,
            Participant.role == ParticipantRole.HOST,
        )
        .order_by(Participant.id.desc())
        .first()
    )
    if not session:
        raise HTTPException(status_code=409, detail="Join the meeting before using host controls")
    return f"host-{session.id}"


@router.post("/{code}/host/mute-all", status_code=204)
def host_mute_all(
    code: str,
    db: Session = Depends(get_db),
    acting_user: Optional[User] = Depends(get_optional_user),
):
    """Host control: mute every participant's microphone (server-side)."""
    meeting = require_host(db, code, acting_user)
    stream_api.mute_users(
        meeting.code, muted_by_id=host_stream_identity(db, meeting, acting_user)
    )


@router.post("/{code}/host/mute/{stream_user_id}", status_code=204)
def host_mute_one(
    code: str,
    stream_user_id: str,
    db: Session = Depends(get_db),
    acting_user: Optional[User] = Depends(get_optional_user),
):
    """Host control: mute a single participant."""
    meeting = require_host(db, code, acting_user)
    stream_api.mute_users(
        meeting.code,
        muted_by_id=host_stream_identity(db, meeting, acting_user),
        user_ids=[stream_user_id],
    )


@router.post("/{code}/host/remove/{stream_user_id}", status_code=204)
def host_remove_participant(
    code: str,
    stream_user_id: str,
    db: Session = Depends(get_db),
    acting_user: Optional[User] = Depends(get_optional_user),
):
    """Host control: remove a participant from the call (blocked from rejoining)."""
    require_host(db, code, acting_user)
    stream_api.block_user(code.replace(" ", ""), stream_user_id)


@router.post("/{code}/recording/start", status_code=204)
def host_start_recording(
    code: str,
    db: Session = Depends(get_db),
    acting_user: Optional[User] = Depends(get_optional_user),
):
    require_host(db, code, acting_user)
    stream_api.start_recording(code.replace(" ", ""))


@router.post("/{code}/recording/stop", status_code=204)
def host_stop_recording(
    code: str,
    db: Session = Depends(get_db),
    acting_user: Optional[User] = Depends(get_optional_user),
):
    require_host(db, code, acting_user)
    stream_api.stop_recording(code.replace(" ", ""))


@router.post("/{code}/end", response_model=MeetingOut)
def end_meeting(
    code: str,
    db: Session = Depends(get_db),
    acting_user: Optional[User] = Depends(get_optional_user),
):
    """Host control: end the meeting for everyone."""
    meeting = require_host(db, code, acting_user)
    now = utcnow()
    meeting.status = MeetingStatus.ENDED
    meeting.ended_at = now
    for participant in meeting.participants:
        if participant.left_at is None:
            participant.left_at = now
    db.commit()
    db.refresh(meeting)
    return serialize_meeting(meeting)
