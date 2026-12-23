import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Flame, Heart, Instagram, RotateCcw, Share2, Tv, X, Zap } from 'lucide-react';
import { ConfettiBurst } from './ConfettiBurst';
import { SHOUTOUT_HANDLE } from './ShoutoutModal';
import { AdManager } from '../lib/adManager';
import { sound } from '../lib/sound';
import { shareInstaStoryCard } from '../lib/storyCard';
import { buildTriviaShareText, copyToClipboard, getTriviaRankTitle } from '../lib/storage';
import type { TriviaQuestion } from '../lib/types';

interface TriviaRushProps {
  questions: TriviaQuestion[];
  highScore: number;
  dailyStreak: number;
  onRunFinished: (score: number, answered: number, coinsEarned: number) => void;
  onOpenShoutout: () => void;
  onToast: (message: string) => void;
}

const MAX_HEARTS = 3;
const QUESTION_TIME_SECONDS = 15;
const OPTION_LABELS = ['A', 'B', 'C', 'D'];

function shuffleQuestionOptions(q: TriviaQuestion): TriviaQuestion {
  const correctText = q.options[q.answerIndex];
  const opts = [...q.options] as [string, string, string, string];
  for (let i = opts.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [opts[i], opts[j]] = [opts[j], opts[i]];
  }
  return {
    ...q,
    options: opts,
    answerIndex: opts.indexOf(correctText),
  };
}

