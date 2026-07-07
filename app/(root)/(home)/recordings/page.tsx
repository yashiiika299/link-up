'use client';

import { useEffect, useState } from 'react';
import { Download, Loader2, Play, PlaySquare } from 'lucide-react';

import { api, formatMeetingId, Recording } from '@/lib/api';

const formatDuration = (start: string | null, end: string | null) => {
  if (!start || !end) return null;
  const minutes = Math.max(
    1,
    Math.round((new Date(end).getTime() - new Date(start).getTime()) / 60000),
  );
  return `${minutes} min`;
};

const RecordingsPage = () => {
  const [recordings, setRecordings] = useState<Recording[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .listRecordings()
      .then(setRecordings)
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Failed to load recordings'),
      )
      .finally(() => setIsLoading(false));
  }, []);

  return (
    <section>
      <h1 className="text-2xl font-semibold text-zoom-text">Recordings</h1>

      {isLoading ? (
        <div className="flex justify-center py-24">
          <Loader2 className="size-8 animate-spin text-zoom-blue" />
        </div>
      ) : error ? (
        <p className="py-16 text-center text-sm text-zoom-red">{error}</p>
      ) : recordings.length === 0 ? (
        <div className="mt-16 flex flex-col items-center gap-3 text-center">
          <span className="flex size-16 items-center justify-center rounded-full bg-zoom-bg">
            <PlaySquare className="size-8 text-zoom-sub" />
          </span>
          <p className="text-sm font-medium text-zoom-text">
            You do not have any cloud recordings
          </p>
          <p className="max-w-sm text-sm text-zoom-sub">
            Start a recording from the meeting toolbar (host only). Finished
            recordings appear here once Stream finishes processing them.
          </p>
        </div>
      ) : (
        <ul className="mt-6 divide-y divide-zoom-border rounded-2xl border border-zoom-border">
          {recordings.map((recording) => (
            <li
              key={recording.url || recording.filename}
              className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-zoom-blue-light">
                <Play className="size-5 text-zoom-blue" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-zoom-text">
                  {recording.meeting_title}
                </p>
                <p className="text-xs text-zoom-sub">
                  ID: {formatMeetingId(recording.meeting_code)}
                  {recording.start_time &&
                    ` · ${new Date(recording.start_time).toLocaleString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      hour: 'numeric',
                      minute: '2-digit',
                    })}`}
                  {formatDuration(recording.start_time, recording.end_time) &&
                    ` · ${formatDuration(recording.start_time, recording.end_time)}`}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={recording.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1.5 rounded-md bg-zoom-blue px-4 py-1.5 text-sm font-medium text-white hover:bg-zoom-blue-hover"
                >
                  <Play className="size-3.5" /> Play
                </a>
                <a
                  href={recording.url}
                  download={recording.filename}
                  className="flex items-center gap-1.5 rounded-md border border-zoom-border px-3 py-1.5 text-sm text-zoom-text hover:border-zoom-blue hover:text-zoom-blue"
                >
                  <Download className="size-3.5" /> Download
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default RecordingsPage;
