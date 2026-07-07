"""Seed the SQLite database with the default user and sample meetings.

Run from backend/:  python -m app.seed
"""

from datetime import datetime, timedelta, timezone

from .database import Base, SessionLocal, engine
from .models import (
    Meeting,
    MeetingStatus,
    MeetingType,
    Participant,
    ParticipantRole,
    User,
)
from .utils import generate_meeting_code


def seed():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    if db.query(User).first():
        print("Database already seeded — skipping.")
        db.close()
        return

    now = datetime.now(timezone.utc).replace(tzinfo=None)

    user = User(
        username="mohit",
        full_name="Mohit Yadav",
        email="mohit.yadav@upgradsot.com",
        avatar_url=None,
        personal_meeting_id="8329041752",
    )
    db.add(user)
    db.flush()

    personal_room = Meeting(
        code=user.personal_meeting_id,
        title=f"{user.full_name}'s Personal Meeting Room",
        type=MeetingType.PERSONAL,
        host_id=user.id,
    )
    db.add(personal_room)

    upcoming = [
        ("Weekly Product Sync", "Roadmap review and sprint planning", now + timedelta(hours=3), 60),
        ("Design Review — Dashboard v2", "Walkthrough of the new dashboard mocks", now + timedelta(days=1, hours=2), 45),
        ("1:1 with Manager", None, now + timedelta(days=2, hours=5), 30),
        ("All Hands", "Quarterly company update", now + timedelta(days=5), 90),
    ]
    for title, description, when, duration in upcoming:
        db.add(
            Meeting(
                code=generate_meeting_code(db),
                title=title,
                description=description,
                type=MeetingType.SCHEDULED,
                host_id=user.id,
                scheduled_at=when,
                duration_minutes=duration,
            )
        )
        db.flush()

    previous = [
        ("Backend Architecture Discussion", "FastAPI vs Django for the new service", now - timedelta(days=1, hours=4), 55),
        ("Interview — SDE Candidate", None, now - timedelta(days=2), 60),
        ("Sprint Retrospective", "What went well, what didn't", now - timedelta(days=4), 45),
    ]
    for title, description, started, minutes in previous:
        meeting = Meeting(
            code=generate_meeting_code(db),
            title=title,
            description=description,
            type=MeetingType.SCHEDULED,
            status=MeetingStatus.ENDED,
            host_id=user.id,
            scheduled_at=started,
            duration_minutes=minutes,
            started_at=started,
            ended_at=started + timedelta(minutes=minutes),
        )
        db.add(meeting)
        db.flush()
        db.add_all(
            [
                Participant(
                    meeting_id=meeting.id,
                    user_id=user.id,
                    display_name=user.full_name,
                    role=ParticipantRole.HOST,
                    joined_at=started,
                    left_at=meeting.ended_at,
                ),
                Participant(
                    meeting_id=meeting.id,
                    display_name="Guest User",
                    joined_at=started + timedelta(minutes=2),
                    left_at=meeting.ended_at,
                ),
            ]
        )

    db.commit()
    db.close()
    print("Seeded default user + sample meetings.")


if __name__ == "__main__":
    seed()
