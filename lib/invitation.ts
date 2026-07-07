import { formatMeetingId, Meeting } from './api';

/** Zoom-format meeting invitation text for the clipboard. */
export function buildInvitation(meeting: Meeting): string {
  const lines = [
    `${meeting.host.full_name} is inviting you to a scheduled Link-Up meeting.`,
    '',
    `Topic: ${meeting.title}`,
  ];
  if (meeting.scheduled_at) {
    lines.push(
      `Time: ${new Date(meeting.scheduled_at).toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      })}`,
    );
  }
  lines.push(
    '',
    'Join Link-Up Meeting',
    meeting.invite_link,
    '',
    `Meeting ID: ${formatMeetingId(meeting.code)}`,
  );
  if (meeting.passcode) lines.push(`Passcode: ${meeting.passcode}`);
  return lines.join('\n');
}
