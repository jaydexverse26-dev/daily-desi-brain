import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Award, Check, Delete, Instagram, Lightbulb, Share2, Tv, Zap } from 'lucide-react';
import { ConfettiBurst } from './ConfettiBurst';
import { SHOUTOUT_HANDLE } from './ShoutoutModal';
import { AdManager } from '../lib/adManager';
import { sound } from '../lib/sound';
import { shareInstaStoryCard } from '../lib/storyCard';
import {
  buildWordleShareText,
  copyToClipboard,
  evaluateGuess,
  getCountdownToMidnight,
  getDailyPuzzleNumber,
  getDailyRankTitle,
  loadDailyProgress,
  saveDailyProgress,
} from '../lib/storage';
import type { DailyProgress, LetterStatus, WordEntry } from '../lib/types';

interface DailyChallengeProps {
  words: WordEntry[];
  dailyStreak: number;
  onComplete: (won: boolean, attempts: number, coinsEarned: number) => void;
  onSwitchToTrivia: () => void;
  onOpenShoutout: () => void;
  onToast: (message: string) => void;
}

const MAX_ATTEMPTS = 6;
const WORD_LENGTH = 5;
const KEYBOARD_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'DEL'],
];

const STATUS_PRIORITY: Record<LetterStatus, number> = {
  absent: 1,
  present: 2,
  correct: 3,
};

