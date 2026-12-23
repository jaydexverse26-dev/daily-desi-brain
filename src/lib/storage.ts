import type { DailyProgress, LetterStatus, PlayerStats } from './types';

const STATS_KEY = 'ddb_player_stats_v1';
const DAILY_KEY = 'ddb_daily_progress_v1';

const DEFAULT_STATS: PlayerStats = {
  highScore: 0,
  dailyStreak: 0,
  bestStreak: 0,
  totalCoins: 50,
  lastDailyWinDate: null,
  totalDailyWins: 0,
  totalTriviaAnswered: 0,
  muted: false,
  bgmMuted: false,
  dailyWinHistory: [],
  claimedMilestones: [],
  quickTipDismissed: false,
};

export interface StreakMilestone {
  days: number;
  coins: number;
  label: string;
}

export const STREAK_MILESTONES: StreakMilestone[] = [
  { days: 3, coins: 50, label: 'Chai Starter' },
  { days: 5, coins: 100, label: 'Big Brain Energy' },
  { days: 7, coins: 250, label: 'Legend Bhai Crown' },
];

export function getTodayDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getYesterdayDateKey(date: Date = new Date()): string {
  const prev = new Date(date);
  prev.setDate(prev.getDate() - 1);
  return getTodayDateKey(prev);
}

/** Deterministic daily puzzle index so every player gets the same word per day. */
export function getDailyWordIndex(totalWords: number, date: Date = new Date()): number {
  const epoch = Date.UTC(2026, 0, 1);
  const todayUtc = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const dayDiff = Math.floor((todayUtc - epoch) / 86_400_000);
  const normalized = ((dayDiff % totalWords) + totalWords) % totalWords;
  return normalized;
}

export function getDailyPuzzleNumber(date: Date = new Date()): number {
  const epoch = Date.UTC(2026, 0, 1);
  const todayUtc = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.max(1, Math.floor((todayUtc - epoch) / 86_400_000) + 1);
}

export function loadStats(): PlayerStats {
  try {
    const raw = window.localStorage.getItem(STATS_KEY);
    if (!raw) return { ...DEFAULT_STATS };
    const parsed = JSON.parse(raw) as Partial<PlayerStats>;
    return {
      highScore: typeof parsed.highScore === 'number' ? parsed.highScore : DEFAULT_STATS.highScore,
      dailyStreak: typeof parsed.dailyStreak === 'number' ? parsed.dailyStreak : DEFAULT_STATS.dailyStreak,
      bestStreak: typeof parsed.bestStreak === 'number' ? parsed.bestStreak : DEFAULT_STATS.bestStreak,
      totalCoins: typeof parsed.totalCoins === 'number' ? parsed.totalCoins : DEFAULT_STATS.totalCoins,
      lastDailyWinDate: typeof parsed.lastDailyWinDate === 'string' ? parsed.lastDailyWinDate : null,
      totalDailyWins: typeof parsed.totalDailyWins === 'number' ? parsed.totalDailyWins : DEFAULT_STATS.totalDailyWins,
      totalTriviaAnswered:
        typeof parsed.totalTriviaAnswered === 'number' ? parsed.totalTriviaAnswered : DEFAULT_STATS.totalTriviaAnswered,
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : DEFAULT_STATS.muted,
      bgmMuted: typeof parsed.bgmMuted === 'boolean' ? parsed.bgmMuted : DEFAULT_STATS.bgmMuted,
      dailyWinHistory: Array.isArray(parsed.dailyWinHistory)
        ? parsed.dailyWinHistory.filter((d): d is string => typeof d === 'string')
        : parsed.lastDailyWinDate
          ? [parsed.lastDailyWinDate]
          : [],
      claimedMilestones: Array.isArray(parsed.claimedMilestones)
        ? parsed.claimedMilestones.filter((n): n is number => typeof n === 'number')
        : [],
      quickTipDismissed: typeof parsed.quickTipDismissed === 'boolean' ? parsed.quickTipDismissed : false,
    };
  } catch {
    return { ...DEFAULT_STATS };
  }
}

export function saveStats(stats: PlayerStats): void {
  try {
    window.localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota or privacy mode errors gracefully.
  }
}

export function loadDailyProgress(totalWords: number): DailyProgress {
  const today = getTodayDateKey();
  const wordIndex = getDailyWordIndex(totalWords);

  try {
    const raw = window.localStorage.getItem(DAILY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DailyProgress;
      if (parsed && parsed.dateKey === today && Array.isArray(parsed.guesses)) {
        return {
          ...parsed,
          wordIndex,
          revealedHints: parsed.revealedHints ?? {},
          clueUnlocked: Boolean(parsed.clueUnlocked),
        };
      }
    }
  } catch {
    // Fall back to fresh progress for today.
  }

  return {
    dateKey: today,
    wordIndex,
    guesses: [],
    revealedHints: {},
    clueUnlocked: false,
    status: 'playing',
  };
}

