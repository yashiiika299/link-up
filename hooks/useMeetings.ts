import { useCallback, useEffect, useState } from 'react';

import { api, Meeting } from '@/lib/api';
import { useUser } from '@/poviders/UserProvider';

/** Fetches the signed-in user's meetings from the FastAPI backend. Waits for
 * the auth sync so requests carry the right X-User-Id header. */
export const useMeetings = (
  filter: 'all' | 'upcoming' | 'previous' | 'recent',
) => {
  const { user, isLoading: isUserLoading } = useUser();
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const userId = user?.id;

  const refresh = useCallback(() => {
    if (isUserLoading) return;
    setIsLoading(true);
    api
      .listMeetings(filter)
      .then((data) => {
        setMeetings(data);
        setError(null);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Failed to load meetings'),
      )
      .finally(() => setIsLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, isUserLoading, userId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { meetings, isLoading: isLoading || isUserLoading, error, refresh };
};
