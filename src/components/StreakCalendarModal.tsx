import { Calendar, Check, Coins, Flame, Gift, Trophy, X } from 'lucide-react';
import { getLastSevenDays, STREAK_MILESTONES } from '../lib/storage';

interface StreakCalendarModalProps {
  open: boolean;
  dailyStreak: number;
  bestStreak: number;
  winHistory: string[];
  claimedMilestones: number[];
  onClose: () => void;
  onPlayDaily: () => void;
}

export function StreakCalendarModal({
  open,
  dailyStreak,
  bestStreak,
  winHistory,
  claimedMilestones,
  onClose,
  onPlayDaily,
}: StreakCalendarModalProps) {
  if (!open) return null;

  const days = getLastSevenDays();
  const winSet = new Set(winHistory);
  const completedCount = days.filter((d) => winSet.has(d.dateKey)).length;
  const todaySolved = winSet.has(days[days.length - 1].dateKey);
  const nextMilestone = STREAK_MILESTONES.find((m) => dailyStreak < m.days) ?? null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="7-day streak calendar"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/78 px-3 pb-4 backdrop-blur-sm animate-fade-in sm:items-center sm:pb-0"
      onClick={onClose}
    >
      <div
        className="arcade-card w-full max-w-[400px] rounded-2xl p-5 shadow-2xl animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="wood-bevel flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-200/70 border-b-[#92400e] bg-amber-500 text-zinc-950">
              <Calendar className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[11px] font-semibold tracking-wide text-amber-400">
                Weekly Consistency · {completedCount}/7 days
              </p>
              <h2 className="font-display text-lg font-extrabold leading-tight text-[#faf3e7]">
                7-Day Streak Calendar
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close streak calendar"
            className="btn-tactile flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#d9cbb6] hover:bg-[#ffe0b2]/10 hover:text-[#faf3e7]"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Streak Summary Strip */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-xl border border-[#ffe0b2]/12 bg-[#160f0b]/70 p-3 text-center">
          <div>
            <p className="inline-flex items-center gap-1 font-mono-num text-2xl font-extrabold text-amber-400">
              <Flame className="h-5 w-5 fill-amber-400" aria-hidden="true" />
              <span>{dailyStreak}</span>
            </p>
            <p className="text-[11px] text-[#c5b39b]">Current Streak</p>
          </div>
          <div className="border-l border-[#ffe0b2]/10">
            <p className="inline-flex items-center gap-1 font-mono-num text-2xl font-extrabold text-[#faf3e7]">
              <Trophy className="h-4.5 w-4.5 text-emerald-400" aria-hidden="true" />
              <span>{bestStreak}</span>
            </p>
            <p className="text-[11px] text-[#c5b39b]">Best Streak</p>
          </div>
        </div>

        {/* 7-Day Visual Tile Grid */}
        <div className="mt-4 grid grid-cols-7 gap-1.5" aria-label="Last 7 days progress">
          {days.map((day) => {
            const solved = winSet.has(day.dateKey);
            return (
              <div
                key={day.dateKey}
                className={`flex flex-col items-center justify-between gap-1.5 rounded-xl border py-2 px-1 text-center ${
                  solved
                    ? 'wood-bevel-tile border-emerald-300/80 border-b-[#047857] bg-emerald-500 text-zinc-950'
                    : day.isToday
                      ? 'border-dashed border-amber-400/80 bg-amber-500/12 text-[#faf3e7]'
                      : 'border-[#ffe0b2]/10 bg-[#1a130e]/85 text-[#9c8a75]'
                }`}
              >
                <span className="text-[10px] font-bold uppercase tracking-tight">{day.dayShort}</span>
                <span className="font-mono-num text-xs font-extrabold">{day.dayNum}</span>
                <span className="flex h-4.5 w-4.5 items-center justify-center">
                  {solved ? (
                    <Check className="h-4 w-4 stroke-[3]" aria-label="Solved" />
                  ) : day.isToday ? (
                    <Flame className="h-3.5 w-3.5 text-amber-400" aria-label="Today" />
                  ) : (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#ffe0b2]/20" aria-hidden="true" />
                  )}
                </span>
              </div>
            );
          })}
        </div>

        {/* Upcoming Bonus Milestone Rewards */}
        <div className="mt-5">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#faf3e7]">
              <Gift className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              <span>Bonus Milestone Rewards</span>
            </span>
            {nextMilestone ? (
              <span className="font-mono-num text-[11px] text-amber-300">
                {nextMilestone.days - dailyStreak} day{nextMilestone.days - dailyStreak === 1 ? '' : 's'} away
              </span>
            ) : (
              <span className="text-[11px] font-semibold text-emerald-400">All unlocked!</span>
            )}
          </div>

          <div className="mt-2.5 flex flex-col gap-2">
            {STREAK_MILESTONES.map((milestone) => {
              const unlocked = dailyStreak >= milestone.days || claimedMilestones.includes(milestone.days);
              const pct = Math.min(100, Math.round((dailyStreak / milestone.days) * 100));

              return (
                <div
                  key={milestone.days}
                  className={`rounded-xl border px-3 py-2.5 ${
                    unlocked
                      ? 'border-emerald-400/45 bg-emerald-950/35'
                      : 'border-[#ffe0b2]/10 bg-[#1a130e]/75'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <span className="font-bold text-[#faf3e7]">Day {milestone.days}</span>
                      <span className="mx-1.5 text-[#ffe0b2]/25" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-[#d9cbb6]">{milestone.label}</span>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 font-mono-num font-bold ${
                        unlocked ? 'text-emerald-400' : 'text-amber-400'
                      }`}
                    >
                      {unlocked ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Claimed</span>
                        </>
                      ) : (
                        <>
                          <Coins className="h-3.5 w-3.5" />
                          <span>+{milestone.coins}</span>
                        </>
                      )}
                    </span>
                  </div>
                  {!unlocked && (
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-black/45">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-transform duration-300 origin-left"
                        style={{ transform: `scaleX(${pct / 100})` }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            onClose();
            if (!todaySolved) {
              onPlayDaily();
            }
          }}
          className="btn-tactile wood-bevel mt-5 flex h-11 w-full items-center justify-center rounded-xl border border-amber-200/75 border-b-[#92400e] bg-amber-500 text-sm font-bold text-zinc-950 hover:bg-amber-400"
        >
          {todaySolved ? 'Nice! Streak locked for today' : 'Play Today’s Word'}
        </button>
      </div>
    </div>
  );
}
