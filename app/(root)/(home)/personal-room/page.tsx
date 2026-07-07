'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Copy, Loader2 } from 'lucide-react';

import { api, formatMeetingId, Meeting } from '@/lib/api';
import { buildInvitation } from '@/lib/invitation';
import { useToast } from '@/hooks/use-toast';
import { useUser } from '@/poviders/UserProvider';

const Row = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="flex flex-col gap-1 py-4 sm:flex-row">
    <span className="w-40 shrink-0 text-sm text-zoom-sub">{label}</span>
    <span className="text-sm font-medium text-zoom-text">{value}</span>
  </div>
);

const PersonalRoomPage = () => {
  const router = useRouter();
  const { toast } = useToast();
  const { user, isLoading: isUserLoading } = useUser();
  const [room, setRoom] = useState<Meeting | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isUserLoading) return; // wait for auth sync so X-User-Id is set
    api
      .getPersonalRoom()
      .then(setRoom)
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Failed to load room'),
      );
  }, [isUserLoading, user?.id]);

  if (error)
    return <p className="py-16 text-center text-sm text-zoom-red">{error}</p>;

  if (!room)
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="size-8 animate-spin text-zoom-blue" />
      </div>
    );

  return (
    <section>
      <h1 className="text-2xl font-semibold text-zoom-text">
        Personal Meeting Room
      </h1>

      <div className="mt-6 divide-y divide-zoom-border rounded-2xl border border-zoom-border px-6">
        <Row label="Topic" value={room.title} />
        <Row label="Meeting ID" value={formatMeetingId(room.code)} />
        <Row
          label="Invite Link"
          value={
            <span className="break-all text-zoom-blue">{room.invite_link}</span>
          }
        />
        <Row label="Host" value={room.host.full_name} />
      </div>

      <div className="mt-6 flex gap-3">
        <button
          onClick={() => router.push(`/meeting/${room.code}?personal=true`)}
          className="rounded-md bg-zoom-blue px-5 py-2 text-sm font-medium text-white hover:bg-zoom-blue-hover"
        >
          Start Meeting
        </button>
        <button
          onClick={() => {
            navigator.clipboard.writeText(buildInvitation(room));
            toast({ title: 'Invitation copied to clipboard' });
          }}
          className="flex items-center gap-2 rounded-md border border-zoom-border px-5 py-2 text-sm font-medium text-zoom-text hover:border-zoom-blue hover:text-zoom-blue"
        >
          <Copy className="size-4" /> Copy Invitation
        </button>
      </div>
    </section>
  );
};

export default PersonalRoomPage;
