import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Send } from 'lucide-react';
import type { ChatMessage } from '../game/types';
import { COLOR_META } from '../game/ludoEngine';
import { getCountryByCode } from '../game/countries';

interface ChatTalkPanelProps {
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  micActive: boolean;
  micStatusText: string;
  onToggleMic: () => void;
  disabled?: boolean;
}

const QUICK_PHRASES = ['Namaste! 🙏', 'Good Roll! 🎲', 'Watch Out!', 'Well Played!'];

export function ChatTalkPanel({
  messages,
  onSendMessage,
  micActive,
  micStatusText,
  onToggleMic,
  disabled = false,
}: ChatTalkPanelProps) {
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages.length]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || disabled) return;
    onSendMessage(trimmed);
    setDraft('');
  };

  return (
    <section
      aria-label="Room chat and voice talk"
      data-testid="chat-talk-panel"
      className="rounded-2xl border border-white/12 bg-[#0E241B] p-3.5 flex flex-col gap-2.5 shadow-lg"
    >
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
        <div>
          <h3 className="text-xs font-semibold text-[#FAF6EE]">Global Table Talk</h3>
          <p className="text-[11px] text-emerald-100/60 leading-tight">{micStatusText}</p>
        </div>

        <button
          type="button"
          onClick={onToggleMic}
          disabled={disabled}
          aria-label={micActive ? 'Turn microphone off' : 'Turn microphone on to talk'}
          data-testid="mic-toggle-btn"
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            micActive
              ? 'bg-emerald-500 text-[#071912] hover:bg-emerald-400'
              : 'bg-[#17392B] text-[#FAF6EE] hover:bg-[#214F3C] border border-white/15'
          } disabled:opacity-40 disabled:cursor-not-allowed`}
        >
          {micActive ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
          <span>{micActive ? 'Mic On' : 'Talk'}</span>
        </button>
      </div>

      {/* Messages Feed */}
      <div
        ref={listRef}
        className="h-36 overflow-y-auto flex flex-col gap-1.5 pr-1 text-xs"
      >
        {messages.length === 0 ? (
          <p className="text-emerald-100/45 py-4 text-center">
            Say hello to players from around the world.
          </p>
        ) : (
          messages.map((msg) => {
            const country = getCountryByCode(msg.countryCode);
            return (
              <div
                key={msg.id}
                className={`rounded-lg px-2.5 py-1.5 leading-snug ${
                  msg.senderColor === 'system'
                    ? 'bg-white/5 text-amber-200/85'
                    : 'bg-[#143326] text-[#FAF6EE]'
                }`}
              >
                {msg.senderColor !== 'system' && (
                  <span className="font-semibold mr-1.5 inline-flex items-center gap-1">
                    <span aria-hidden="true">{country.flag}</span>
                    <span style={{ color: COLOR_META[msg.senderColor].ring }}>
                      {msg.senderName}:
                    </span>
                  </span>
                )}
                <span className="break-words">{msg.text}</span>
              </div>
            );
          })
        )}
      </div>

      {/* Quick Talk Reactions */}
      <div className="flex flex-wrap gap-1">
        {QUICK_PHRASES.map((phrase) => (
          <button
            key={phrase}
            type="button"
            disabled={disabled}
            onClick={() => onSendMessage(phrase)}
            className="px-2 py-1 rounded-md text-[11px] bg-[#163729] hover:bg-[#204D3A] text-emerald-100/85 border border-white/10 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40"
          >
            {phrase}
          </button>
        ))}
      </div>

      {/* Chat Composer */}
      <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
        <label htmlFor="room-chat-input" className="sr-only">
          Message room
        </label>
        <input
          id="room-chat-input"
          type="text"
          maxLength={240}
          value={draft}
          disabled={disabled}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Type a message..."
          className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#081711] border border-white/15 text-xs text-[#FAF6EE] placeholder:text-emerald-100/40 focus:outline-none focus:border-[#E2B866]"
        />
        <button
          type="submit"
          disabled={disabled || !draft.trim()}
          aria-label="Send chat message"
          className="p-2 rounded-lg bg-[#E2B866] text-[#1A120B] hover:bg-[#ECC77D] disabled:opacity-40 cursor-pointer shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </section>
  );
}
