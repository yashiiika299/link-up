'use client';

import { useState } from 'react';
import {
  hasAudio,
  hasVideo,
  useCallStateHooks,
} from '@stream-io/video-react-sdk';
import {
  Loader2,
  Mic,
  MicOff,
  UserX,
  Video,
  VideoOff,
  X,
} from 'lucide-react';

import { api, Meeting } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';

interface ParticipantsPanelProps {
  meeting: Meeting;
  isHost: boolean;
  onClose: () => void;
}

/** Zoom-style participants list with working host controls (mute one,
 * remove, mute all) — actions are executed server-side via FastAPI. */
const ParticipantsPanel = ({ meeting, isHost, onClose }: ParticipantsPanelProps) => {
  const { toast } = useToast();
  const { useParticipants } = useCallStateHooks();
  const participants = useParticipants();
  const [busy, setBusy] = useState<string | null>(null);

  const run = async (key: string, action: () => Promise<void>, okMsg: string) => {
    setBusy(key);
    try {
      await action();
      toast({ title: okMsg });
    } catch (err) {
      toast({
        title: 'Action failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'destructive',
      });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex h-full w-full flex-col rounded-xl bg-zoom-panel text-white">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <h2 className="text-sm font-semibold">
          Participants ({participants.length})
        </h2>
        <button onClick={onClose} aria-label="Close participants" className="rounded p-1 hover:bg-white/10">
          <X className="size-4" />
        </button>
      </div>

      <ul className="flex-1 overflow-y-auto px-2 py-2">
        {participants.map((participant) => {
          const micOn = hasAudio(participant);
          const camOn = hasVideo(participant);
          const isParticipantHost = participant.userId.startsWith('host-');
          const initials = (participant.name || participant.userId)
            .split(' ')
            .map((part) => part[0])
            .slice(0, 2)
            .join('')
            .toUpperCase();

          return (
            <li
              key={participant.sessionId}
              className="group flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-white/5"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-zoom-blue text-xs font-semibold">
                {initials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm">
                  {participant.name || 'Guest'}
                  {participant.isLocalParticipant && ' (You)'}
                </p>
                {isParticipantHost && (
                  <p className="text-[11px] text-gray-400">Host</p>
                )}
              </div>

              {/* Host actions for other participants */}
              {isHost && !participant.isLocalParticipant && (
                <div className="hidden items-center gap-1 group-hover:flex">
                  {micOn && (
                    <button
                      title="Mute participant"
                      onClick={() =>
                        run(
                          `mute-${participant.sessionId}`,
                          () => api.muteParticipant(meeting.code, participant.userId),
                          `Muted ${participant.name || 'participant'}`,
                        )
                      }
                      className="rounded p-1.5 hover:bg-white/10"
                    >
                      {busy === `mute-${participant.sessionId}` ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <MicOff className="size-4" />
                      )}
                    </button>
                  )}
                  <button
                    title="Remove from meeting"
                    onClick={() =>
                      run(
                        `remove-${participant.sessionId}`,
                        () => api.removeParticipant(meeting.code, participant.userId),
                        `Removed ${participant.name || 'participant'}`,
                      )
                    }
                    className="rounded p-1.5 text-zoom-red hover:bg-white/10"
                  >
                    {busy === `remove-${participant.sessionId}` ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <UserX className="size-4" />
                    )}
                  </button>
                </div>
              )}

              <span className="flex items-center gap-1.5 text-gray-300">
                {micOn ? (
                  <Mic className="size-4" />
                ) : (
                  <MicOff className="size-4 text-zoom-red" />
                )}
                {camOn ? (
                  <Video className="size-4" />
                ) : (
                  <VideoOff className="size-4 text-zoom-red" />
                )}
              </span>
            </li>
          );
        })}
      </ul>

      {isHost && (
        <div className="border-t border-white/10 p-3">
          <button
            onClick={() =>
              run('mute-all', () => api.muteAll(meeting.code), 'Muted all participants')
            }
            className="w-full rounded-md border border-white/25 py-2 text-sm font-medium hover:bg-white/10"
          >
            {busy === 'mute-all' ? (
              <Loader2 className="mx-auto size-4 animate-spin" />
            ) : (
              'Mute All'
            )}
          </button>
        </div>
      )}
    </div>
  );
};

export default ParticipantsPanel;