function shuffleQuestions(list: TriviaQuestion[]): TriviaQuestion[] {
  const copy = list.map(shuffleQuestionOptions);
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

type RushPhase = 'PLAYING' | 'FEEDBACK' | 'REVIVE_OFFER' | 'GAME_OVER';

interface FloatingPopup {
  id: number;
  text: string;
  subLabel: string | null;
  tone: 'correct' | 'combo' | 'wrong';
}

const WIN_REACTIONS = ['Aura +500', 'Kya baat hai bhai', 'W Move', 'Sahi khela!', 'No cap'];
const COMBO_REACTIONS = ['Bro cooked 🔥', 'Aura +1000', 'Main character!', 'Topper alert'];
const FAIL_REACTIONS = ['L Move 💀', 'System Hang', 'Average Backbencher', 'Bro fumbled'];

function pickRandom(items: string[]): string {
  return items[Math.floor(Math.random() * items.length)];
}

export function TriviaRush({
  questions,
  highScore,
  dailyStreak,
  onRunFinished,
  onOpenShoutout,
  onToast,
}: TriviaRushProps) {
  const [deck, setDeck] = useState<TriviaQuestion[]>(() => shuffleQuestions(questions));
  const [deckIndex, setDeckIndex] = useState(0);
  const [phase, setPhase] = useState<RushPhase>('PLAYING');
  const [hearts, setHearts] = useState(MAX_HEARTS);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(1);
  const [correctCount, setCorrectCount] = useState(0);
  const [totalAnswered, setTotalAnswered] = useState(0);
  const [timeLeft, setTimeLeft] = useState(QUESTION_TIME_SECONDS);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [removedOptions, setRemovedOptions] = useState<number[]>([]);
  const [hintUsedThisQ, setHintUsedThisQ] = useState(false);
  const [reviveUsed, setReviveUsed] = useState(false);
  const [timerPaused, setTimerPaused] = useState(false);
  const [copied, setCopied] = useState(false);
  const [lastAwardedPoints, setLastAwardedPoints] = useState(0);
  const [isNewHighScore, setIsNewHighScore] = useState(false);
  const [comboKey, setComboKey] = useState(0);
  const [confettiKey, setConfettiKey] = useState(0);
  const [popup, setPopup] = useState<FloatingPopup | null>(null);
  const [cardAnim, setCardAnim] = useState<'none' | 'correct' | 'wrong'>('none');
  const [generatingStory, setGeneratingStory] = useState(false);

  const feedbackTimerRef = useRef<number | null>(null);
  const runReportedRef = useRef(false);

  const currentQuestion = deck[deckIndex % deck.length];
  const multiplier = Math.min(5, Math.max(1, combo === 0 ? 1 : combo));
  const comboOnFire = combo >= 3;
  const accuracyPct = totalAnswered > 0 ? Math.round((correctCount / totalAnswered) * 100) : 0;
  const rank = getTriviaRankTitle(score, accuracyPct);

  const clearFeedbackTimer = useCallback(() => {
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearFeedbackTimer, [clearFeedbackTimer]);

  const finishRun = useCallback(() => {
    if (!runReportedRef.current) {
      runReportedRef.current = true;
      const coinsEarned = Math.max(10, correctCount * 8 + (bestCombo >= 3 ? bestCombo * 4 : 0));
      setIsNewHighScore(score > highScore);
      onRunFinished(score, correctCount, coinsEarned);
    }
    AdManager.showInterstitial(() => {
      setPhase('GAME_OVER');
    });
  }, [bestCombo, correctCount, highScore, onRunFinished, score]);

  const advanceQuestion = useCallback(() => {
    clearFeedbackTimer();
    setSelectedOption(null);
    setRemovedOptions([]);
    setHintUsedThisQ(false);
    setTimeLeft(QUESTION_TIME_SECONDS);
    setLastAwardedPoints(0);
    setCardAnim('none');
    setPopup(null);

    setDeckIndex((prev) => {
      const next = prev + 1;
      if (next >= deck.length) {
        setDeck(shuffleQuestions(questions));
        return 0;
      }
      return next;
    });
    setPhase('PLAYING');
  }, [clearFeedbackTimer, deck.length, questions]);

  const resolveAnswer = useCallback(
    (optionIndex: number | null) => {
      if (phase !== 'PLAYING') return;

      const isCorrect = optionIndex !== null && optionIndex === currentQuestion.answerIndex;
      setSelectedOption(optionIndex);
      setTotalAnswered((prev) => prev + 1);

      if (isCorrect) {
        const nextCombo = combo + 1;
        const nextMultiplier = Math.min(5, nextCombo);
        const speedBonus = Math.round(timeLeft * 4);
        const points = (100 + speedBonus) * nextMultiplier;

        setCombo(nextCombo);
        setComboKey((k) => k + 1);
        setBestCombo((prev) => Math.max(prev, nextMultiplier));
        setScore((prev) => prev + points);
        setCorrectCount((prev) => prev + 1);
        setLastAwardedPoints(points);
        setCardAnim('correct');
        const isHighCombo = nextCombo >= 3;
        setPopup({
          id: Date.now(),
          text: `+${points}`,
          subLabel: isHighCombo
            ? `${pickRandom(COMBO_REACTIONS)} · ×${nextMultiplier}`
            : nextCombo === 2
              ? `${pickRandom(WIN_REACTIONS)} · ×2`
              : pickRandom(WIN_REACTIONS),
          tone: isHighCombo ? 'combo' : 'correct',
        });

        if (nextCombo > 0 && nextCombo % 5 === 0) {
          setConfettiKey((k) => k + 1);
          sound.playVictory();
          sound.haptic([18, 25, 28]);
        } else {
          sound.playCorrect(nextCombo);
          sound.haptic(14);
        }

        setPhase('FEEDBACK');

        feedbackTimerRef.current = window.setTimeout(() => {
          advanceQuestion();
        }, 1250);
      } else {
        const nextHearts = Math.max(0, hearts - 1);
        setHearts(nextHearts);
        setCombo(0);
        setLastAwardedPoints(0);
        setCardAnim('wrong');
        setPopup({
          id: Date.now(),
          text: optionIndex === null ? 'Time Up!' : 'Oof!',
          subLabel: pickRandom(FAIL_REACTIONS),
          tone: 'wrong',
        });
        sound.playWrong();
        sound.haptic([20, 30, 20]);
        setPhase('FEEDBACK');

        feedbackTimerRef.current = window.setTimeout(() => {
          if (nextHearts === 0) {
            if (!reviveUsed) {
              setPhase('REVIVE_OFFER');
            } else {
              finishRun();
            }
          } else {
            advanceQuestion();
          }
        }, 1550);
      }
    },
    [advanceQuestion, combo, currentQuestion.answerIndex, finishRun, hearts, phase, reviveUsed, timeLeft]
  );

  useEffect(() => {
    if (phase !== 'PLAYING' || timerPaused) return;

    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        const next = Number((prev - 0.1).toFixed(1));
        if (next <= 5.0 && next > 0 && Math.abs(next - Math.round(next)) < 0.05) {
          sound.playTick(true);
        }
        if (next <= 0) {
          window.clearInterval(id);
          return 0;
        }
        return next;
      });
    }, 100);

    return () => window.clearInterval(id);
  }, [phase, timerPaused, deckIndex]);

  useEffect(() => {
    if (phase === 'PLAYING' && timeLeft === 0) {
      resolveAnswer(null);
    }
  }, [phase, resolveAnswer, timeLeft]);

  const handleWatchAdForHint = () => {
    if (phase !== 'PLAYING' || hintUsedThisQ) return;

    setTimerPaused(true);
    AdManager.showRewarded(
      () => {
        const wrongIndices = [0, 1, 2, 3].filter((idx) => idx !== currentQuestion.answerIndex);
        for (let i = wrongIndices.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [wrongIndices[i], wrongIndices[j]] = [wrongIndices[j], wrongIndices[i]];
        }
        setRemovedOptions(wrongIndices.slice(0, 2));
        setHintUsedThisQ(true);
        setTimerPaused(false);
        sound.playHint();
        onToast('50:50 Hint applied — 2 wrong options removed');
      },
      () => {
        setTimerPaused(false);
        onToast('Hint cancelled — timer resumed');
      },
      '50:50 Remove 2 Wrong Options'
    );
  };

  const handleWatchAdToRevive = () => {
    AdManager.showRewarded(
      () => {
        sound.playVictory();
        setHearts(1);
        setReviveUsed(true);
        onToast('Revived! +1 Heart restored');
        advanceQuestion();
      },
      () => {
        onToast('Revive cancelled');
      },
      'Revive with +1 Heart'
    );
  };

  const handleRestart = () => {
    clearFeedbackTimer();
    runReportedRef.current = false;
    setDeck(shuffleQuestions(questions));
    setDeckIndex(0);
    setPhase('PLAYING');
    setHearts(MAX_HEARTS);
    setScore(0);
    setCombo(0);
    setBestCombo(1);
    setCorrectCount(0);
    setTotalAnswered(0);
    setTimeLeft(QUESTION_TIME_SECONDS);
    setSelectedOption(null);
    setRemovedOptions([]);
    setHintUsedThisQ(false);
    setReviveUsed(false);
    setTimerPaused(false);
    setLastAwardedPoints(0);
    setIsNewHighScore(false);
    setCopied(false);
    setCardAnim('none');
    setPopup(null);
    sound.playPop();
  };

  const handleShare = async () => {
    const text = `${buildTriviaShareText(score, correctCount, bestCombo, Math.max(highScore, score))}\nRank: ${rank.title} (${accuracyPct}% accuracy)`;
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopied(true);
      sound.playPop();
      onToast('Copied Trivia Rush score');
      window.setTimeout(() => setCopied(false), 2000);
    } else {
      onToast('Could not copy automatically');
    }
  };

  const handleShareInstaStory = async () => {
    if (generatingStory) return;
    setGeneratingStory(true);
    sound.playPop();
    const outcome = await shareInstaStoryCard({
      mode: 'TRIVIA',
      score,
      bestCombo,
      accuracyPct,
      dailyStreak,
      correctCount,
      totalAnswered,
      rankTitle: rank.title,
      rankTagline: rank.tagline,
      isNewHighScore,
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

  const timeRatio = Math.max(0, Math.min(1, timeLeft / QUESTION_TIME_SECONDS));
  const timerUrgent = timeLeft <= 5;

  return (
    <div className="relative flex flex-1 flex-col justify-between gap-4 px-4 pt-3 pb-4">
      <ConfettiBurst triggerKey={confettiKey} />

      {/* Top HUD: Hearts, Live Combo Fire Score, Glowing 15s Timer Bar */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5" aria-label={`${hearts} of ${MAX_HEARTS} hearts remaining`}>
            {Array.from({ length: MAX_HEARTS }, (_, i) => {
              const alive = i < hearts;
              return (
                <Heart
                  key={i}
                  className={`h-5 w-5 transition-all duration-200 ${
                    alive
                      ? 'fill-rose-500 text-rose-500 drop-shadow-[0_0_6px_rgba(244,63,94,0.5)]'
                      : 'text-[#4e3b2e] scale-90 opacity-60'
                  }`}
                />
              );
            })}
          </div>

          <div className="flex items-center gap-2.5">
            {combo >= 2 && (
              <span
                key={comboKey}
                className={`animate-combo-bounce inline-flex items-center gap-1 rounded-lg px-2 py-1 font-mono-num text-xs font-extrabold ${
                  comboOnFire
                    ? 'border border-amber-400/70 bg-amber-500/20 text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.45)]'
                    : 'text-amber-400'
                }`}
              >
                {comboOnFire ? (
                  <Flame className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                ) : (
                  <Zap className="h-3.5 w-3.5 fill-amber-400" aria-hidden="true" />
                )}
                <span>×{multiplier}</span>
              </span>
            )}

            <div
              className={`rounded-xl border px-3 py-1 text-right transition-all duration-200 ${
                comboOnFire
                  ? 'animate-combo-fire border-amber-400/80 bg-amber-500/14'
                  : 'border-[#ffe0b2]/15 bg-[#241a13]/90 shadow-[inset_0_1px_0_rgba(255,240,215,0.1)]'
              }`}
            >
              <p className="font-mono-num text-xl font-bold leading-none text-[#faf3e7]">{score}</p>
              <p className="mt-0.5 text-[10px] text-[#c5b39b]">Best {Math.max(highScore, score)}</p>
            </div>
          </div>
        </div>

        {/* Carved Channel 15s Timer Bar */}
        <div className="flex items-center gap-2.5">
          <div className="h-2.5 flex-1 overflow-hidden rounded-full border border-[#ffe0b2]/15 bg-[#120d09] p-[1px] shadow-[inset_0_1px_3px_rgba(0,0,0,0.85)]">
            <div
              className={`h-full w-full origin-left rounded-full transition-colors duration-200 ${
                timerUrgent
                  ? 'animate-timer-urgent bg-gradient-to-r from-rose-600 to-rose-400 shadow-[0_0_12px_rgba(244,63,94,0.8)]'
                  : 'bg-gradient-to-r from-amber-600 via-amber-400 to-yellow-300 shadow-[0_0_10px_rgba(245,158,11,0.45)]'
              }`}
              style={{ transform: `scaleX(${timeRatio})` }}
            />
          </div>
          <span
            className={`font-mono-num w-9 text-right text-xs font-bold ${
              timerUrgent ? 'animate-timer-urgent text-rose-400' : 'text-[#e9dec9]'
            }`}
          >
            {Math.ceil(timeLeft)}s
          </span>
        </div>
      </div>

      {/* Carved Walnut Question Card & Raised Beveled Option Buttons */}
      <div className="relative flex flex-1 flex-col justify-center gap-4">
        {popup && (
          <div
            key={popup.id}
            aria-hidden="true"
            className="animate-float-up pointer-events-none fixed left-1/2 top-[27%] z-40 flex flex-col items-center gap-1 text-center"
          >
            <span
              className={`font-display text-2xl font-extrabold ${
                popup.tone === 'wrong'
                  ? 'text-rose-400 drop-shadow-[0_2px_12px_rgba(244,63,94,0.75)]'
                  : popup.tone === 'combo'
                    ? 'text-amber-300 drop-shadow-[0_2px_14px_rgba(245,158,11,0.8)]'
                    : 'text-emerald-400 drop-shadow-[0_2px_12px_rgba(16,185,129,0.75)]'
              }`}
            >
              {popup.text}
            </span>
            {popup.subLabel && (
              <span
                className={`rounded-lg border px-2.5 py-0.5 text-xs font-extrabold tracking-wide whitespace-nowrap ${
                  popup.tone === 'wrong'
                    ? 'border-rose-400/55 bg-[#241013]/95 text-rose-200 shadow-[0_0_14px_rgba(244,63,94,0.45)]'
                    : 'border-amber-400/55 bg-[#1c130d]/95 text-amber-300 shadow-[0_0_14px_rgba(245,158,11,0.5)]'
                }`}
              >
                {popup.subLabel}
              </span>
            )}
          </div>
        )}

        <div
          key={`card-${deckIndex}-${cardAnim}`}
          className={`arcade-card rounded-2xl p-5 transition-colors duration-200 ${
            cardAnim === 'correct'
              ? 'animate-card-correct border-emerald-400/70'
              : cardAnim === 'wrong'
                ? 'animate-card-wrong border-rose-500/75'
                : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-xs text-[#d9cbb6]">
            <span className="font-semibold">
              {currentQuestion.category} · Q{totalAnswered + (phase === 'PLAYING' ? 1 : 0)}
            </span>
            {phase === 'PLAYING' && (
              <button
                type="button"
                disabled={hintUsedThisQ}
                onClick={handleWatchAdForHint}
                className="btn-tactile wood-bevel inline-flex h-8 items-center gap-1.5 rounded-lg border border-amber-300/45 border-b-[#78350f] bg-amber-500/18 px-2.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/28 disabled:cursor-not-allowed disabled:opacity-35 whitespace-nowrap"
              >
                <Tv className="h-3 w-3 shrink-0" />
                <span>{hintUsedThisQ ? 'Hint used' : '50:50 Ad Hint'}</span>
              </button>
            )}
          </div>

          <h2 className="font-display mt-3 text-[20px] font-bold leading-snug text-[#faf3e7] [text-wrap:balance]">
            {currentQuestion.question}
          </h2>
        </div>

        {/* 4 Raised Beveled Option Pieces */}
        <div className="flex flex-col gap-2.5">
          {currentQuestion.options.map((option, idx) => {
            const isRemoved = removedOptions.includes(idx);
            const isCorrect = idx === currentQuestion.answerIndex;
            const isSelected = selectedOption === idx;

            let optionClass =
              'border-[#ffe0b2]/18 border-t-[#ffe8c8]/28 border-b-[#0a0604] bg-gradient-to-b from-[#34261c] to-[#261b14] text-[#faf3e7] hover:from-[#3e2e22] hover:to-[#2e2118] hover:border-amber-400/55';

            if (phase === 'FEEDBACK') {
              if (isCorrect) {
                optionClass =
                  'border-emerald-300 border-b-[#047857] bg-emerald-500 text-zinc-950 shadow-[0_0_20px_rgba(16,185,129,0.45)]';
              } else if (isSelected && !isCorrect) {
                optionClass =
                  'border-rose-300 border-b-[#9f1239] bg-rose-500 text-white shadow-[0_0_18px_rgba(244,63,94,0.45)]';
              } else {
                optionClass = 'border-[#ffe0b2]/8 border-b-[#0a0604] bg-[#1a130e]/75 text-[#8a7865] opacity-55';
              }
            } else if (isRemoved) {
              optionClass =
                'border-[#ffe0b2]/6 border-b-[#0a0604] bg-[#18110c]/60 text-[#70604f] line-through opacity-35 cursor-not-allowed';
            }

            return (
              <button
                key={idx}
                type="button"
                disabled={phase !== 'PLAYING' || isRemoved}
                onClick={() => resolveAnswer(idx)}
                className={`btn-tactile wood-bevel flex min-h-[54px] w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-[15px] font-semibold focus-visible:outline-2 focus-visible:outline-amber-400 ${optionClass}`}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span
                    className={`font-mono-num flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                      phase === 'FEEDBACK' && isCorrect
                        ? 'bg-zinc-950/20 text-zinc-950'
                        : phase === 'FEEDBACK' && isSelected
                          ? 'bg-white/20 text-white'
                          : 'border border-[#ffe0b2]/15 bg-[#1b130e]/75 text-amber-300'
                    }`}
                  >
                    {OPTION_LABELS[idx]}
                  </span>
                  <span className="leading-snug">{option}</span>
                </span>
                {phase === 'FEEDBACK' && isCorrect && <Check className="h-5 w-5 shrink-0" />}
                {phase === 'FEEDBACK' && isSelected && !isCorrect && <X className="h-5 w-5 shrink-0" />}
              </button>
            );
          })}
        </div>

        {/* Instant Feedback Explanation Bar */}
        <div className="min-h-[60px]">
          {phase === 'FEEDBACK' && (
            <div
              className={`animate-sheet-up flex items-start justify-between gap-3 rounded-xl border px-3.5 py-2.5 ${
                selectedOption === currentQuestion.answerIndex
                  ? 'border-emerald-500/40 bg-emerald-950/45'
                  : 'border-rose-500/40 bg-rose-950/45'
              }`}
            >
              <div className="min-w-0 text-xs leading-relaxed">
                <p
                  className={`font-bold ${
                    selectedOption === currentQuestion.answerIndex ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {selectedOption === currentQuestion.answerIndex
                    ? `Sahi jawab! +${lastAwardedPoints} pts`
                    : selectedOption === null
                      ? 'Time up! -1 Heart'
                      : 'Oops! Galat jawab (-1 Heart)'}
                </p>
                <p className="mt-0.5 text-[#faf3e7]/90">{currentQuestion.explanation}</p>
              </div>
              {hearts > 0 && (
                <button
                  type="button"
                  onClick={advanceQuestion}
                  className="btn-tactile shrink-0 rounded-lg border border-amber-300/35 bg-amber-500/20 px-2.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/30"
                >
                  Next
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Revive Offer Modal */}
      {phase === 'REVIVE_OFFER' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Revive offer"
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 px-4 backdrop-blur-sm animate-fade-in"
        >
          <div className="arcade-card w-full max-w-[360px] rounded-2xl p-6 text-center shadow-2xl animate-sheet-up">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/20 text-rose-400 shadow-[0_0_18px_rgba(244,63,94,0.3)]">
              <Heart className="h-6 w-6 fill-current" />
            </div>
            <h2 className="font-display text-2xl font-extrabold text-[#faf3e7]">Out of Hearts!</h2>
            <p className="mt-1.5 text-sm text-[#d9cbb6]">
              You hit <span className="font-mono-num font-bold text-amber-400">{score}</span> pts. Keep the run alive
              with 1 extra heart?
            </p>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleWatchAdToRevive}
                className="btn-tactile wood-bevel flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-emerald-300/70 border-b-[#047857] bg-emerald-500 px-4 text-sm font-bold text-zinc-950 hover:bg-emerald-400"
              >
                <Tv className="h-4.5 w-4.5" />
                <span>Watch Ad to Revive</span>
              </button>
              <button
                type="button"
                onClick={finishRun}
                className="btn-tactile wood-bevel flex h-11 w-full items-center justify-center rounded-xl border border-[#ffe0b2]/15 border-b-[#0a0604] bg-[#33251c] text-sm font-medium text-[#e9dec9] hover:bg-[#3d2c21]"
              >
                No thanks, see my rank
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Screenshot-Ready Post-Round Summary Card */}
      {phase === 'GAME_OVER' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Trivia Rush summary"
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 px-4 backdrop-blur-sm animate-fade-in"
        >
          <div className="arcade-card w-full max-w-[385px] rounded-2xl border-amber-400/45 p-5 text-center shadow-[0_0_45px_rgba(245,158,11,0.22)] animate-sheet-up">
            <div className="flex items-center justify-between text-[11px] font-medium text-[#c5b39b]">
              <span className="font-display font-bold text-[#faf3e7]">Daily Desi Brain</span>
              <span>{isNewHighScore ? 'New High Score' : 'Trivia Rush'}</span>
            </div>

            <div className="mt-3 rounded-xl border border-amber-400/40 bg-amber-500/14 px-4 py-3">
              <p className="text-[11px] font-semibold tracking-wide text-amber-300">Your Desi Rank</p>
              <h2 className="font-display mt-0.5 text-2xl font-extrabold text-[#faf3e7]">{rank.title}</h2>
              <p className="mt-0.5 text-xs text-amber-100/85">{rank.tagline}</p>
            </div>

            <div className="mt-4">
              <p className="font-mono-num text-5xl font-extrabold tracking-tight text-[#faf3e7]">{score}</p>
              <p className="mt-1 text-xs text-[#c5b39b]">Best Score: {Math.max(highScore, score)}</p>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-[#ffe0b2]/12 bg-[#160f0b]/65 py-3 text-center">
              <div>
                <p className="font-mono-num text-xl font-bold text-amber-400">×{bestCombo}</p>
                <p className="text-[11px] text-[#c5b39b]">Best Combo</p>
              </div>
              <div>
                <p className="font-mono-num text-xl font-bold text-emerald-400">{accuracyPct}%</p>
                <p className="text-[11px] text-[#c5b39b]">Accuracy</p>
              </div>
              <div>
                <p className="font-mono-num text-xl font-bold text-[#faf3e7]">
                  {correctCount}/{totalAnswered}
                </p>
                <p className="text-[11px] text-[#c5b39b]">Correct</p>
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
              <button
                type="button"
                onClick={handleRestart}
                className="btn-tactile wood-bevel flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-emerald-300/65 border-b-[#047857] bg-emerald-500 px-4 text-sm font-bold text-zinc-950 hover:bg-emerald-400"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Play Again</span>
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleShare}
                  className="btn-tactile wood-bevel flex h-9.5 items-center justify-center gap-1.5 rounded-xl border border-[#ffe0b2]/18 border-b-[#0a0604] bg-[#33251c] px-3 text-xs font-semibold text-[#faf3e7] hover:bg-[#3d2c21]"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Share2 className="h-3.5 w-3.5 text-amber-400" />
                  )}
                  <span>{copied ? 'Copied!' : 'Copy Score'}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenShoutout}
                  className="btn-tactile wood-bevel flex h-9.5 items-center justify-center gap-1.5 rounded-xl border border-amber-400/40 border-b-[#78350f] bg-amber-500/15 px-3 text-xs font-semibold text-amber-200 hover:bg-amber-500/24"
                >
                  <Instagram className="h-3.5 w-3.5 text-amber-400" />
                  <span>Shoutout Rules</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
