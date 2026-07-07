'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import ReactDatePicker from 'react-datepicker';
import {
  Calendar,
  Check,
  Copy,
  Loader2,
  MonitorUp,
  Plus,
  Video,
} from 'lucide-react';

import { api, ApiError, formatMeetingId, Meeting } from '@/lib/api';
import { useUser } from '@/poviders/UserProvider';
import { useToast } from '@/hooks/use-toast';
import { buildInvitation } from '@/lib/invitation';
import { cn } from '@/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';

const DURATIONS = [15, 30, 40, 45, 60, 90, 120];

/** Pull a 10-digit meeting ID out of raw digits, an invite link, or a room URL. */
export function parseMeetingInput(raw: string): string | null {
  const trimmed = raw.trim();
  const urlMatch = trimmed.match(/\/(?:j|meeting)\/(\d{10})/);
  if (urlMatch) return urlMatch[1];
  const digits = trimmed.replace(/\D/g, '');
  return digits.length === 10 ? digits : null;
}

const tileStyles =
  'flex size-[104px] items-center justify-center rounded-2xl shadow-sm transition-transform group-hover:scale-[1.03] group-active:scale-95';

const Tile = ({
  label,
  icon,
  color,
  onClick,
  busy,
}: {
  label: string;
  icon: React.ReactNode;
  color: string;
  onClick: () => void;
  busy?: boolean;
}) => (
  <button onClick={onClick} disabled={busy} className="group flex flex-col items-center gap-2.5">
    <span className={cn(tileStyles, color)}>
      {busy ? <Loader2 className="size-10 animate-spin text-white" /> : icon}
    </span>
    <span className="text-sm text-zoom-text">{label}</span>
  </button>
);

