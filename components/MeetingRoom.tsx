'use client';

import { useEffect, useRef, useState } from 'react';
import {
  CallingState,
  PaginatedGridLayout,
  SpeakerLayout,
  useCall,
  useCallStateHooks,
} from '@stream-io/video-react-sdk';
import {
  Check,
  Circle,
  Copy,
  Grid3X3,
  Info,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  MoreHorizontal,
  PhoneOff,
  Radio,
  Shield,
  Users,
  Video,
  VideoOff,
} from 'lucide-react';

import ChatPanel, { ChatMessage } from './ChatPanel';
import ParticipantsPanel from './ParticipantsPanel';
import { api, formatMeetingId, Meeting, Participant } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';

type LayoutMode = 'speaker' | 'gallery';
type SidePanel = 'participants' | 'chat' | null;

interface MeetingRoomProps {
  meeting: Meeting;
  participant: Participant;
  onLeave: () => void;
  onEnd: () => void;
}

const ControlButton = ({
  label,
  onClick,
  children,
  active = false,
  className,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  active?: boolean;
  className?: string;
}) => (
  <button
    onClick={onClick}
    className={cn('zoom-control', active && 'bg-white/10', className)}
  >
    {children}
    <span className="zoom-control-label">{label}</span>
  </button>
);

const MeetingRoom = ({ meeting, participant, onLeave, onEnd }: MeetingRoomProps) => {
  const call = useCall();
  const { toast } = useToast();
  const [layout, setLayout] = useState<LayoutMode>('speaker');
  const [panel, setPanel] = useState<SidePanel>(null);
  const [copied, setCopied] = useState(false);
  const [recordingBusy, setRecordingBusy] = useState(false);

  // ---- In-meeting chat over Stream custom events ----
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [unread, setUnread] = useState(0);
  const seenMessageIds = useRef(new Set<string>());
  const panelRef = useRef<SidePanel>(null);
  panelRef.current = panel;

  useEffect(() => {
    if (!call) return;
    const unsubscribe = call.on('custom', (event) => {
      const data = event.custom as (ChatMessage & { kind?: string }) | undefined;
      if (data?.kind !== 'chat' || seenMessageIds.current.has(data.id)) return;
      seenMessageIds.current.add(data.id);
      setMessages((prev) => [...prev, { ...data, mine: false }]);
      if (panelRef.current !== 'chat') setUnread((count) => count + 1);
    });
    return unsubscribe;
  }, [call]);

  const sendChatMessage = (text: string) => {
    if (!call) return;
    const message: ChatMessage = {
      id: `${participant.id}-${Date.now()}`,
      sender: participant.display_name,
      text,
      at: Date.now(),
    };
    seenMessageIds.current.add(message.id);
    setMessages((prev) => [...prev, { ...message, mine: true }]);
    call
      .sendCustomEvent({ kind: 'chat', ...message })
      .catch(() => toast({ title: 'Message failed to send', variant: 'destructive' }));
  };

  const {
    useCallCallingState,
    useParticipantCount,
    useMicrophoneState,
    useCameraState,
    useScreenShareState,
    useIsCallRecordingInProgress,
  } = useCallStateHooks();

  const callingState = useCallCallingState();
  const participantCount = useParticipantCount();
  const { microphone, isMute: isMicMuted } = useMicrophoneState();
  const { camera, isMute: isCamOff } = useCameraState();
  const { screenShare, isMute: isNotSharing } = useScreenShareState();
  const isRecording = useIsCallRecordingInProgress();

  const isHost = participant.role === 'host';

  // Kicked by the host, or the host ended the meeting for all → exit cleanly
  useEffect(() => {
    if (callingState === CallingState.LEFT) onLeave();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [callingState]);

  if (callingState !== CallingState.JOINED) {
    return (
      <div className="flex h-screen w-full flex-col items-center justify-center gap-3 bg-zoom-darker text-white">
        <Loader2 className="size-9 animate-spin text-zoom-blue" />
        <p className="text-sm text-gray-400">Connecting to the meeting…</p>
      </div>
    );
  }

  const copyInviteLink = () => {
    navigator.clipboard.writeText(meeting.invite_link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const toggleRecording = async () => {
    if (!isHost) {
      toast({ title: 'Only the host can record the meeting' });
      return;
    }
    setRecordingBusy(true);
    try {
      if (isRecording) {
        await api.stopRecording(meeting.code);
        toast({ title: 'Recording stopped', description: 'It will appear on the Recordings page after processing.' });
      } else {
        await api.startRecording(meeting.code);
        toast({ title: 'Recording started' });
      }
    } catch (err) {
      toast({
        title: 'Recording action failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'destructive',
      });
    } finally {
      setRecordingBusy(false);
    }
  };

  const openPanel = (which: Exclude<SidePanel, null>) => {
    setPanel((current) => (current === which ? null : which));
    if (which === 'chat') setUnread(0);
  };

  return (
    <section className="relative flex h-screen w-full flex-col overflow-hidden bg-zoom-dark text-white">
      {/* Top bar — meeting info + REC (left), view switcher (right) */}
      <div className="flex items-center justify-between px-2 py-2 sm:px-4">
        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger className="flex items-center gap-2 rounded-md bg-black/30 px-3 py-1.5 text-sm hover:bg-black/50">
              <Shield className="size-4 text-zoom-green" />
              <Info className="size-3.5 text-gray-300" />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="start"
              className="w-80 border-zoom-panel bg-zoom-panel text-white"
            >
              <div className="space-y-2 p-3 text-sm">
                <p className="font-semibold">{meeting.title}</p>
                <p className="text-gray-300">
                  Meeting ID:{' '}
                  <span className="font-medium text-white">
                    {formatMeetingId(meeting.code)}
                  </span>
                </p>
                <p className="text-gray-300">
                  Host:{' '}
                  <span className="font-medium text-white">
                    {meeting.host.full_name}
                  </span>
                </p>
                <p className="break-all text-gray-300">
                  Invite Link:{' '}
                  <span className="text-zoom-blue">{meeting.invite_link}</span>
                </p>
                <button
                  onClick={copyInviteLink}
                  className="mt-1 flex items-center gap-1.5 rounded-md bg-zoom-blue px-3 py-1.5 text-xs font-medium hover:bg-zoom-blue-hover"
                >
                  {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                  {copied ? 'Copied' : 'Copy Link'}
                </button>
              </div>
            </DropdownMenuContent>
          </DropdownMenu>

          {isRecording && (
            <span className="flex items-center gap-1.5 rounded-md bg-black/30 px-3 py-1.5 text-xs font-medium">
              <Circle className="size-2.5 animate-pulse fill-zoom-red text-zoom-red" />
              REC
            </span>
          )}
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger className="flex items-center gap-2 rounded-md bg-black/30 px-3 py-1.5 text-sm hover:bg-black/50">
            <Grid3X3 className="size-4" /> View
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="border-zoom-panel bg-zoom-panel text-white"
          >
            {(['speaker', 'gallery'] as const).map((mode) => (
              <DropdownMenuItem
                key={mode}
                onClick={() => setLayout(mode)}
                className={cn('capitalize', layout === mode && 'text-zoom-blue')}
              >
                {mode === 'speaker' ? 'Speaker View' : 'Gallery View'}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Video area */}
      <div className="relative flex flex-1 items-stretch justify-center overflow-hidden px-2 sm:px-4">
        <div className="flex size-full items-center justify-center">
          {layout === 'speaker' ? (
            <SpeakerLayout participantsBarPosition="bottom" />
          ) : (
            <PaginatedGridLayout />
          )}
        </div>
        {panel && (
          /* Full-screen overlay on phones, docked side panel from sm up */
          <div className="absolute inset-x-2 inset-y-2 z-20 sm:static sm:inset-auto sm:z-auto sm:ml-3 sm:w-full sm:max-w-[340px] sm:shrink-0 sm:py-2">
            {panel === 'participants' ? (
              <ParticipantsPanel
                meeting={meeting}
                isHost={isHost}
                onClose={() => setPanel(null)}
              />
            ) : (
              <ChatPanel
                messages={messages}
                onSend={sendChatMessage}
                onClose={() => setPanel(null)}
              />
            )}
          </div>
        )}
      </div>

      {/* Bottom toolbar — Zoom order: Mute, Video, Participants, Chat, Share, Record, Leave.
          On phones, Share/Record/End-for-All collapse into a More menu. */}
      <div className="flex items-center justify-between gap-1 bg-zoom-darker px-1.5 py-1.5 sm:px-3">
        <div className="flex items-center gap-0.5 sm:gap-1">
          <ControlButton
            label={isMicMuted ? 'Unmute' : 'Mute'}
            onClick={() => microphone.toggle()}
          >
            {isMicMuted ? (
              <MicOff className="size-5 text-zoom-red" />
            ) : (
              <Mic className="size-5" />
            )}
          </ControlButton>
          <ControlButton
            label={isCamOff ? 'Start Video' : 'Stop Video'}
            onClick={() => camera.toggle()}
          >
            {isCamOff ? (
              <VideoOff className="size-5 text-zoom-red" />
            ) : (
              <Video className="size-5" />
            )}
          </ControlButton>
        </div>

        <div className="flex items-center gap-0.5 sm:gap-1">
          <ControlButton
            label="Participants"
            active={panel === 'participants'}
            onClick={() => openPanel('participants')}
          >
            <span className="relative">
              <Users className="size-5" />
              <span className="absolute -right-2.5 -top-1.5 rounded-full bg-zoom-blue px-1 text-[10px] leading-4">
                {participantCount}
              </span>
            </span>
          </ControlButton>
          <ControlButton
            label="Chat"
            active={panel === 'chat'}
            onClick={() => openPanel('chat')}
          >
            <span className="relative">
              <MessageSquare className="size-5" />
              {unread > 0 && (
                <span className="absolute -right-2.5 -top-1.5 rounded-full bg-zoom-red px-1 text-[10px] leading-4">
                  {unread}
                </span>
              )}
            </span>
          </ControlButton>
          <ControlButton
            label={isNotSharing ? 'Share Screen' : 'Stop Share'}
            active={!isNotSharing}
            onClick={() => screenShare.toggle()}
            className="!hidden md:!flex"
          >
            <MonitorUp
              className={cn('size-5', !isNotSharing && 'text-zoom-green')}
            />
          </ControlButton>
          <ControlButton
            label={isRecording ? 'Stop Rec' : 'Record'}
            active={isRecording}
            onClick={toggleRecording}
            className="!hidden md:!flex"
          >
            {recordingBusy ? (
              <Loader2 className="size-5 animate-spin" />
            ) : (
              <Radio className={cn('size-5', isRecording && 'text-zoom-red')} />
            )}
          </ControlButton>

          {/* More — phone-only home for the collapsed controls */}
          <DropdownMenu>
            <DropdownMenuTrigger className="zoom-control md:!hidden">
              <MoreHorizontal className="size-5" />
              <span className="zoom-control-label">More</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              side="top"
              className="border-zoom-panel bg-zoom-panel text-white"
            >
              <DropdownMenuItem onClick={() => screenShare.toggle()}>
                <MonitorUp className="mr-2 size-4" />
                {isNotSharing ? 'Share Screen' : 'Stop Share'}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={toggleRecording}>
                <Radio className={cn('mr-2 size-4', isRecording && 'text-zoom-red')} />
                {isRecording ? 'Stop Recording' : 'Record'}
              </DropdownMenuItem>
              {isHost && meeting.type !== 'personal' && (
                <DropdownMenuItem onClick={onEnd} className="text-zoom-red">
                  End Meeting for All
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {isHost && meeting.type !== 'personal' && (
            <button
              onClick={onEnd}
              className="hidden rounded-lg border border-zoom-red px-4 py-2 text-sm font-medium text-zoom-red hover:bg-zoom-red hover:text-white md:block"
            >
              End for All
            </button>
          )}
          {/* Compact red circle on phones; full text button from sm up */}
          <button
            onClick={onLeave}
            aria-label="Leave meeting"
            className="flex size-11 items-center justify-center rounded-full bg-zoom-red text-white hover:bg-zoom-red-hover sm:h-auto sm:w-auto sm:rounded-lg sm:px-5 sm:py-2 sm:text-sm sm:font-semibold"
          >
            <PhoneOff className="size-5 sm:hidden" />
            <span className="hidden sm:inline">Leave</span>
          </button>
        </div>
      </div>
    </section>
  );
};

export default MeetingRoom;