export function saveDailyProgress(progress: DailyProgress): void {
  try {
    window.localStorage.setItem(DAILY_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota or privacy mode errors gracefully.
  }
}

/** Standard two-pass Wordle evaluation handling duplicate letters accurately. */
export function evaluateGuess(guess: string, target: string): LetterStatus[] {
  const g = guess.toUpperCase().split('');
  const t = target.toUpperCase().split('');
  const result: LetterStatus[] = Array(t.length).fill('absent');
  const remaining: Record<string, number> = {};

  for (let i = 0; i < t.length; i++) {
    if (g[i] === t[i]) {
      result[i] = 'correct';
    } else {
      remaining[t[i]] = (remaining[t[i]] ?? 0) + 1;
    }
  }

  for (let i = 0; i < t.length; i++) {
    if (result[i] === 'correct') continue;
    const letter = g[i];
    if (remaining[letter] && remaining[letter] > 0) {
      result[i] = 'present';
      remaining[letter] -= 1;
    }
  }

  return result;
}

export function buildWordleShareText(
  puzzleNumber: number,
  guesses: string[],
  target: string,
  won: boolean,
  streak: number
): string {
  const header = `Daily Desi Brain #${puzzleNumber} ${won ? guesses.length : 'X'}/6`;
  const grid = guesses
    .map((guess) =>
      evaluateGuess(guess, target)
        .map((status) => {
          if (status === 'correct') return '🟩';
          if (status === 'present') return '🟨';
          return '⬛';
        })
        .join('')
    )
    .join('\n');
  const footer = streak > 0 ? `🔥 Streak: ${streak} day${streak === 1 ? '' : 's'}` : 'Can you beat my score?';
  return `${header}\n\n${grid}\n\n${footer}`;
}

export function buildTriviaShareText(score: number, answered: number, bestCombo: number, highScore: number): string {
  const blocks = Math.min(10, Math.max(1, answered));
  const meter = '🟨'.repeat(Math.min(blocks, 5)) + (blocks > 5 ? '🟩'.repeat(blocks - 5) : '');
  return [
    `Daily Desi Brain — Trivia Rush`,
    `Score: ${score} · Best: ${highScore}`,
    `Correct: ${answered} · Max Combo: ×${bestCombo}`,
    meter,
    `Try beating my Desi trivia streak!`,
  ].join('\n');
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to execCommand inside restricted iframes.
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function getCountdownToMidnight(): string {
  const now = new Date();
  const next = new Date(now);
  next.setHours(24, 0, 0, 0);
  const diff = Math.max(0, next.getTime() - now.getTime());
  const h = String(Math.floor(diff / 3_600_000)).padStart(2, '0');
  const m = String(Math.floor((diff % 3_600_000) / 60_000)).padStart(2, '0');
  const s = String(Math.floor((diff % 60_000) / 1000)).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

export interface DesiRank {
  title: string;
  tagline: string;
}

export function getTriviaRankTitle(score: number, accuracyPct: number): DesiRank {
  if (score >= 4000 || (accuracyPct >= 90 && score >= 2000)) {
    return { title: 'Legend Bhai', tagline: 'Pure Desi brain power — screenshot banta hai!' };
  }
  if (score >= 2200 || accuracyPct >= 80) {
    return { title: 'Full Power Topper', tagline: 'Dost log poochenge: cheating ki kya?' };
  }
  if (score >= 1000 || accuracyPct >= 60) {
    return { title: 'Chai Pe Charcha Level', tagline: 'Strong vibes, thodi aur practice aur top!' };
  }
  if (score >= 300) {
    return { title: 'Average Backbencher', tagline: 'Pass ho gaya bhai, rishtedaar ko mat dikhana.' };
  }
  return { title: 'Neend Mein Khela', tagline: 'Ek kadak chai piyo aur rematch maaro!' };
}

export function getLastSevenDays(reference: Date = new Date()): { dateKey: string; dayShort: string; dayNum: number; isToday: boolean }[] {
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const items: { dateKey: string; dayShort: string; dayNum: number; isToday: boolean }[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(reference);
    d.setDate(d.getDate() - offset);
    items.push({
      dateKey: getTodayDateKey(d),
      dayShort: names[d.getDay()],
      dayNum: d.getDate(),
      isToday: offset === 0,
    });
  }
  return items;
}

export function getDailyRankTitle(won: boolean, attempts: number): DesiRank {
  if (!won) {
    return { title: 'So Close Yaar', tagline: 'Kal phir comeback karenge — full swag mein.' };
  }
  if (attempts === 1) {
    return { title: 'Telepathy Level', tagline: 'Ek hi chance mein? Legend Bhai!' };
  }
  if (attempts <= 2) {
    return { title: 'Full Power Topper', tagline: 'Dimag 5G speed pe chal raha hai.' };
  }
  if (attempts <= 4) {
    return { title: 'Chai Pe Charcha Level', tagline: 'Smooth solve — Story pe daalne layak!' };
  }
  return { title: 'Last Ball Six', tagline: 'Clutch finish like Dhoni!' };
}

