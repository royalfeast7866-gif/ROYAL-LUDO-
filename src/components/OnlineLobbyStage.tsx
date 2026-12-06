import { useState } from 'react';
import { Check, Copy, Users } from 'lucide-react';
import type { ChatMessage, OnlineRoomSnapshot, PlayerColor } from '../game/types';
import { COLOR_META } from '../game/ludoEngine';
import { getCountryByCode } from '../game/countries';
import { ChatTalkPanel } from './ChatTalkPanel';

interface OnlineLobbyStageProps {
  snapshot: OnlineRoomSnapshot;
  mySeatColor: PlayerColor;
  messages: ChatMessage[];
  micActive: boolean;
  micStatusText: string;
  errorBanner: string | null;
  onToggleMic: () => void;
  onSendChat: (text: string) => void;
  onStartMatch: (fillBots: boolean) => void;
  onLeaveRoom: () => void;
}

export function OnlineLobbyStage({
  snapshot,
  mySeatColor,
  messages,
  micActive,
  micStatusText,
  errorBanner,
  onToggleMic,
  onSendChat,
  onStartMatch,
  onLeaveRoom,
}: OnlineLobbyStageProps) {
  const [fillBots, setFillBots] = useState(true);
  const [copied, setCopied] = useState(false);
  const isHost = snapshot.hostColor === mySeatColor;
  const occupiedCount = snapshot.seats.filter((s) => s.occupied).length;

  const copyCode = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(snapshot.roomCode).catch(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <main className="min-h-screen w-full flex flex-col justify-center px-4 py-6 sm:px-8 bg-[radial-gradient(ellipse_at_top,#174030_0%,#0B2219_65%,#07150F_100%)] text-[#FAF6EE]">
      <div className="max-w-[980px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Room Seats & Controls */}
        <section className="lg:col-span-7 rounded-2xl border border-[#C8A158]/35 bg-[#10291F] p-5 sm:p-6 flex flex-col gap-5 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs text-amber-200/80 font-medium">
                {snapshot.gameType === 'ludo' ? 'Royal Ludo' : 'Saap Sidhi (Snakes & Ladders)'} ·{' '}
                {snapshot.isPublic ? 'Public Global Room' : 'Private Room'}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#FAF6EE] mt-0.5">
                Waiting Room
              </h1>
            </div>

            <div className="flex items-center gap-2">
              <div className="px-3.5 py-2 rounded-xl bg-[#091A13] border border-[#C8A158]/40 font-mono-num text-base font-bold tracking-widest text-amber-300">
                {snapshot.roomCode}
              </div>
              <button
                type="button"
                onClick={copyCode}
                aria-label="Copy room code"
                className="p-2.5 rounded-xl bg-[#173A2C] hover:bg-[#204D3B] border border-white/12 text-emerald-100 cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {errorBanner && (
            <div
              role="alert"
              className="rounded-xl px-3.5 py-2.5 bg-red-950/70 border border-red-400/40 text-xs text-red-100"
            >
              {errorBanner}
            </div>
          )}

          {/* Seats Grid */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between text-xs text-emerald-100/70">
              <span className="inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                Players Joined
              </span>
              <span className="font-mono-num">
                {occupiedCount}/{snapshot.maxPlayers}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {snapshot.seats.slice(0, snapshot.maxPlayers === 2 ? 4 : snapshot.maxPlayers).map((seat) => {
                if (snapshot.maxPlayers === 2 && (seat.color === 'green' || seat.color === 'blue')) {
                  return null;
                }
                const meta = COLOR_META[seat.color];
                const country = getCountryByCode(seat.countryCode);
                const isMe = seat.color === mySeatColor;
                return (
                  <div
                    key={seat.color}
                    className={`rounded-xl px-3.5 py-3 border flex items-center justify-between gap-2 ${
                      seat.occupied
                        ? isMe
                          ? 'bg-[#173C2D] border-[#E2B866]'
                          : 'bg-[#143326] border-white/15'
                        : 'bg-[#0B1D16]/60 border-white/8 opacity-65'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        aria-hidden="true"
                        className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 border border-white/50"
                        style={{ backgroundColor: meta.primary }}
                      >
                        {meta.symbol}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#FAF6EE] truncate">
                          {seat.occupied ? `${country.flag} ${seat.name}` : 'Open Seat'}
                        </div>
                        <div className="text-[11px] text-emerald-100/65">
                          {seat.occupied
                            ? `${country.name}${seat.color === snapshot.hostColor ? ' · Host' : ''}${
                                isMe ? ' · You' : ''
                              }`
                            : 'Share room code to invite'}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Host Controls */}
          <div className="pt-2 border-t border-white/10 flex flex-col gap-3">
            {isHost ? (
              <>
                <label className="inline-flex items-center gap-2.5 text-xs text-emerald-100/85 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fillBots}
                    onChange={(e) => setFillBots(e.target.checked)}
                    className="w-4 h-4 accent-[#E2B866] rounded"
                  />
                  <span>Fill empty seats with AI bots when starting</span>
                </label>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    data-start="true"
                    disabled={!fillBots && occupiedCount < 2}
                    onClick={() => onStartMatch(fillBots)}
                    className="flex-1 py-2.5 px-5 rounded-xl font-semibold text-sm text-[#1A120B] bg-[#E2B866] hover:bg-[#ECC77D] disabled:opacity-45 cursor-pointer"
                  >
                    Start Match
                  </button>
                  <button
                    type="button"
                    onClick={onLeaveRoom}
                    className="py-2.5 px-4 rounded-xl font-medium text-sm text-emerald-100/80 bg-[#173A2C] hover:bg-[#204D3B] border border-white/12 cursor-pointer"
                  >
                    Leave Room
                  </button>
                </div>
              </>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-amber-200/85">
                  Waiting for the host to start the match...
                </p>
                <button
                  type="button"
                  onClick={onLeaveRoom}
                  className="py-2 px-4 rounded-xl font-medium text-xs text-emerald-100/80 bg-[#173A2C] hover:bg-[#204D3B] border border-white/12 cursor-pointer"
                >
                  Leave Room
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Right: Real-Time Room Chat & Voice Talk */}
        <section className="lg:col-span-5">
          <ChatTalkPanel
            messages={messages}
            onSendMessage={onSendChat}
            micActive={micActive}
            micStatusText={micStatusText}
            onToggleMic={onToggleMic}
          />
        </section>
      </div>
    </main>
  );
}