const HomeActions = ({ onMeetingsChanged }: { onMeetingsChanged?: () => void }) => {
  const router = useRouter();
  const { user } = useUser();
  const { toast } = useToast();

  const [modal, setModal] = useState<'join' | 'schedule' | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Join form
  const [joinInput, setJoinInput] = useState('');
  const [displayName, setDisplayName] = useState('');

  // Schedule form
  const [topic, setTopic] = useState('');
  const [description, setDescription] = useState('');
  const [when, setWhen] = useState<Date>(new Date(Date.now() + 30 * 60 * 1000));
  const [duration, setDuration] = useState(40);
  const [scheduled, setScheduled] = useState<Meeting | null>(null);

  const startInstantMeeting = async () => {
    setIsStarting(true);
    try {
      const meeting = await api.createMeeting({ type: 'instant' });
      toast({ title: 'Meeting created', description: `Meeting ID: ${formatMeetingId(meeting.code)}` });
      router.push(`/meeting/${meeting.code}`);
    } catch (err) {
      toast({
        title: 'Failed to create meeting',
        description: err instanceof Error ? err.message : undefined,
        variant: 'destructive',
      });
      setIsStarting(false);
    }
  };

  const joinMeeting = async () => {
    const code = parseMeetingInput(joinInput);
    if (!code) {
      toast({ title: 'Enter a valid meeting ID or invite link', variant: 'destructive' });
      return;
    }
    setIsSubmitting(true);
    try {
      const meeting = await api.getMeeting(code); // validate existence first
      if (meeting.status === 'ended' && meeting.type !== 'personal') {
        toast({ title: 'This meeting has already ended', variant: 'destructive' });
        return;
      }
      const name = displayName.trim() || user?.full_name || '';
      router.push(`/meeting/${code}?name=${encodeURIComponent(name)}`);
    } catch (err) {
      toast({
        title: err instanceof ApiError && err.status === 404 ? 'Meeting not found' : 'Could not join',
        description: err instanceof Error ? err.message : undefined,
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const scheduleMeeting = async () => {
    if (!topic.trim()) {
      toast({ title: 'Please enter a topic', variant: 'destructive' });
      return;
    }
    setIsSubmitting(true);
    try {
      const meeting = await api.createMeeting({
        type: 'scheduled',
        title: topic.trim(),
        description: description.trim() || undefined,
        scheduled_at: when.toISOString(),
        duration_minutes: duration,
      });
      setScheduled(meeting);
      onMeetingsChanged?.();
    } catch (err) {
      toast({
        title: 'Failed to schedule meeting',
        description: err instanceof Error ? err.message : undefined,
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const closeSchedule = () => {
    setModal(null);
    setScheduled(null);
    setTopic('');
    setDescription('');
    setDuration(40);
  };

  const copyInvitation = (meeting: Meeting) => {
    navigator.clipboard.writeText(buildInvitation(meeting));
    toast({ title: 'Invitation copied to clipboard' });
  };

  const labelCls = 'mb-1.5 block text-sm font-medium text-zoom-text';
  const inputCls =
    'border-zoom-border bg-white text-zoom-text focus-visible:ring-1 focus-visible:ring-zoom-blue focus-visible:ring-offset-0';

  return (
    <>
      <div className="grid w-fit grid-cols-2 gap-x-10 gap-y-7">
        <Tile
          label="New Meeting"
          color="bg-gradient-to-b from-zoom-orange to-zoom-orange-deep"
          icon={<Video className="size-11 text-white" fill="white" />}
          onClick={startInstantMeeting}
          busy={isStarting}
        />
        <Tile
          label="Join"
          color="bg-zoom-blue"
          icon={<Plus className="size-11 text-white" strokeWidth={2.5} />}
          onClick={() => setModal('join')}
        />
        <Tile
          label="Schedule"
          color="bg-zoom-blue"
          icon={<Calendar className="size-10 text-white" />}
          onClick={() => setModal('schedule')}
        />
        <Tile
          label="Share Screen"
          color="bg-zoom-blue"
          icon={<MonitorUp className="size-10 text-white" />}
          onClick={() => setModal('join')}
        />
      </div>

      {/* ---------- Join Meeting ---------- */}
      <Dialog open={modal === 'join'} onOpenChange={(open) => !open && setModal(null)}>
        <DialogContent
          aria-describedby={undefined}
          className="max-w-[400px] rounded-xl bg-white text-zoom-text"
        >
          <DialogHeader>
            <DialogTitle className="text-xl">Join Meeting</DialogTitle>
          </DialogHeader>
          <div>
            <label className={labelCls}>Meeting ID or invite link</label>
            <Input
              autoFocus
              placeholder="Enter Meeting ID or invite link"
              value={joinInput}
              onChange={(e) => setJoinInput(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Your name</label>
            <Input
              placeholder={user?.full_name ?? 'Your name'}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className={inputCls}
            />
          </div>
          <div className="mt-2 flex justify-end gap-2">
            <Button
              variant="outline"
              className="border-zoom-border text-zoom-text hover:bg-zoom-bg"
              onClick={() => setModal(null)}
            >
              Cancel
            </Button>
            <Button
              className="bg-zoom-blue text-white hover:bg-zoom-blue-hover"
              disabled={!parseMeetingInput(joinInput) || isSubmitting}
              onClick={joinMeeting}
            >
              {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : 'Join'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ---------- Schedule Meeting ---------- */}
      <Dialog open={modal === 'schedule'} onOpenChange={(open) => !open && closeSchedule()}>
        <DialogContent
          aria-describedby={undefined}
          className="max-w-[440px] rounded-xl bg-white text-zoom-text"
        >
          {!scheduled ? (
            <>
              <DialogHeader>
                <DialogTitle className="text-xl">Schedule Meeting</DialogTitle>
              </DialogHeader>
              <div>
                <label className={labelCls}>Topic</label>
                <Input
                  autoFocus
                  placeholder="My Meeting"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Description (optional)</label>
                <Textarea
                  placeholder="Add a meeting agenda"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className={cn(inputCls, 'resize-none')}
                />
              </div>
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className={labelCls}>When</label>
                  <ReactDatePicker
                    selected={when}
                    onChange={(date) => date && setWhen(date)}
                    showTimeSelect
                    timeIntervals={15}
                    minDate={new Date()}
                    dateFormat="MMM d, yyyy h:mm aa"
                    className="h-10 w-full rounded-md border border-zoom-border px-3 text-sm focus:outline-none focus:ring-1 focus:ring-zoom-blue"
                  />
                </div>
                <div>
                  <label className={labelCls}>Duration</label>
                  <select
                    value={duration}
                    onChange={(e) => setDuration(Number(e.target.value))}
                    className="h-10 rounded-md border border-zoom-border bg-white px-2 text-sm focus:outline-none focus:ring-1 focus:ring-zoom-blue"
                  >
                    {DURATIONS.map((min) => (
                      <option key={min} value={min}>
                        {min} min
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="mt-2 flex justify-end gap-2">
                <Button
                  variant="outline"
                  className="border-zoom-border text-zoom-text hover:bg-zoom-bg"
                  onClick={closeSchedule}
                >
                  Cancel
                </Button>
                <Button
                  className="bg-zoom-blue text-white hover:bg-zoom-blue-hover"
                  disabled={isSubmitting}
                  onClick={scheduleMeeting}
                >
                  {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : 'Save'}
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-col items-center gap-3 py-2 text-center">
                <span className="flex size-14 items-center justify-center rounded-full bg-zoom-green/10">
                  <Check className="size-8 text-zoom-green" />
                </span>
                <DialogTitle className="text-xl">Meeting Scheduled</DialogTitle>
                <div className="w-full rounded-lg bg-zoom-bg p-4 text-left text-sm">
                  <p className="font-semibold">{scheduled.title}</p>
                  <p className="mt-1 text-zoom-sub">
                    {new Date(scheduled.scheduled_at!).toLocaleString(undefined, {
                      dateStyle: 'full',
                      timeStyle: 'short',
                    })}
                  </p>
                  <p className="mt-1 text-zoom-sub">
                    Meeting ID: {formatMeetingId(scheduled.code)}
                  </p>
                </div>
                <Button
                  className="w-full bg-zoom-blue text-white hover:bg-zoom-blue-hover"
                  onClick={() => copyInvitation(scheduled)}
                >
                  <Copy className="mr-2 size-4" /> Copy Invitation
                </Button>
                <Button
                  variant="outline"
                  className="w-full border-zoom-border text-zoom-text hover:bg-zoom-bg"
                  onClick={closeSchedule}
                >
                  Done
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

export default HomeActions;
