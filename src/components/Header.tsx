import { ArrowLeft, Coins, Flame, HelpCircle, Music, Volume2, VolumeX } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import type { GameMode } from '../lib/types';

interface HeaderProps {
  mode: GameMode;
  dailyStreak: number;
  totalCoins: number;
  muted: boolean;
  bgmMuted: boolean;
  onBack: () => void;
  onToggleMute: () => void;
  onToggleBgm: () => void;
  onOpenHelp: () => void;
}

export function Header({
  mode,
  dailyStreak,
  totalCoins,
  muted,
  bgmMuted,
  onBack,
  onToggleMute,
  onToggleBgm,
  onOpenHelp,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between border-b border-[#ffe0b2]/12 bg-[#1a130e]/92 px-3.5 backdrop-blur-md">
      <div className="flex min-w-0 items-center gap-2">
        {mode === 'HOME' ? (
          <>
            <BrandLogo size={30} className="shrink-0" />
            <span className="font-display truncate text-[16px] font-extrabold tracking-tight text-[#faf3e7] whitespace-nowrap">
              Daily Desi Brain
            </span>
          </>
        ) : (
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Home"
            className="btn-tactile flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-[#e9dec9] hover:bg-[#ffe0b2]/10 hover:text-[#faf3e7] focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <ArrowLeft className="h-4.5 w-4.5 shrink-0" />
            <span className="font-display text-[15px] font-bold whitespace-nowrap">
              {mode === 'DAILY' ? 'Daily Word' : 'Trivia Rush'}
            </span>
          </button>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <div
          className="flex items-center gap-2 text-xs font-semibold text-[#e9dec9]"
          aria-label="Player streak and coins"
        >
          <span className="flex items-center gap-1 font-mono-num whitespace-nowrap" title="Daily streak">
            <Flame className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            <span>{dailyStreak}</span>
          </span>
          <span className="text-[#ffe0b2]/25" aria-hidden="true">
            ·
          </span>
          <span className="flex items-center gap-1 font-mono-num whitespace-nowrap" title="Total coins">
            <Coins className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            <span>{totalCoins}</span>
          </span>
        </div>

        <div className="flex items-center">
          <button
            type="button"
            onClick={onToggleBgm}
            aria-label={bgmMuted ? 'Unmute background music' : 'Mute background music'}
            title={bgmMuted ? 'Music off' : 'Music on'}
            className="btn-tactile relative flex h-8 w-8 items-center justify-center rounded-lg text-[#d9cbb6] hover:bg-[#ffe0b2]/10 hover:text-[#faf3e7] focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <Music className={`h-4 w-4 ${bgmMuted ? 'text-rose-400/80 opacity-65' : 'text-amber-400'}`} />
            {bgmMuted && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute h-[1.5px] w-4.5 -rotate-45 rounded-full bg-rose-400"
              />
            )}
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            title={muted ? 'SFX off' : 'SFX on'}
            className="btn-tactile flex h-8 w-8 items-center justify-center rounded-lg text-[#d9cbb6] hover:bg-[#ffe0b2]/10 hover:text-[#faf3e7] focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onOpenHelp}
            aria-label="How to play"
            title="How to play"
            className="btn-tactile flex h-8 w-8 items-center justify-center rounded-lg text-[#d9cbb6] hover:bg-[#ffe0b2]/10 hover:text-[#faf3e7] focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <HelpCircle className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
