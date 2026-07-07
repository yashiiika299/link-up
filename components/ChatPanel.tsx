'use client';

import { useEffect, useRef, useState } from 'react';
import { Send, X } from 'lucide-react';

export interface ChatMessage {
  id: string;
  sender: string;
  text: string;
  at: number;
  mine?: boolean;
}

interface ChatPanelProps {
  messages: ChatMessage[];
  onSend: (text: string) => void;
  onClose: () => void;
}

/** Zoom-style in-meeting chat. Messages travel over Stream custom events
 * (see MeetingRoom), so they are real-time for everyone in the call. */
const ChatPanel = ({ messages, onSend, onClose }: ChatPanelProps) => {
  const [text, setText] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const send = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    onSend(trimmed);
    setText('');
  };

  return (
    <div className="flex h-full w-full flex-col rounded-xl bg-zoom-panel text-white">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <h2 className="text-sm font-semibold">Meeting Chat</h2>
        <button onClick={onClose} aria-label="Close chat" className="rounded p-1 hover:bg-white/10">
          <X className="size-4" />
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {messages.length === 0 ? (
          <p className="pt-8 text-center text-xs text-gray-400">
            Messages can be seen by everyone in the meeting
          </p>
        ) : (
          messages.map((message) => (
            <div key={message.id}>
              <p className="text-xs text-gray-400">
                <span className="font-medium text-gray-200">
                  {message.mine ? 'You' : message.sender}
                </span>{' '}
                {new Date(message.at).toLocaleTimeString(undefined, {
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              </p>
              <p className="mt-0.5 whitespace-pre-wrap break-words text-sm">
                {message.text}
              </p>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      <div className="flex items-center gap-2 border-t border-white/10 p-3">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && send()}
          placeholder="Type message here…"
          className="h-9 flex-1 rounded-md border border-white/15 bg-white/5 px-3 text-sm placeholder:text-gray-500 focus:border-zoom-blue focus:outline-none"
        />
        <button
          onClick={send}
          disabled={!text.trim()}
          aria-label="Send message"
          className="flex size-9 items-center justify-center rounded-md bg-zoom-blue hover:bg-zoom-blue-hover disabled:opacity-40"
        >
          <Send className="size-4" />
        </button>
      </div>
    </div>
  );
};

export default ChatPanel;