export function DailyChallenge({
  words,
  dailyStreak,
  onComplete,
  onSwitchToTrivia,
  onOpenShoutout,
  onToast,
}: DailyChallengeProps) {
  const [progress, setProgress] = useState<DailyProgress>(() => loadDailyProgress(words.length));
  const [currentGuess, setCurrentGuess] = useState('');
  const [shakingRow, setShakingRow] = useState(false);
  const [revealingRowIndex, setRevealingRowIndex] = useState<number | null>(null);
  const [poppingIndex, setPoppingIndex] = useState<number | null>(null);
  const [showResultModal, setShowResultModal] = useState(() => loadDailyProgress(words.length).status !== 'playing');
  const [copied, setCopied] = useState(false);
  const [countdown, setCountdown] = useState(() => getCountdownToMidnight());
  const [confettiKey, setConfettiKey] = useState(0);
  const [generatingStory, setGeneratingStory] = useState(false);
  const [reaction, setReaction] = useState<{ id: number; text: string; tone: 'win' | 'miss' } | null>(null);
  const isSubmittingRef = useRef(false);
  const revealTimeoutRef = useRef<number | null>(null);

  const puzzleNumber = useMemo(() => getDailyPuzzleNumber(), []);
  const entry = words[progress.wordIndex % words.length];
  const targetWord = entry.word.toUpperCase();
  const rank = getDailyRankTitle(progress.status === 'won', progress.guesses.length);

  useEffect(() => {
    saveDailyProgress(progress);
  }, [progress]);

  useEffect(() => {
    if (progress.status === 'playing') return;
    const id = window.setInterval(() => setCountdown(getCountdownToMidnight()), 1000);
    return () => window.clearInterval(id);
  }, [progress.status]);

  useEffect(() => {
    return () => {
      if (revealTimeoutRef.current !== null) {
        window.clearTimeout(revealTimeoutRef.current);
      }
    };
  }, []);

  const keyStatuses = useMemo(() => {
    const map: Record<string, LetterStatus> = {};
    progress.guesses.forEach((guess) => {
      const evals = evaluateGuess(guess, targetWord);
      guess.split('').forEach((char, idx) => {
        const nextStatus = evals[idx];
        const existing = map[char];
        if (!existing || STATUS_PRIORITY[nextStatus] > STATUS_PRIORITY[existing]) {
          map[char] = nextStatus;
        }
      });
    });
    Object.values(progress.revealedHints).forEach((hintLetter) => {
      map[hintLetter.toUpperCase()] = 'correct';
    });
    return map;
  }, [progress.guesses, progress.revealedHints, targetWord]);

  const unrevealedIndices = useMemo(() => {
    const solvedIndices = new Set<number>();
    progress.guesses.forEach((guess) => {
      guess.split('').forEach((ch, idx) => {
        if (ch === targetWord[idx]) solvedIndices.add(idx);
      });
    });
    Object.keys(progress.revealedHints).forEach((key) => {
      solvedIndices.add(Number(key));
    });
    return Array.from({ length: WORD_LENGTH }, (_, i) => i).filter((i) => !solvedIndices.has(i));
  }, [progress.guesses, progress.revealedHints, targetWord]);

  const triggerShake = useCallback(() => {
    setShakingRow(false);
    window.requestAnimationFrame(() => {
      setShakingRow(true);
      window.setTimeout(() => setShakingRow(false), 360);
    });
  }, []);

  const submitGuess = useCallback(() => {
    if (progress.status !== 'playing' || isSubmittingRef.current) return;

    if (currentGuess.length !== WORD_LENGTH) {
      sound.playWrong();
      triggerShake();
      onToast('Enter all 5 letters');
      return;
    }

    isSubmittingRef.current = true;
    const guess = currentGuess.toUpperCase();
    const rowIndex = progress.guesses.length;
    const nextGuesses = [...progress.guesses, guess];
    const won = guess === targetWord;
    const lost = !won && nextGuesses.length >= MAX_ATTEMPTS;

    setRevealingRowIndex(rowIndex);
    setCurrentGuess('');
    setProgress((prev) => ({
      ...prev,
      guesses: nextGuesses,
      status: won ? 'won' : lost ? 'lost' : 'playing',
      completedAt: won || lost ? Date.now() : undefined,
    }));

    revealTimeoutRef.current = window.setTimeout(() => {
      setRevealingRowIndex(null);
      isSubmittingRef.current = false;

      if (won) {
        const coinsEarned = Math.max(20, 80 - (nextGuesses.length - 1) * 10);
        setConfettiKey((k) => k + 1);
        setReaction({
          id: Date.now(),
          text: nextGuesses.length <= 2 ? 'Aura +1000 · Bro cooked 🔥' : 'Kya baat hai bhai!',
          tone: 'win',
        });
        sound.playVictory();
        sound.haptic([18, 25, 32]);
        onComplete(true, nextGuesses.length, coinsEarned);
        AdManager.showInterstitial(() => setShowResultModal(true));
      } else if (lost) {
        setReaction({ id: Date.now(), text: 'L Move 💀 · System Hang', tone: 'miss' });
        sound.playWrong();
        sound.haptic([20, 30, 20]);
        onComplete(false, nextGuesses.length, 5);
        AdManager.showInterstitial(() => setShowResultModal(true));
      } else {
        const hasHit = evaluateGuess(guess, targetWord).some((s) => s !== 'absent');
        if (hasHit) {
          sound.playPop();
          sound.haptic(10);
        } else {
          sound.playKey();
        }
      }
    }, 680);
  }, [currentGuess, onComplete, onToast, progress.guesses, progress.status, targetWord, triggerShake]);

  const handleKeyPress = useCallback(
    (key: string) => {
      if (progress.status !== 'playing' || isSubmittingRef.current || showResultModal) return;

      if (key === 'ENTER') {
        submitGuess();
        return;
      }

      if (key === 'DEL' || key === 'BACKSPACE') {
        if (currentGuess.length > 0) {
          sound.playKey();
          setCurrentGuess((prev) => prev.slice(0, -1));
        }
        return;
      }

      if (/^[A-Z]$/.test(key) && currentGuess.length < WORD_LENGTH) {
        sound.playPop();
        const nextIndex = currentGuess.length;
        setCurrentGuess((prev) => prev + key);
        setPoppingIndex(nextIndex);
        window.setTimeout(() => setPoppingIndex(null), 140);
      }
    },
    [currentGuess.length, progress.status, showResultModal, submitGuess]
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const key = event.key.toUpperCase();
      if (key === 'ENTER' || key === 'BACKSPACE' || /^[A-Z]$/.test(key)) {
        event.preventDefault();
        handleKeyPress(key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleKeyPress]);

  const handleWatchAdForHint = () => {
    if (progress.status !== 'playing') return;
    if (unrevealedIndices.length === 0) {
      onToast('All letters are already revealed!');
      return;
    }

    AdManager.showRewarded(
      () => {
        const pick = unrevealedIndices[0];
        const letter = targetWord[pick];
        sound.playHint();
        setProgress((prev) => ({
          ...prev,
          clueUnlocked: true,
          revealedHints: {
            ...prev.revealedHints,
            [pick]: letter,
          },
        }));
        onToast(`Hint: Slot ${pick + 1} is "${letter}"`);
      },
      () => {
        onToast('Hint cancelled — no reward given');
      },
      'Reveal 1 Letter Hint'
    );
  };

  const handleShare = async () => {
    const text = buildWordleShareText(
      puzzleNumber,
      progress.guesses,
      targetWord,
      progress.status === 'won',
      dailyStreak
    );
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopied(true);
      sound.playPop();
      onToast('Copied score grid to clipboard');
      window.setTimeout(() => setCopied(false), 2000);
    } else {
      onToast('Could not copy automatically');
    }
  };

  const handleShareInstaStory = async () => {
    if (generatingStory) return;
    setGeneratingStory(true);
    sound.playPop();
    const won = progress.status === 'won';
    const dailyScore = won ? Math.max(100, 650 - (progress.guesses.length - 1) * 90) : 0;
    const accuracyPct = won ? Math.round(((MAX_ATTEMPTS - progress.guesses.length + 1) / MAX_ATTEMPTS) * 100) : 0;

    const outcome = await shareInstaStoryCard({
      mode: 'DAILY',
      puzzleNumber,
      category: entry.category,
      won,
      guesses: progress.guesses,
      targetWord,
      dailyStreak,
      score: dailyScore,
      bestCombo: won ? 1 : 0,
      accuracyPct,
      rankTitle: rank.title,
      rankTagline: rank.tagline,
    });
    setGeneratingStory(false);

    if (outcome === 'shared') {
      sound.playVictory();
      onToast(`Opened share sheet · ${SHOUTOUT_HANDLE} copied!`);
    } else if (outcome === 'downloaded') {
      sound.playCorrect();
      onToast(`Saved Story PNG & copied ${SHOUTOUT_HANDLE}`);
    } else if (outcome === 'failed') {
      sound.playWrong();
      onToast('Could not generate Story card');
    }
  };

  const hintsList = Object.entries(progress.revealedHints).sort((a, b) => Number(a[0]) - Number(b[0]));

  return (
    <div className="relative flex flex-1 flex-col justify-between gap-2.5 px-3.5 pt-2.5 pb-2.5">
      <ConfettiBurst triggerKey={confettiKey} />

      {reaction && (
        <div
          key={reaction.id}
          aria-hidden="true"
          className="animate-float-up pointer-events-none fixed left-1/2 top-[26%] z-40"
        >
          <span
            className={`rounded-xl border px-3 py-1 text-xs font-extrabold whitespace-nowrap shadow-xl ${
              reaction.tone === 'win'
                ? 'border-amber-300/70 bg-[#1c130d]/95 text-amber-300'
                : 'border-rose-400/65 bg-[#241013]/95 text-rose-200'
            }`}
          >
            {reaction.text}
          </span>
        </div>
      )}

      {/* Carved Walnut Clue Card + Rewarded Hint */}
      <div className="arcade-card rounded-2xl px-3.5 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-amber-300">
              Puzzle #{puzzleNumber} · {entry.category}
            </p>
            <p className="mt-0.5 text-sm font-medium leading-snug text-[#faf3e7]">
              {progress.clueUnlocked ? entry.clue : 'Guess today’s 5-letter Desi word in 6 tries.'}
            </p>
          </div>
          {progress.status === 'playing' ? (
            <button
              type="button"
              onClick={handleWatchAdForHint}
              disabled={unrevealedIndices.length === 0}
              className="btn-tactile wood-bevel flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-amber-300/45 border-b-[#78350f] bg-amber-500/18 px-3 text-xs font-semibold text-amber-200 hover:bg-amber-500/28 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
            >
              <Tv className="h-3.5 w-3.5 shrink-0" />
              <span>Hint</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowResultModal(true)}
              className="btn-tactile wood-bevel flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-amber-200/75 border-b-[#92400e] bg-amber-500 px-3 text-xs font-bold text-zinc-950 hover:bg-amber-400 whitespace-nowrap"
            >
              <Award className="h-3.5 w-3.5 shrink-0" />
              <span>Result</span>
            </button>
          )}
        </div>

        {(progress.status === 'playing' && !progress.clueUnlocked) || hintsList.length > 0 ? (
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            {!progress.clueUnlocked && progress.status === 'playing' && (
              <button
                type="button"
                onClick={() => {
                  sound.playPop();
                  setProgress((prev) => ({ ...prev, clueUnlocked: true }));
                }}
                className="inline-flex items-center gap-1 font-medium text-[#d9cbb6] underline decoration-[#ffe0b2]/30 underline-offset-4 hover:text-amber-300"
              >
                <Lightbulb className="h-3.5 w-3.5 text-amber-400" />
                <span>Show free clue</span>
              </button>
            )}
            {hintsList.length > 0 && (
              <span className="font-mono-num text-emerald-400">
                Revealed: {hintsList.map(([idx, letter]) => `${Number(idx) + 1}=${letter}`).join(' · ')}
              </span>
            )}
          </div>
        ) : null}
      </div>

      {/* 5x6 Raised Beveled Wood/Ceramic Letter Grid */}
      <div className="mx-auto my-0.5 grid w-full max-w-[330px] grid-rows-6 gap-2" role="grid" aria-label="Word guess grid">
        {Array.from({ length: MAX_ATTEMPTS }, (_, rowIndex) => {
          const submittedGuess = progress.guesses[rowIndex];
          const isCurrentRow = rowIndex === progress.guesses.length && progress.status === 'playing';
          const isRevealing = revealingRowIndex === rowIndex;
          const rowEval = submittedGuess ? evaluateGuess(submittedGuess, targetWord) : null;

          return (
            <div
              key={rowIndex}
              role="row"
              className={`grid grid-cols-5 gap-2 ${isCurrentRow && shakingRow ? 'animate-row-shake' : ''}`}
            >
              {Array.from({ length: WORD_LENGTH }, (_, colIndex) => {
                const rawLetter = submittedGuess
                  ? submittedGuess[colIndex]
                  : isCurrentRow
                    ? currentGuess[colIndex] ?? ''
                    : '';
                const hintedLetter = isCurrentRow ? progress.revealedHints[colIndex] : undefined;
                const status = rowEval ? rowEval[colIndex] : null;
                const isPopping = isCurrentRow && poppingIndex === colIndex && rawLetter !== '';

                let tileClasses =
                  'border-[#ffe0b2]/14 border-t-[#ffe8c8]/22 border-b-[#0a0604] bg-[#241a13] text-[#faf3e7]';
                let ariaState = 'empty';

                if (status === 'correct') {
                  tileClasses =
                    'border-emerald-300 border-b-[#047857] bg-emerald-500 text-zinc-950 shadow-[0_0_14px_rgba(16,185,129,0.35)]';
                  ariaState = 'correct position';
                } else if (status === 'present') {
                  tileClasses =
                    'border-amber-200 border-b-[#92400e] bg-amber-400 text-zinc-950 shadow-[0_0_12px_rgba(245,158,11,0.3)]';
                  ariaState = 'wrong position';
                } else if (status === 'absent') {
                  tileClasses = 'border-[#ffe0b2]/6 border-b-[#0a0604] bg-[#16100b] text-[#7a6957]';
                  ariaState = 'not in word';
                } else if (rawLetter) {
                  tileClasses =
                    'border-amber-400/75 border-t-amber-200/80 border-b-[#0a0604] bg-[#36271d] text-[#faf3e7]';
                  ariaState = 'entered';
                } else if (hintedLetter) {
                  tileClasses =
                    'border-emerald-400/55 border-dashed border-b-emerald-700/70 bg-emerald-500/14 text-emerald-300/90';
                  ariaState = `hint ${hintedLetter}`;
                }

                return (
                  <div
                    key={colIndex}
                    role="gridcell"
                    aria-label={`${rawLetter || hintedLetter || 'blank'} ${ariaState}`}
                    style={isRevealing ? { animationDelay: `${colIndex * 85}ms` } : undefined}
                    className={`wood-bevel-tile relative flex aspect-square items-center justify-center rounded-xl border font-display text-[26px] font-extrabold uppercase select-none transition-colors duration-150 ${tileClasses} ${
                      isPopping ? 'animate-tile-pop' : ''
                    } ${isRevealing ? 'animate-tile-flip' : ''}`}
                  >
                    <span>{rawLetter || hintedLetter || ''}</span>
                    {status === 'correct' && (
                      <span
                        className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-zinc-950/55"
                        aria-hidden="true"
                      />
                    )}
                    {status === 'present' && (
                      <span
                        className="absolute right-1 top-1 h-1.5 w-1.5 rotate-45 bg-zinc-950/55"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* Legend + Tactile Beveled Wooden Keyboard */}
      <div className="flex flex-col gap-2">
        {progress.status === 'playing' && (
          <div className="flex items-center justify-between gap-2 px-0.5 text-[11px] text-[#c5b39b]">
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-xs bg-emerald-500" aria-hidden="true" />
              <span>Exact</span>
              <span className="ml-1.5 inline-block h-2.5 w-2.5 rotate-45 rounded-[1px] bg-amber-400" aria-hidden="true" />
              <span>Wrong spot</span>
              <span className="ml-1.5 inline-block h-2.5 w-2.5 rounded-xs bg-[#3a2c22]" aria-hidden="true" />
              <span>Miss</span>
            </span>
            <span className="font-mono-num">
              {progress.guesses.length}/{MAX_ATTEMPTS}
            </span>
          </div>
        )}

        <div className="flex flex-col gap-1.5 select-none" aria-label="On-screen keyboard">
          {KEYBOARD_ROWS.map((row, rowIdx) => (
            <div key={rowIdx} className="flex justify-center gap-1.5">
              {row.map((key) => {
                const isWide = key === 'ENTER' || key === 'DEL';
                const status = !isWide ? keyStatuses[key] : undefined;

                let keyClass =
                  'bg-gradient-to-b from-[#392a20] to-[#2a1f17] text-[#faf3e7] border-[#ffe0b2]/18 border-t-[#ffe8c8]/28 border-b-[#0a0604] hover:from-[#443226] hover:to-[#32241b]';

                if (status === 'correct') {
                  keyClass = 'bg-emerald-500 text-zinc-950 border-emerald-300 border-b-[#047857]';
                } else if (status === 'present') {
                  keyClass = 'bg-amber-400 text-zinc-950 border-amber-200 border-b-[#92400e]';
                } else if (status === 'absent') {
                  keyClass = 'bg-[#17110d] text-[#7a6957] border-[#ffe0b2]/6 border-b-[#090604]';
                } else if (key === 'ENTER') {
                  keyClass =
                    'bg-amber-500 text-zinc-950 border-amber-200/80 border-b-[#92400e] hover:bg-amber-400 font-bold';
                }

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleKeyPress(key)}
                    aria-label={key === 'DEL' ? 'Delete letter' : key === 'ENTER' ? 'Submit guess' : key}
                    className={`btn-tactile wood-bevel flex h-[48px] items-center justify-center rounded-lg border text-sm font-semibold focus-visible:outline-2 focus-visible:outline-amber-400 ${
                      isWide ? 'min-w-[54px] flex-[1.45] px-2 text-[11px] tracking-wide' : 'flex-1'
                    } ${keyClass}`}
                  >
                    {key === 'DEL' ? <Delete className="h-4.5 w-4.5" /> : key}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Screenshot-Ready Daily Summary Card */}
      {showResultModal && progress.status !== 'playing' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Daily Challenge result"
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 px-4 backdrop-blur-sm animate-fade-in"
        >
          <div className="arcade-card w-full max-w-[385px] rounded-2xl border-emerald-400/40 p-5 text-center shadow-[0_0_40px_rgba(16,185,129,0.2)] animate-sheet-up">
            <div className="flex items-center justify-between text-[11px] font-medium text-[#c5b39b]">
              <span className="font-display font-bold text-[#faf3e7]">Daily Desi Brain</span>
              <span>
                #{puzzleNumber} · {entry.category}
              </span>
            </div>

            <div className="mt-3 rounded-xl border border-amber-400/40 bg-amber-500/14 px-4 py-2.5">
              <p className="text-[11px] font-semibold tracking-wide text-amber-300">Daily Rank</p>
              <h2 className="font-display text-2xl font-extrabold text-[#faf3e7]">{rank.title}</h2>
              <p className="mt-0.5 text-xs text-amber-100/85">{rank.tagline}</p>
            </div>

            <div className="mt-4 flex justify-center gap-1.5" aria-label={`Target word ${targetWord}`}>
              {targetWord.split('').map((letter, idx) => (
                <span
                  key={idx}
                  className="wood-bevel-tile font-display flex h-11 w-11 items-center justify-center rounded-lg border border-emerald-300 border-b-[#047857] bg-emerald-500 text-xl font-extrabold text-zinc-950"
                >
                  {letter}
                </span>
              ))}
            </div>

            <p className="mt-3 text-xs leading-relaxed text-[#e9dec9]">{entry.funFact}</p>

            <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-[#ffe0b2]/12 bg-[#160f0b]/65 py-3 text-center">
              <div>
                <p className="font-mono-num text-xl font-bold text-[#faf3e7]">
                  {progress.status === 'won' ? `${progress.guesses.length}/6` : 'X/6'}
                </p>
                <p className="text-[11px] text-[#c5b39b]">Guesses</p>
              </div>
              <div>
                <p className="font-mono-num text-xl font-bold text-amber-400">{dailyStreak}</p>
                <p className="text-[11px] text-[#c5b39b]">Streak</p>
              </div>
              <div>
                <p className="font-mono-num text-base font-bold leading-7 text-emerald-400">{countdown}</p>
                <p className="text-[11px] text-[#c5b39b]">Next Word</p>
              </div>
            </div>

            <p className="mt-3 text-[11px] text-[#c5b39b]">
              Share your 9:16 card &amp; tag <span className="font-semibold text-amber-300">{SHOUTOUT_HANDLE}</span> on
              IG Story
            </p>

            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                disabled={generatingStory}
                onClick={handleShareInstaStory}
                className="btn-tactile wood-bevel flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-amber-200/80 border-b-[#92400e] bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 px-4 text-sm font-extrabold text-zinc-950 hover:brightness-105 disabled:opacity-65"
              >
                <Instagram className="h-4.5 w-4.5" />
                <span>{generatingStory ? 'Creating 9:16 Card...' : 'Share to Insta Story'}</span>
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleShare}
                  className="btn-tactile wood-bevel flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#ffe0b2]/18 border-b-[#0a0604] bg-[#33251c] px-3 text-xs font-semibold text-[#faf3e7] hover:bg-[#3d2c21]"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Share2 className="h-3.5 w-3.5 text-amber-400" />
                  )}
                  <span>{copied ? 'Copied!' : 'Copy Grid'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowResultModal(false);
                    onSwitchToTrivia();
                  }}
                  className="btn-tactile wood-bevel flex h-10 items-center justify-center gap-1.5 rounded-xl border border-emerald-300/65 border-b-[#047857] bg-emerald-500 px-3 text-xs font-bold text-zinc-950 hover:bg-emerald-400"
                >
                  <Zap className="h-3.5 w-3.5" />
                  <span>Trivia Rush</span>
                </button>
              </div>
              <div className="flex items-center justify-between pt-0.5 text-xs">
                <button
                  type="button"
                  onClick={onOpenShoutout}
                  className="btn-tactile font-semibold text-amber-300 hover:text-amber-200"
                >
                  Shoutout rules (11.6k+ IG)
                </button>
                <button
                  type="button"
                  onClick={() => setShowResultModal(false)}
                  className="btn-tactile font-medium text-[#c5b39b] hover:text-[#faf3e7]"
                >
                  View board
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
