'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Calendar, Copy, Loader2, Trash2 } from 'lucide-react';

import { useMeetings } from '@/hooks/useMeetings';
import { api, formatMeetingId, Meeting } from '@/lib/api';
import { buildInvitation } from '@/lib/invitation';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

const tabs = [
  { label: 'Upcoming', route: '/upcoming' },
  { label: 'Previous', route: '/previous' },
];

const MeetingsView = ({ type }: { type: 'upcoming' | 'previous' }) => {
  const router = useRouter();
  const { toast } = useToast();
  const { meetings, isLoading, error, refresh } = useMeetings(type);

  const copyInvitation = (meeting: Meeting) => {
    navigator.clipboard.writeText(buildInvitation(meeting));
    toast({ title: 'Invitation copied to clipboard' });
  };

  const deleteMeeting = async (meeting: Meeting) => {
    try {
      await api.deleteMeeting(meeting.code);
      toast({ title: 'Meeting deleted' });
      refresh();
    } catch (err) {
      toast({
        title: 'Failed to delete meeting',
        description: err instanceof Error ? err.message : undefined,
        variant: 'destructive',
      });
    }
  };

  return (
    <section>
      <h1 className="text-2xl font-semibold text-zoom-text">Meetings</h1>

      <div className="mt-5 flex gap-6 border-b border-zoom-border">
        {tabs.map((tab) => (
          <Link
            key={tab.route}
            href={tab.route}
            className={cn(
              'border-b-2 border-transparent pb-2.5 text-sm text-zoom-sub hover:text-zoom-text',
              tab.label.toLowerCase() === type &&
                'border-zoom-blue font-semibold text-zoom-blue',
            )}
          >
            {tab.label}
          </Link>
        ))}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-24">
          <Loader2 className="size-8 animate-spin text-zoom-blue" />
        </div>
      ) : error ? (
        <p className="py-16 text-center text-sm text-zoom-red">{error}</p>
      ) : meetings.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-24 text-center">
          <span className="flex size-16 items-center justify-center rounded-full bg-zoom-bg">
            <Calendar className="size-8 text-zoom-sub" />
          </span>
          <p className="text-sm text-zoom-sub">
            {type === 'upcoming'
              ? 'You do not have any upcoming meetings.'
              : 'No previous meetings.'}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-zoom-border">
          {meetings.map((meeting) => (
            <li
              key={meeting.id}
              className="group flex flex-col gap-3 py-5 sm:flex-row sm:items-center"
            >
              <div className="w-44 shrink-0 text-sm text-zoom-sub">
                {meeting.scheduled_at ? (
                  <>
                    <p className="font-medium text-zoom-text">
                      {new Date(meeting.scheduled_at).toLocaleDateString(undefined, {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </p>
                    <p>
                      {new Date(meeting.scheduled_at).toLocaleTimeString(undefined, {
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                      {' · '}
                      {meeting.duration_minutes} min
                    </p>
                  </>
                ) : (
                  <p className="font-medium text-zoom-text">Instant meeting</p>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-zoom-text">
                  {meeting.title}
                </p>
                <p className="text-xs text-zoom-sub">
                  Meeting ID: {formatMeetingId(meeting.code)}
                  {type === 'previous' &&
                    meeting.participant_count > 0 &&
                    ` · ${meeting.participant_count} participant${meeting.participant_count > 1 ? 's' : ''}`}
                </p>
              </div>
              <div className="flex items-center gap-2 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100">
                {type === 'upcoming' ? (
                  <>
                    <button
                      onClick={() => router.push(`/meeting/${meeting.code}`)}
                      className="rounded-md bg-zoom-blue px-4 py-1.5 text-sm font-medium text-white hover:bg-zoom-blue-hover"
                    >
                      Start
                    </button>
                    <button
                      onClick={() => copyInvitation(meeting)}
                      className="flex items-center gap-1.5 rounded-md border border-zoom-border px-3 py-1.5 text-sm text-zoom-text hover:border-zoom-blue hover:text-zoom-blue"
                    >
                      <Copy className="size-3.5" /> Copy Invitation
                    </button>
                    <button
                      onClick={() => deleteMeeting(meeting)}
                      aria-label="Delete meeting"
                      className="rounded-md border border-zoom-border p-2 text-zoom-sub hover:border-zoom-red hover:text-zoom-red"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </>
                ) : (
                  <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-zoom-sub">
                    Ended
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default MeetingsView;
