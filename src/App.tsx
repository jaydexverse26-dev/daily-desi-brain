import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronRight, Copy, Flame, Heart, Instagram, Trophy, X, Zap, Calendar } from 'lucide-react';
import { Analytics } from '@vercel/analytics/react';
import gameContentData from './data/gameContent.json';
import { AdBannerSlot, AdTestOverlays } from './components/AdOverlay';
import { DailyChallenge } from './components/DailyChallenge';
import { Header } from './components/Header';
import { SHOUTOUT_HANDLE, ShoutoutModal } from './components/ShoutoutModal';
import { StreakCalendarModal } from './components/StreakCalendarModal';
import { TriviaRush } from './components/TriviaRush';
import { AdManager } from './lib/adManager';
import { bgm } from './lib/bgm';
import { sound } from './lib/sound';
import {
  copyToClipboard,
  getDailyPuzzleNumber,
  getTodayDateKey,
  getYesterdayDateKey,
  loadDailyProgress,
  loadStats,
  saveStats,
  STREAK_MILESTONES,
} from './lib/storage';
import type { AdOverlayState, GameContent, GameMode, PlayerStats } from './lib/types';

const GAME_CONTENT = gameContentData as GameContent;

export default function App() {
  const [mode, setMode] = useState<GameMode>('HOME');
  const [stats, setStats] = useState<PlayerStats>(() => {
    const loaded = loadStats();
    sound.setMuted(loaded.muted);
    bgm.setMuted(loaded.bgmMuted);
    return loaded;
  });
  const [adState, setAdState] = useState<AdOverlayState>(() => AdManager.getState());
  const [showHelp, setShowHelp] = useState(false);
  const [showShoutout, setShowShoutout] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const [handleCopied, setHandleCopied] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimeoutRef = useRef<number | null>(null);

  const puzzleNumber = useMemo(() => getDailyPuzzleNumber(), []);
  const dailySummary = useMemo(() => loadDailyProgress(GAME_CONTENT.words.length), [mode]);

  // Subscribe to AdManager and reserve the sticky 50px bottom banner slot.
  useEffect(() => {
    const unsubscribe = AdManager.subscribe(setAdState);
    AdManager.showBanner();
    return () => {
      unsubscribe();
    };
  }, []);

  // Automatically start cozy lofi BGM on the user's first tap/click/key press.
  useEffect(() => {
    const startAudio = () => {
      bgm.unlockAndStart();
    };
    window.addEventListener('pointerdown', startAudio, { once: true, passive: true });
    window.addEventListener('keydown', startAudio, { once: true });
    return () => {
      window.removeEventListener('pointerdown', startAudio);
      window.removeEventListener('keydown', startAudio);
      bgm.stop();
    };
  }, []);

  // Automatically pause/fade BGM while an AdManager interstitial or rewarded overlay plays.
  useEffect(() => {
    const isAdPlaying = adState.interstitialActive || adState.rewardedActive;
    bgm.setPausedForAd(isAdPlaying);
  }, [adState.interstitialActive, adState.rewardedActive]);

  // Keep stats persisted and audio engines synchronized.
  useEffect(() => {
    saveStats(stats);
    sound.setMuted(stats.muted);
    bgm.setMuted(stats.bgmMuted);
  }, [stats]);

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current !== null) {
        window.clearTimeout(toastTimeoutRef.current);
      }
    };
  }, []);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimeoutRef.current !== null) {
      window.clearTimeout(toastTimeoutRef.current);
    }
    toastTimeoutRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimeoutRef.current = null;
    }, 2200);
  }, []);

  const handleToggleMute = useCallback(() => {
    setStats((prev) => {
      const nextMuted = !prev.muted;
      sound.setMuted(nextMuted);
      if (!nextMuted) {
        sound.playPop();
      }
      return { ...prev, muted: nextMuted };
    });
  }, []);

  const handleToggleBgm = useCallback(() => {
    setStats((prev) => {
      const nextBgmMuted = !prev.bgmMuted;
      bgm.setMuted(nextBgmMuted);
      if (!nextBgmMuted) {
        bgm.unlockAndStart();
        showToast('Background music on');
      } else {
        showToast('Background music muted');
      }
      return { ...prev, bgmMuted: nextBgmMuted };
    });
  }, [showToast]);

  const handleDailyComplete = useCallback(
    (won: boolean, attempts: number, coinsEarned: number) => {
      const today = getTodayDateKey();
      const yesterday = getYesterdayDateKey();
      let milestoneBonusText = '';

      setStats((prev) => {
        if (prev.lastDailyWinDate === today && won) {
          return prev;
        }

        const nextStreak = won
          ? prev.lastDailyWinDate === yesterday
            ? prev.dailyStreak + 1
            : 1
          : 0;

        const nextBestStreak = Math.max(prev.bestStreak, nextStreak);
        const dailyScore = won ? Math.max(100, 650 - (attempts - 1) * 90) : 0;
        const nextHistory = won
          ? Array.from(new Set([...prev.dailyWinHistory, today])).slice(-30)
          : prev.dailyWinHistory;

        let bonusCoins = 0;
        const nextClaimed = [...prev.claimedMilestones];
        if (won) {
          for (const m of STREAK_MILESTONES) {
            if (nextStreak >= m.days && !nextClaimed.includes(m.days)) {
              bonusCoins += m.coins;
              nextClaimed.push(m.days);
              milestoneBonusText = ` + ${m.days}-Day Bonus (+${m.coins})!`;
            }
          }
        }

        return {
          ...prev,
          dailyStreak: nextStreak,
          bestStreak: nextBestStreak,
          totalCoins: prev.totalCoins + coinsEarned + bonusCoins,
          lastDailyWinDate: won ? today : prev.lastDailyWinDate,
          totalDailyWins: won ? prev.totalDailyWins + 1 : prev.totalDailyWins,
          highScore: Math.max(prev.highScore, dailyScore),
          dailyWinHistory: nextHistory,
          claimedMilestones: nextClaimed,
        };
      });

      showToast(
        won ? `+${coinsEarned} coins earned${milestoneBonusText}` : `+${coinsEarned} coins for trying`
      );
    },
    [showToast]
  );

  const handleTriviaFinished = useCallback(
    (score: number, answered: number, coinsEarned: number) => {
      setStats((prev) => ({
        ...prev,
        highScore: Math.max(prev.highScore, score),
        totalCoins: prev.totalCoins + coinsEarned,
        totalTriviaAnswered: prev.totalTriviaAnswered + answered,
      }));
      showToast(`+${coinsEarned} coins added to wallet`);
    },
    [showToast]
  );

  const handleQuickCopyHandle = async () => {
    const ok = await copyToClipboard(SHOUTOUT_HANDLE);
    if (ok) {
      sound.playCorrect();
      setHandleCopied(true);
      showToast(`Copied ${SHOUTOUT_HANDLE}`);
      window.setTimeout(() => setHandleCopied(false), 2000);
    } else {
      showToast(`Tag ${SHOUTOUT_HANDLE} on your Story`);
    }
  };

  const openMode = (nextMode: GameMode) => {
    bgm.unlockAndStart();
    sound.playPop();
    setMode(nextMode);
  };

  return (
    <div className="app-backdrop min-h-dvh w-full overflow-x-hidden">
      <Analytics />
      <div className="shell-surface relative mx-auto flex min-h-dvh w-full max-w-[480px] flex-col overflow-x-hidden border-x border-[#ffe0b2]/12 shadow-[0_0_80px_rgba(0,0,0,0.85)]">
        <Header
          mode={mode}
          dailyStreak={stats.dailyStreak}
          totalCoins={stats.totalCoins}
          muted={stats.muted}
          bgmMuted={stats.bgmMuted}
          onBack={() => openMode('HOME')}
          onToggleMute={handleToggleMute}
          onToggleBgm={handleToggleBgm}
          onOpenHelp={() => {
            sound.playPop();
            setShowHelp(true);
          }}
        />

        <main className="flex flex-1 flex-col">
          {mode === 'HOME' && (
            <div className="flex flex-1 flex-col justify-between gap-4.5 px-4 pt-5 pb-5">
              <div className="flex flex-col gap-4.5">
                {/* Hero */}
                <div className="px-1">
                  <p className="text-xs font-semibold text-amber-400">
                    Daily Challenge #{puzzleNumber} · Hindi &amp; Hinglish Arcade
                  </p>
                  <h1 className="font-display mt-1.5 text-[32px] font-extrabold leading-[1.06] tracking-tight text-[#faf3e7] [text-wrap:balance]">
                    Sharpen your desi brain every day.
                  </h1>
                  <p className="mt-2 text-[14px] leading-relaxed text-[#d9cbb6]">
                    Crack today’s 5-letter word in 6 tries, then race the clock across {GAME_CONTENT.trivia.length}{' '}
                    memes, riddles &amp; pop-culture trivia.
                  </p>
                </div>

                {/* Collapsible 2-Second Quick Tip for First-Time Players */}
                {!stats.quickTipDismissed && (
                  <div className="flex items-start justify-between gap-2.5 rounded-xl border border-amber-400/28 bg-[#2a1d14]/85 px-3.5 py-2.5 text-xs leading-snug text-[#e9dec9]">
                    <p>
                      <strong className="text-amber-300">Quick tip:</strong> Play{' '}
                      <strong className="text-emerald-300">Daily Word</strong> once a day to build your streak, or{' '}
                      <strong className="text-amber-300">Trivia Rush</strong> for nonstop combos.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        sound.playKey();
                        setStats((prev) => ({ ...prev, quickTipDismissed: true }));
                      }}
                      aria-label="Dismiss quick tip"
                      className="btn-tactile flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#c5b39b] hover:bg-[#ffe0b2]/10 hover:text-[#faf3e7]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {/* Carved Walnut Stats Strip (Daily Streak opens 7-Day Calendar!) */}
                <div className="arcade-card grid grid-cols-3 divide-x divide-[#ffe0b2]/12 rounded-2xl py-2.5 text-center">
                  <div className="flex flex-col justify-center px-2 py-1">
                    <p className="font-mono-num text-xl font-bold text-[#faf3e7]">{stats.highScore}</p>
                    <p className="mt-0.5 text-[11px] text-[#c5b39b]">High Score</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      sound.playPop();
                      setShowCalendar(true);
                    }}
                    className="btn-tactile group flex flex-col items-center justify-center rounded-lg px-2 py-1 hover:bg-[#ffe0b2]/6 focus-visible:outline-2 focus-visible:outline-amber-400"
                    aria-label="Open 7-day streak calendar"
                  >
                    <p className="font-mono-num inline-flex items-center gap-1 text-xl font-bold text-amber-400">
                      <Flame className="h-4 w-4 fill-amber-400/90" aria-hidden="true" />
                      <span>{stats.dailyStreak}</span>
                    </p>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300/90 underline decoration-amber-400/40 underline-offset-2 group-hover:text-amber-200">
                      <Calendar className="h-3 w-3" aria-hidden="true" />
                      <span>7-Day View</span>
                    </p>
                  </button>
                  <div className="flex flex-col justify-center px-2 py-1">
                    <p className="font-mono-num text-xl font-bold text-emerald-400">{stats.totalCoins}</p>
                    <p className="mt-0.5 text-[11px] text-[#c5b39b]">Coins</p>
                  </div>
                </div>

                {/* Tactile Beveled Mode Cards */}
                <div className="flex flex-col gap-3.5">
                  <button
                    type="button"
                    onClick={() => openMode('DAILY')}
                    className="arcade-card btn-tactile group flex w-full flex-col gap-3.5 rounded-2xl border-emerald-500/35 p-4.5 text-left hover:border-emerald-400/65 focus-visible:outline-2 focus-visible:outline-emerald-400"
                  >
                    <div className="flex w-full items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-emerald-400">
                          {dailySummary.status === 'won'
                            ? `Solved today in ${dailySummary.guesses.length}/6`
                            : dailySummary.status === 'lost'
                              ? 'Completed for today'
                              : `Puzzle #${puzzleNumber} · ${dailySummary.guesses.length}/6 used`}
                        </p>
                        <h2 className="font-display mt-0.5 text-xl font-extrabold text-[#faf3e7]">Daily Challenge</h2>
                        <p className="mt-1 text-xs leading-relaxed text-[#d9cbb6]">
                          One curated 5-letter Desi word per day. Keep your streak alive &amp; share your grid.
                        </p>
                      </div>
                      <span className="wood-bevel flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-300/65 border-b-[#047857] bg-emerald-500 text-zinc-950 transition-transform duration-150 group-hover:translate-x-0.5">
                        <ChevronRight className="h-5 w-5" />
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5" aria-hidden="true">
                      {['D', 'E', 'S', 'I', '!'].map((ch, idx) => (
                        <span
                          key={idx}
                          className={`wood-bevel-tile font-display flex h-8 w-8 items-center justify-center rounded-lg border text-sm font-extrabold ${
                            idx === 0 || idx === 3
                              ? 'border-emerald-300/70 border-b-[#047857] bg-emerald-500 text-zinc-950'
                              : idx === 1
                                ? 'border-amber-200/75 border-b-[#92400e] bg-amber-400 text-zinc-950'
                                : 'border-[#ffe0b2]/15 border-b-[#0c0805] bg-[#33251c] text-[#e9dec9]'
                          }`}
                        >
                          {ch}
                        </span>
                      ))}
                      <span className="ml-2 text-xs font-semibold text-emerald-300">
                        {dailySummary.status === 'playing' ? 'Play now' : 'View & share'}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => openMode('TRIVIA')}
                    className="arcade-card btn-tactile group flex w-full flex-col gap-3 rounded-2xl border-amber-400/40 p-4.5 text-left hover:border-amber-400/75 focus-visible:outline-2 focus-visible:outline-amber-400"
                  >
                    <div className="flex w-full items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-amber-400">
                          Rapid-Fire · 15s Timer · Up to ×5 Combo
                        </p>
                        <h2 className="font-display mt-0.5 text-xl font-extrabold text-[#faf3e7]">
                          Endless Trivia Rush
                        </h2>
                        <p className="mt-1 text-xs leading-relaxed text-[#d9cbb6]">
                          Bollywood, memes, cheeky riddles, cricket &amp; food. 3 hearts to hit a Legend rank!
                        </p>
                      </div>
                      <span className="wood-bevel flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-200/75 border-b-[#92400e] bg-amber-500 text-zinc-950 transition-transform duration-150 group-hover:translate-x-0.5">
                        <Zap className="h-5 w-5 fill-current" />
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-xs text-[#c5b39b]">
                      <span className="inline-flex items-center gap-1">
                        <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" aria-hidden="true" />3 lives
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <Trophy className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                        Best {stats.highScore}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <Flame className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                        {stats.totalTriviaAnswered} solved
                      </span>
                    </div>
                  </button>
                </div>

                {/* Compact Free Insta Story Promotion Card */}
                <section
                  aria-label="Win a Free Instagram Story Shoutout"
                  className="arcade-card rounded-2xl border-amber-400/30 p-4"
                >
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 via-amber-500 to-rose-500 text-zinc-950 shadow-md">
                      <Instagram className="h-4.5 w-4.5" />
                    </span>
                    <div>
                      <h3 className="font-display text-sm font-extrabold text-[#faf3e7]">
                        Win a Free Shoutout (11.6k+ IG)
                      </h3>
                      <p className="mt-0.5 text-xs leading-snug text-[#d9cbb6]">
                        Play → Share Story Card → Tag{' '}
                        <span className="font-semibold text-amber-300">{SHOUTOUT_HANDLE}</span> (1 winner daily).
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleQuickCopyHandle}
                      className="btn-tactile wood-bevel flex h-9 items-center justify-center gap-1.5 rounded-xl border border-amber-200/75 border-b-[#92400e] bg-amber-500 px-3 text-xs font-bold text-zinc-950 hover:bg-amber-400 whitespace-nowrap"
                    >
                      {handleCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{handleCopied ? 'Copied!' : `Copy ${SHOUTOUT_HANDLE}`}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sound.playPop();
                        setShowShoutout(true);
                      }}
                      className="btn-tactile wood-bevel flex h-9 items-center justify-center rounded-xl border border-[#ffe0b2]/18 border-b-[#0c0805] bg-[#33251c] px-3 text-xs font-semibold text-[#faf3e7] hover:bg-[#3d2c21] whitespace-nowrap"
                    >
                      See 3-step rule
                    </button>
                  </div>
                </section>
              </div>

              <footer className="text-center text-[11px] text-[#b4a087]">
                {GAME_CONTENT.words.length} daily words · {GAME_CONTENT.trivia.length} trivia questions
              </footer>
            </div>
          )}

          {mode === 'DAILY' && (
            <DailyChallenge
              words={GAME_CONTENT.words}
              dailyStreak={stats.dailyStreak}
              onComplete={handleDailyComplete}
              onSwitchToTrivia={() => openMode('TRIVIA')}
              onOpenShoutout={() => {
                sound.playPop();
                setShowShoutout(true);
              }}
              onToast={showToast}
            />
          )}

          {mode === 'TRIVIA' && (
            <TriviaRush
              questions={GAME_CONTENT.trivia}
              highScore={stats.highScore}
              dailyStreak={stats.dailyStreak}
              onRunFinished={handleTriviaFinished}
              onOpenShoutout={() => {
                sound.playPop();
                setShowShoutout(true);
              }}
              onToast={showToast}
            />
          )}
        </main>

        {/* Non-blocking Toast above the sticky Sponsor Space bar */}
        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed left-1/2 z-50 -translate-x-1/2 rounded-xl border border-amber-400/35 bg-[#221710]/95 px-4 py-2 text-xs font-semibold text-[#faf3e7] shadow-xl backdrop-blur-sm animate-sheet-up whitespace-nowrap"
            style={{ bottom: adState.bannerVisible ? '64px' : '16px' }}
          >
            {toastMessage}
          </div>
        )}

        {/* Reserved 50px sticky Sponsor Space container */}
        <AdBannerSlot visible={adState.bannerVisible} />
      </div>

      {/* Simulated Ad Overlays (dev/test mode only) */}
      <AdTestOverlays adState={adState} />

      {/* Instagram Story Shoutout Drawer */}
      <ShoutoutModal open={showShoutout} onClose={() => setShowShoutout(false)} onToast={showToast} />

      {/* 7-Day Streak Calendar Modal */}
      <StreakCalendarModal
        open={showCalendar}
        dailyStreak={stats.dailyStreak}
        bestStreak={stats.bestStreak}
        winHistory={stats.dailyWinHistory}
        claimedMilestones={stats.claimedMilestones}
        onClose={() => setShowCalendar(false)}
        onPlayDaily={() => openMode('DAILY')}
      />

      {/* How to Play Modal */}
      {showHelp && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="How to play Daily Desi Brain"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 backdrop-blur-sm animate-fade-in"
        >
          <div className="arcade-card w-full max-w-[380px] rounded-2xl p-6 shadow-2xl animate-sheet-up">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-[#faf3e7]">How to Play</h2>
              <button
                type="button"
                onClick={() => setShowHelp(false)}
                aria-label="Close instructions"
                className="btn-tactile flex h-9 w-9 items-center justify-center rounded-lg text-[#d9cbb6] hover:bg-[#ffe0b2]/10 hover:text-[#faf3e7]"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-sm leading-relaxed text-[#e9dec9]">
              <div>
                <p className="font-semibold text-emerald-400">Daily Challenge</p>
                <p className="mt-1">
                  Guess today’s 5-letter Indian culture word in 6 attempts. Green means right spot, amber means wrong
                  spot, and dark walnut means not in the word.
                </p>
              </div>
              <div>
                <p className="font-semibold text-amber-400">Endless Trivia Rush</p>
                <p className="mt-1">
                  Answer Hindi, Hinglish, Bollywood, meme, and cheeky riddle questions in 15s each. Build streaks for
                  up to a ×5 combo fire multiplier with 3 hearts.
                </p>
              </div>
              <div>
                <p className="font-semibold text-[#faf3e7]">Audio &amp; Free IG Shoutouts</p>
                <p className="mt-1 text-[#d9cbb6]">
                  Toggle cozy lofi background music and SFX separately in the top bar. Screenshot your rank card and tag{' '}
                  <span className="font-semibold text-amber-300">{SHOUTOUT_HANDLE}</span> to enter our daily Story
                  pick.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowHelp(false)}
              className="btn-tactile wood-bevel mt-6 flex h-11 w-full items-center justify-center rounded-xl border border-amber-200/75 border-b-[#92400e] bg-amber-500 text-sm font-bold text-zinc-950 hover:bg-amber-400"
            >
              Got it, let’s play
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
