/**
 * Typed client for the FastAPI backend. Every data flow in the app goes
 * through here — meetings live in SQLite on the server, never in the browser.
 */

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000';

export interface User {
  id: number;
  username: string;
  full_name: string;
  email: string;
  avatar_url: string | null;
  personal_meeting_id: string;
}

export type MeetingType = 'instant' | 'scheduled' | 'personal';
export type MeetingStatus = 'waiting' | 'live' | 'ended';

export interface Meeting {
  id: number;
  code: string;
  title: string;
  description: string | null;
  type: MeetingType;
  status: MeetingStatus;
  passcode: string | null;
  scheduled_at: string | null;
  duration_minutes: number;
  started_at: string | null;
  ended_at: string | null;
  created_at: string;
  host: User;
  invite_link: string;
  participant_count: number;
}

export interface Participant {
  id: number;
  display_name: string;
  role: 'host' | 'participant';
  joined_at: string;
  left_at: string | null;
}

export interface StreamToken {
  token: string;
  api_key: string;
  user_id: string;
  expires_at: string;
}

export interface Recording {
  meeting_code: string;
  meeting_title: string;
  filename: string;
  url: string;
  start_time: string | null;
  end_time: string | null;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, detail: string) {
    super(detail);
    this.status = status;
  }
}

// Backend user id of the signed-in user; set by UserProvider after Clerk
// sync. Sent as X-User-Id so the API can attribute actions & verify hosts.
let actingUserId: number | null = null;

export function setActingUserId(id: number | null) {
  actingUserId = id;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (actingUserId !== null) headers['X-User-Id'] = String(actingUserId);

  const res = await fetch(`${API_URL}${path}`, {
    headers,
    cache: 'no-store',
    ...init,
  });
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      if (typeof body.detail === 'string') detail = body.detail;
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(res.status, detail);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  getMe: () => request<User>('/api/users/me'),

  syncUser: (payload: {
    clerk_id: string;
    email: string;
    full_name: string;
    avatar_url: string | null;
  }) =>
    request<User>('/api/users/sync', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getPersonalRoom: () => request<Meeting>('/api/users/me/personal-room'),

  createMeeting: (payload: {
    type: MeetingType;
    title?: string;
    description?: string;
    scheduled_at?: string;
    duration_minutes?: number;
    passcode?: string;
  }) =>
    request<Meeting>('/api/meetings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listMeetings: (filter: 'all' | 'upcoming' | 'previous' | 'recent') =>
    request<Meeting[]>(`/api/meetings?filter=${filter}`),

  getMeeting: (code: string) =>
    request<Meeting & { participants: Participant[] }>(
      `/api/meetings/${encodeURIComponent(code)}`,
    ),

  joinMeeting: (code: string, display_name: string, passcode?: string) =>
    request<{ meeting: Meeting; participant: Participant; stream_user_id: string }>(
      `/api/meetings/${encodeURIComponent(code)}/join`,
      { method: 'POST', body: JSON.stringify({ display_name, passcode }) },
    ),

  // ---- Host controls (server-side via Stream REST) ----
  muteAll: (code: string) =>
    request<void>(`/api/meetings/${encodeURIComponent(code)}/host/mute-all`, {
      method: 'POST',
    }),

  muteParticipant: (code: string, streamUserId: string) =>
    request<void>(
      `/api/meetings/${encodeURIComponent(code)}/host/mute/${encodeURIComponent(streamUserId)}`,
      { method: 'POST' },
    ),

  removeParticipant: (code: string, streamUserId: string) =>
    request<void>(
      `/api/meetings/${encodeURIComponent(code)}/host/remove/${encodeURIComponent(streamUserId)}`,
      { method: 'POST' },
    ),

  startRecording: (code: string) =>
    request<void>(`/api/meetings/${encodeURIComponent(code)}/recording/start`, {
      method: 'POST',
    }),

  stopRecording: (code: string) =>
    request<void>(`/api/meetings/${encodeURIComponent(code)}/recording/stop`, {
      method: 'POST',
    }),

  listRecordings: () => request<Recording[]>('/api/recordings'),

  leaveMeeting: (code: string, participantId: number) =>
    request<Meeting>(
      `/api/meetings/${encodeURIComponent(code)}/leave?participant_id=${participantId}`,
      { method: 'POST' },
    ),

  endMeeting: (code: string) =>
    request<Meeting>(`/api/meetings/${encodeURIComponent(code)}/end`, {
      method: 'POST',
    }),

  deleteMeeting: (code: string) =>
    request<void>(`/api/meetings/${encodeURIComponent(code)}`, {
      method: 'DELETE',
    }),

  getStreamToken: (userId: string) =>
    request<StreamToken>('/api/stream/token', {
      method: 'POST',
      body: JSON.stringify({ user_id: userId }),
    }),
};

/** 10-digit meeting ID → Zoom display format "832 9041 752" → "832 9041 7520"?
 * Zoom groups 11-digit ids 3-4-4; ours are 10 digits → 3-3-4. */
export function formatMeetingId(code: string): string {
  if (code.length !== 10) return code;
  return `${code.slice(0, 3)} ${code.slice(3, 6)} ${code.slice(6)}`;
}
