'use client';

import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from 'react';
import { useUser as useClerkUser } from '@clerk/nextjs';

import { api, setActingUserId, User } from '@/lib/api';

interface UserContextValue {
  /** Backend (SQLite) user — the identity meetings are attributed to. */
  user: User | null;
  isLoading: boolean;
  error: string | null;
}

const UserContext = createContext<UserContextValue>({
  user: null,
  isLoading: true,
  error: null,
});

/** Bridges Clerk auth to the FastAPI backend: after sign-in the Clerk account
 * is synced into the SQLite users table, and every subsequent API request
 * carries the backend user id (X-User-Id). Signed-out visitors on public
 * pages (meeting rooms, invite links) stay guests: user = null. */
export const UserProvider = ({ children }: { children: ReactNode }) => {
  const { user: clerkUser, isLoaded } = useClerkUser();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoaded) return;

    if (!clerkUser) {
      setActingUserId(null);
      setUser(null);
      setIsLoading(false);
      return;
    }

    api
      .syncUser({
        clerk_id: clerkUser.id,
        email:
          clerkUser.primaryEmailAddress?.emailAddress ??
          `${clerkUser.id}@linkup.local`,
        full_name:
          clerkUser.fullName ||
          clerkUser.username ||
          clerkUser.primaryEmailAddress?.emailAddress?.split('@')[0] ||
          'Link-Up User',
        avatar_url: clerkUser.imageUrl ?? null,
      })
      .then((backendUser) => {
        setActingUserId(backendUser.id);
        setUser(backendUser);
        setError(null);
      })
      .catch((err) =>
        setError(
          err instanceof Error ? err.message : 'Could not reach the backend API',
        ),
      )
      .finally(() => setIsLoading(false));
  }, [isLoaded, clerkUser]);

  return (
    <UserContext.Provider value={{ user, isLoading, error }}>
      {children}
    </UserContext.Provider>
  );
};

export const useUser = () => useContext(UserContext);
