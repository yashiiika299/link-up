'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle } from 'lucide-react';

import Loader from '@/components/Loader';
import { api } from '@/lib/api';

/** Zoom-style invite link: /j/<meeting-id> — validates the meeting against
 * the backend, then hands off to the prejoin screen. */
const JoinByLinkPage = ({ params: { code } }: { params: { code: string } }) => {
  const router = useRouter();
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    api
      .getMeeting(code)
      .then(() => router.replace(`/meeting/${code}`))
      .catch(() => setInvalid(true));
  }, [code, router]);

  if (!invalid) return <Loader dark />;

  return (
    <div className="flex h-screen w-full items-center justify-center bg-zoom-darker px-4">
      <div className="flex max-w-md flex-col items-center gap-4 rounded-2xl bg-zoom-panel p-10 text-center text-white">
        <AlertTriangle className="size-12 text-zoom-red" />
        <h1 className="text-xl font-semibold">This meeting link is not valid</h1>
        <p className="text-sm text-gray-400">
          The meeting may have been deleted, or the link was copied incorrectly.
        </p>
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

export default JoinByLinkPage;
