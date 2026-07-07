'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Call,
  StreamCall,
  StreamTheme,
  StreamVideo,
  StreamVideoClient,
} from '@stream-io/video-react-sdk';
import { AlertTriangle, VideoOff } from 'lucide-react';

import Loader from '@/components/Loader';
import MeetingRoom from '@/components/MeetingRoom';
import Prejoin from '@/components/Prejoin';
import { api, ApiError, Meeting, Participant } from '@/lib/api';
import { useUser } from '@/poviders/UserProvider';
import { useToast } from '@/hooks/use-toast';

type Phase = 'loading' | 'not-found' | 'ended' | 'prejoin' | 'room' | 'no-video';

const StatusCard = ({
  icon,
  title,
  body,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
}) => {
  const router = useRouter();
  return (
    <div className="flex h-screen w-full items-center justify-center bg-zoom-darker px-4">
      <div className="flex max-w-md flex-col items-center gap-4 rounded-2xl bg-zoom-panel p-10 text-center text-white">
        {icon}
        <h1 className="text-xl font-semibold">{title}</h1>
        <p className="text-sm text-gray-400">{body}</p>
        <button
          onClick={() => router.push('/')}
          className="mt-2 rounded-md bg-zoom-blue px-6 py-2 text-sm font-medium hover:bg-zoom-blue-hover"
        >
          Back to Home
        </button>
      </div>
    </div>
  );
};

const MeetingPage = ({ params: { id } }: { params: { id: string } }) => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useUser();
  const { toast } = useToast();

  const [phase, setPhase] = useState<Phase>('loading');
  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [participant, setParticipant] = useState<Participant | null>(null);
  const [isJoining, setIsJoining] = useState(false);

  const clientRef = useRef<StreamVideoClient | null>(null);
  const callRef = useRef<Call | null>(null);

  // Validate the meeting against the backend before showing anything
  useEffect(() => {
    api
      .getMeeting(id)
      .then((data) => {
        setMeeting(data);
        setPhase(
          data.status === 'ended' && data.type !== 'personal' ? 'ended' : 'prejoin',
        );
      })
      .catch((err) => {
        setPhase(err instanceof ApiError && err.status === 404 ? 'not-found' : 'not-found');
      });
  }, [id]);

  // Tear down the Stream connection when the page unmounts
  useEffect(() => {
    return () => {
      callRef.current?.leave().catch(() => {});
      clientRef.current?.disconnectUser().catch(() => {});
    };
  }, []);

  const handleJoin = async (
    name: string,
    opts: { micOn: boolean; camOn: boolean },
  ) => {
    if (!meeting) return;
    setIsJoining(true);
    try {
      // 1. Register the participant in our database (FastAPI)
      const joined = await api.joinMeeting(meeting.code, name);
      setParticipant(joined.participant);
      setMeeting(joined.meeting);

      // 2. Get a Stream token from the backend (secret never reaches the browser).
      // The identity is unique per join session (host-<id> / guest-<id>), so
      // two tabs never collide as the same call participant.
      const identity = joined.stream_user_id;

      let tokenData;
      try {
        tokenData = await api.getStreamToken(identity);
      } catch (err) {
        if (err instanceof ApiError && err.status === 503) {
          setPhase('no-video');
          return;
        }
        throw err;
      }

      // 3. Connect to Stream and join the call room
      const client = new StreamVideoClient({
        apiKey: tokenData.api_key,
        user: { id: identity, name },
        token: tokenData.token,
      });
      clientRef.current = client;

      const call = client.call('default', meeting.code);
      callRef.current = call;
      if (!opts.camOn) await call.camera.disable();
      if (!opts.micOn) await call.microphone.disable();
      await call.join({ create: true });

      setPhase('room');
    } catch (err) {
      toast({
        title: 'Failed to join meeting',
        description: err instanceof Error ? err.message : undefined,
        variant: 'destructive',
      });
    } finally {
      setIsJoining(false);
    }
  };

  const handleLeave = async () => {
    try {
      await callRef.current?.leave();
    } catch {
      /* already left */
    }
    if (meeting && participant) {
      api.leaveMeeting(meeting.code, participant.id).catch(() => {});
    }
    router.push('/');
  };

  const handleEnd = async () => {
    try {
      await callRef.current?.endCall();
    } catch {
      /* call may already be over */
    }
    if (meeting) {
      await api.endMeeting(meeting.code).catch(() => {});
    }
    toast({ title: 'Meeting ended for all participants' });
    router.push('/');
  };

  if (phase === 'loading') return <Loader dark />;

  if (phase === 'not-found')
    return (
      <StatusCard
        icon={<AlertTriangle className="size-12 text-zoom-red" />}
        title="This meeting ID is not valid"
        body="Check your meeting ID or invite link and try again."
      />
    );

  if (phase === 'ended')
    return (
      <StatusCard
        icon={<VideoOff className="size-12 text-zoom-red" />}
        title="This meeting has ended"
        body="The host has ended this meeting. You can start a new one from the dashboard."
      />
    );

  if (phase === 'no-video')
    return (
      <StatusCard
        icon={<VideoOff className="size-12 text-zoom-blue" />}
        title="Video service not configured"
        body="You joined the meeting, but live video needs Stream API keys. Add STREAM_API_KEY and STREAM_API_SECRET to backend/.env and restart the API."
      />
    );

  if (phase === 'prejoin' && meeting)
    return (
      <Prejoin
        meeting={meeting}
        defaultName={searchParams.get('name') || user?.full_name || ''}
        isJoining={isJoining}
        onJoin={handleJoin}
      />
    );

  if (phase === 'room' && meeting && participant && clientRef.current && callRef.current)
    return (
      <StreamVideo client={clientRef.current}>
        <StreamCall call={callRef.current}>
          <StreamTheme>
            <MeetingRoom
              meeting={meeting}
              participant={participant}
              onLeave={handleLeave}
              onEnd={handleEnd}
            />
          </StreamTheme>
        </StreamCall>
      </StreamVideo>
    );

  return <Loader dark />;
};

export default MeetingPage;
