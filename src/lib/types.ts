export type GameMode = 'HOME' | 'DAILY' | 'TRIVIA';

export type LetterStatus = 'correct' | 'present' | 'absent';

export interface WordEntry {
  word: string;
  category: string;
  clue: string;
  funFact: string;
}

export interface TriviaQuestion {
  id: string;
  category: string;
  question: string;
  options: [string, string, string, string];
  answerIndex: number;
  explanation: string;
}

export interface GameContent {
  words: WordEntry[];
  trivia: TriviaQuestion[];
}

export interface DailyProgress {
  dateKey: string;
  wordIndex: number;
  guesses: string[];
  revealedHints: Record<number, string>;
  clueUnlocked: boolean;
  status: 'playing' | 'won' | 'lost';
  completedAt?: number;
}

export interface PlayerStats {
  highScore: number;
  dailyStreak: number;
  bestStreak: number;
  totalCoins: number;
  lastDailyWinDate: string | null;
  totalDailyWins: number;
  totalTriviaAnswered: number;
  muted: boolean;
  bgmMuted: boolean;
  dailyWinHistory: string[];
  claimedMilestones: number[];
  quickTipDismissed: boolean;
}

export interface AdOverlayState {
  bannerVisible: boolean;
  interstitialActive: boolean;
  interstitialSecondsLeft: number;
  rewardedActive: boolean;
  rewardedContext: string;
  rewardedReadyToClaim: boolean;
  rewardedSecondsLeft: number;
}
