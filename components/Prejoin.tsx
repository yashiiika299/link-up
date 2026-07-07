'use client';

import { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, MicOff, Video, VideoOff } from 'lucide-react';

import { formatMeetingId, Meeting } from '@/lib/api';
import { cn } from '@/lib/utils';

interface PrejoinProps {
  meeting: Meeting;
  defaultName: string;
  isJoining: boolean;
  onJoin: (name: string, opts: { micOn: boolean; camOn: boolean }) => void;
}

/** Zoom-style prejoin screen: camera preview + display name before entering.
 * Uses plain getUserMedia so it works even before a Stream client exists. */
const Prejoin = ({ meeting, defaultName, isJoining, onJoin }: PrejoinProps) => {
  const [name, setName] = useState(defaultName);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [camError, setCamError] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    setName((current) => current || defaultName);
  }, [defaultName]);

  useEffect(() => {
    if (!camOn) return;

    let stream: MediaStream | undefined;
    navigator.mediaDevices
      .getUserMedia({ video: true })
      .then((mediaStream) => {
        stream = mediaStream;
        if (videoRef.current) videoRef.current.srcObject = mediaStream;
      })
      .catch(() => setCamError(true));

    return () => stream?.getTracks().forEach((track) => track.stop());
  }, [camOn]);

  const initials = (name || 'G')
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const toggleCls = (on: boolean) =>
    cn(
      'flex size-11 items-center justify-center rounded-full border transition-colors',
      on
        ? 'border-white/30 bg-white/10 text-white hover:bg-white/20'
        : 'border-transparent bg-zoom-red text-white hover:bg-zoom-red-hover',
    );

  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center gap-6 bg-zoom-darker px-4 py-10 text-white">
      <div className="text-center">
        <h1 className="text-xl font-semibold">{meeting.title}</h1>
        <p className="mt-1 text-sm text-gray-400">
          Meeting ID: {formatMeetingId(meeting.code)}
        </p>
      </div>

      <div className="relative aspect-video w-full max-w-[640px] overflow-hidden rounded-xl bg-black shadow-2xl">
        {camOn && !camError ? (
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            className="size-full -scale-x-100 object-cover"
          />
        ) : (
          <div className="flex size-full items-center justify-center">
            <span className="flex size-14 items-center justify-center rounded-full bg-zoom-blue text-xl font-semibold sm:size-24 sm:text-3xl">
              {initials}
            </span>
          </div>
        )}
        {camError && camOn && (
          <p className="absolute bottom-16 w-full text-center text-xs text-gray-400">
            Camera is unavailable or permission was denied
          </p>
        )}
        <div className="absolute bottom-4 left-4 flex gap-3">
          <button
            onClick={() => setMicOn((on) => !on)}
            className={toggleCls(micOn)}
            aria-label={micOn ? 'Mute' : 'Unmute'}
          >
            {micOn ? <Mic className="size-5" /> : <MicOff className="size-5" />}
          </button>
          <button
            onClick={() => setCamOn((on) => !on)}
            className={toggleCls(camOn)}
            aria-label={camOn ? 'Stop video' : 'Start video'}
          >
            {camOn ? <Video className="size-5" /> : <VideoOff className="size-5" />}
          </button>
        </div>
      </div>

      <div className="flex w-full max-w-[400px] flex-col gap-3">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Enter your name"
          className="h-11 rounded-md border border-white/20 bg-white/5 px-4 text-sm text-white placeholder:text-gray-500 focus:border-zoom-blue focus:outline-none"
        />
        <button
          disabled={!name.trim() || isJoining}
          onClick={() => onJoin(name.trim(), { micOn, camOn })}
          className="flex h-11 items-center justify-center rounded-md bg-zoom-blue text-sm font-semibold text-white hover:bg-zoom-blue-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isJoining ? <Loader2 className="size-5 animate-spin" /> : 'Join'}
        </button>
      </div>
    </div>
  );
};

export default Prejoin;
