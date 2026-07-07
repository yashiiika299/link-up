'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronRight, Video } from 'lucide-react';

import HomeActions from '@/components/HomeActions';
import { useMeetings } from '@/hooks/useMeetings';
import { formatMeetingId, Meeting } from '@/lib/api';
import { cn } from '@/lib/utils';

const statusBadge: Record<Meeting['status'], { label: string; cls: string }> = {
  live: { label: 'In progress', cls: 'bg-zoom-green/10 text-zoom-green' },
  waiting: { label: 'Not started', cls: 'bg-zoom-blue-light text-zoom-blue' },
  ended: { label: 'Ended', cls: 'bg-gray-100 text-zoom-sub' },
};

const Clock = () => {
  // Start as null and set the time only after mount, so the server-rendered
  // HTML and the first client render match (avoids React hydration errors).
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="flex h-44 flex-col items-center justify-center rounded-2xl bg-gradient-to-br from-zoom-blue to-[#2D8CFF] text-white">
      <h1 className="text-5xl font-semibold tracking-tight tabular-nums">
        {now
          ? now.toLocaleTimeString(undefined, {
              hour: '2-digit',
              minute: '2-digit',
            })
          : '--:--'}
      </h1>
      <p className="mt-1 text-sm text-white/85">
        {now ? now.toLocaleDateString(undefined, { dateStyle: 'full' }) : ' '}
      </p>
    </div>
  );
};

const UpcomingPanel = ({ meetings }: { meetings: Meeting[] }) => {
  const router = useRouter();
  const next = meetings.slice(0, 3);

  return (
    <div className="rounded-2xl border border-zoom-border">
      <div className="flex items-center justify-between px-5 py-3.5">
        <h2 className="text-sm font-semibold text-zoom-text">Upcoming meetings</h2>
        <Link
          href="/upcoming"
          className="flex items-center text-sm text-zoom-blue hover:underline"
        >
          View all <ChevronRight className="size-4" />
        </Link>
      </div>
      {next.length === 0 ? (
        <p className="px-5 pb-6 pt-2 text-sm text-zoom-sub">
          No upcoming meetings today. Enjoy your day!
        </p>
      ) : (
        <ul className="divide-y divide-zoom-border border-t border-zoom-border">
          {next.map((meeting) => (
            <li
              key={meeting.id}
              className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:gap-3"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-zoom-text">
                  {meeting.title}
                </p>
                <p className="truncate text-xs text-zoom-sub">
                  {new Date(meeting.scheduled_at!).toLocaleString(undefined, {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                  })}
                  {' · ID: '}
                  {formatMeetingId(meeting.code)}
                </p>
              </div>
              <button
                onClick={() => router.push(`/meeting/${meeting.code}`)}
                className="shrink-0 self-end rounded-md bg-zoom-blue px-4 py-1.5 text-sm font-medium text-white hover:bg-zoom-blue-hover sm:self-auto"
              >
                Start
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const RecentMeetings = ({ meetings }: { meetings: Meeting[] }) => {
  const router = useRouter();

  if (meetings.length === 0) return null;

  return (
    <section className="mt-12">
      <h2 className="mb-4 text-base font-semibold text-zoom-text">
        Recent meetings
      </h2>
      <div className="overflow-hidden rounded-2xl border border-zoom-border">
        <ul className="divide-y divide-zoom-border">
          {meetings.slice(0, 5).map((meeting) => {
            const badge = statusBadge[meeting.status];
            return (
              <li
                key={meeting.id}
                className="flex flex-col gap-3 px-5 py-3.5 hover:bg-zoom-bg sm:flex-row sm:items-center sm:gap-4"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-zoom-blue-light">
                    <Video className="size-5 text-zoom-blue" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-zoom-text">
                      {meeting.title}
                    </p>
                    <p className="truncate text-xs text-zoom-sub">
                      ID: {formatMeetingId(meeting.code)}
                    </p>
                    <p className="truncate text-xs text-zoom-sub">
                      {new Date(
                        meeting.started_at ?? meeting.scheduled_at ?? meeting.created_at,
                      ).toLocaleString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2 self-end sm:self-auto">
                  <span
                    className={cn(
                      'rounded-full px-2.5 py-0.5 text-xs font-medium',
                      badge.cls,
                    )}
                  >
                    {badge.label}
                  </span>
                  {meeting.status !== 'ended' && (
                    <button
                      onClick={() => router.push(`/meeting/${meeting.code}`)}
                      className="rounded-md border border-zoom-blue px-4 py-1.5 text-sm font-medium text-zoom-blue hover:bg-zoom-blue-light"
                    >
                      Join
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
};

const Home = () => {
  const upcoming = useMeetings('upcoming');
  const recent = useMeetings('recent');

  const refreshAll = () => {
    upcoming.refresh();
    recent.refresh();
  };

  return (
    <div className="mx-auto max-w-5xl">
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Quick actions — centered inside a card that balances the right column */}
        <div className="flex flex-col items-center justify-center gap-7 rounded-2xl border border-zoom-border bg-white p-8 shadow-sm">
          <div className="text-center">
            <h2 className="text-lg font-semibold text-zoom-text">
              Start or join a meeting
            </h2>
            <p className="mt-1 text-sm text-zoom-sub">
              Connect with your team in one click
            </p>
          </div>
          <HomeActions onMeetingsChanged={refreshAll} />
        </div>
        {/* Clock + upcoming */}
        <div className="flex flex-col gap-6">
          <Clock />
          <UpcomingPanel meetings={upcoming.meetings} />
        </div>
      </div>
      <RecentMeetings meetings={recent.meetings} />
    </div>
  );
};

export default Home;
