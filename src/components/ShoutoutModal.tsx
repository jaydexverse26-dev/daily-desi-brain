import { useState } from 'react';
import { Check, Copy, Instagram, Sparkles, X } from 'lucide-react';
import { copyToClipboard } from '../lib/storage';
import { sound } from '../lib/sound';

export const SHOUTOUT_HANDLE = '@jaydexverse26';

interface ShoutoutModalProps {
  open: boolean;
  onClose: () => void;
  onToast: (message: string) => void;
}

export function ShoutoutModal({ open, onClose, onToast }: ShoutoutModalProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleCopy = async () => {
    const ok = await copyToClipboard(SHOUTOUT_HANDLE);
    if (ok) {
      sound.playCorrect();
      setCopied(true);
      onToast(`Copied ${SHOUTOUT_HANDLE} for your Story tag`);
      window.setTimeout(() => setCopied(false), 2000);
    } else {
      onToast(`Tag ${SHOUTOUT_HANDLE} on your Story`);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Win a Free Instagram Shoutout"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 px-3 pb-4 backdrop-blur-sm animate-fade-in sm:items-center sm:pb-0"
      onClick={onClose}
    >
      <div
        className="arcade-card w-full max-w-[400px] rounded-2xl p-6 shadow-2xl animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 via-amber-500 to-rose-500 text-zinc-950 shadow-lg">
              <Instagram className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[11px] font-semibold tracking-wide text-amber-400">11.6k+ Followers</p>
              <h2 className="font-display text-lg font-extrabold leading-tight text-[#faf3e7]">
                Win a Free Shoutout
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shoutout details"
            className="btn-tactile flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#d9cbb6] hover:bg-[#ffe0b2]/10 hover:text-[#faf3e7]"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-[#d9cbb6]">
          Every day, 1 player gets featured on our Instagram Story completely free.
        </p>

        <ol className="mt-4 space-y-2.5 text-sm text-[#faf3e7]">
          <li className="flex items-start gap-3 rounded-xl border border-[#ffe0b2]/12 bg-[#1a130e]/75 px-3.5 py-2.5">
            <span className="font-mono-num flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-amber-500/20 text-xs font-bold text-amber-300">
              1
            </span>
            <span className="leading-snug">
              <strong className="font-bold">Play</strong> today’s Daily Word or hit a high score in Trivia Rush
            </span>
          </li>
          <li className="flex items-start gap-3 rounded-xl border border-[#ffe0b2]/12 bg-[#1a130e]/75 px-3.5 py-2.5">
            <span className="font-mono-num flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-emerald-500/20 text-xs font-bold text-emerald-300">
              2
            </span>
            <span className="leading-snug">
              Tap <strong className="font-bold">Share to Insta Story</strong> to post your 9:16 rank card
            </span>
          </li>
          <li className="flex items-start gap-3 rounded-xl border border-[#ffe0b2]/12 bg-[#1a130e]/75 px-3.5 py-2.5">
            <span className="font-mono-num flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-rose-500/20 text-xs font-bold text-rose-300">
              3
            </span>
            <span className="leading-snug">
              <strong className="font-bold">Tag</strong>{' '}
              <span className="font-semibold text-amber-300">{SHOUTOUT_HANDLE}</span> — 1 winner picked daily
            </span>
          </li>
        </ol>

        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="btn-tactile wood-bevel flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-amber-200/75 border-b-[#92400e] bg-amber-500 px-4 text-sm font-bold text-zinc-950 hover:bg-amber-400"
          >
            {copied ? <Check className="h-4.5 w-4.5" /> : <Copy className="h-4.5 w-4.5" />}
            <span>{copied ? `Copied ${SHOUTOUT_HANDLE}!` : `Copy ${SHOUTOUT_HANDLE}`}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="btn-tactile flex h-9 w-full items-center justify-center gap-1.5 rounded-lg text-xs font-medium text-[#d9cbb6] hover:text-[#faf3e7]"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            <span>Back to game</span>
          </button>
        </div>
      </div>
    </div>
  );
}
