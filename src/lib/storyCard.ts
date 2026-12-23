import { copyToClipboard, evaluateGuess } from './storage';

const SHOUTOUT_HANDLE = '@jaydexverse26';
const CARD_WIDTH = 1080;
const CARD_HEIGHT = 1920;

export interface TriviaStoryData {
  mode: 'TRIVIA';
  score: number;
  bestCombo: number;
  accuracyPct: number;
  dailyStreak: number;
  correctCount: number;
  totalAnswered: number;
  rankTitle: string;
  rankTagline: string;
  isNewHighScore?: boolean;
}

export interface DailyStoryData {
  mode: 'DAILY';
  puzzleNumber: number;
  category: string;
  won: boolean;
  guesses: string[];
  targetWord: string;
  dailyStreak: number;
  score: number;
  bestCombo: number;
  accuracyPct: number;
  rankTitle: string;
  rankTagline: string;
}

export type StoryCardData = TriviaStoryData | DailyStoryData;

export type ShareStoryOutcome = 'shared' | 'downloaded' | 'cancelled' | 'failed';

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawWoodGrainBackground(ctx: CanvasRenderingContext2D): void {
  // Base polished dark-walnut gradient
  const base = ctx.createLinearGradient(0, 0, 0, CARD_HEIGHT);
  base.addColorStop(0, '#281b12');
  base.addColorStop(0.45, '#19110c');
  base.addColorStop(1, '#0f0a07');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // Subtle procedural wood-grain streaks (fast, crisp, zero external assets)
  ctx.save();
  for (let i = 0; i < 160; i++) {
    const y = (i / 160) * CARD_HEIGHT;
    const isLight = i % 3 === 0;
    ctx.strokeStyle = isLight ? 'rgba(255, 224, 178, 0.024)' : 'rgba(0, 0, 0, 0.08)';
    ctx.lineWidth = isLight ? 2 : 3;
    ctx.beginPath();
    const amp = 6 + (i % 5) * 2.5;
    const freq = 0.0045 + (i % 4) * 0.0012;
    const phase = i * 1.13;
    ctx.moveTo(0, y);
    for (let x = 0; x <= CARD_WIDTH; x += 90) {
      ctx.lineTo(x, y + Math.sin(x * freq + phase) * amp);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Warm saffron overhead lamp glow
  const topGlow = ctx.createRadialGradient(CARD_WIDTH / 2, 180, 40, CARD_WIDTH / 2, 220, 760);
  topGlow.addColorStop(0, 'rgba(245, 158, 11, 0.28)');
  topGlow.addColorStop(0.45, 'rgba(245, 158, 11, 0.09)');
  topGlow.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // Subtle emerald bottom glow for balance
  const bottomGlow = ctx.createRadialGradient(CARD_WIDTH / 2, CARD_HEIGHT - 160, 40, CARD_WIDTH / 2, CARD_HEIGHT - 180, 680);
  bottomGlow.addColorStop(0, 'rgba(16, 185, 129, 0.16)');
  bottomGlow.addColorStop(0.6, 'rgba(16, 185, 129, 0.04)');
  bottomGlow.addColorStop(1, 'rgba(16, 185, 129, 0)');
  ctx.fillStyle = bottomGlow;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // Outer carved brass/saffron frame
  ctx.save();
  roundRect(ctx, 48, 48, CARD_WIDTH - 96, CARD_HEIGHT - 96, 48);
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.38)';
  ctx.lineWidth = 4;
  ctx.stroke();

  roundRect(ctx, 68, 68, CARD_WIDTH - 136, CARD_HEIGHT - 136, 36);
  ctx.strokeStyle = 'rgba(255, 224, 178, 0.12)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Corner diamond accents
  const corners: [number, number][] = [
    [98, 98],
    [CARD_WIDTH - 98, 98],
    [98, CARD_HEIGHT - 98],
    [CARD_WIDTH - 98, CARD_HEIGHT - 98],
  ];
  ctx.fillStyle = '#F59E0B';
  for (const [cx, cy] of corners) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-7, -7, 14, 14);
    ctx.restore();
  }
  ctx.restore();
}

function drawBrainEmblem(ctx: CanvasRenderingContext2D, centerX: number, centerY: number, size: number): void {
  const half = size / 2;
  ctx.save();
  ctx.translate(centerX - half, centerY - half);
  const scale = size / 40;
  ctx.scale(scale, scale);

  roundRect(ctx, 0, 0, 40, 40, 11);
  ctx.fillStyle = '#2b1e16';
  ctx.fill();
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.72)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Left half (Saffron Gold)
  ctx.beginPath();
  ctx.moveTo(20, 9.5);
  ctx.bezierCurveTo(15.8, 9.5, 13, 12.1, 13, 15.6);
  ctx.bezierCurveTo(11.1, 16.5, 9.8, 18.4, 9.8, 20.6);
  ctx.bezierCurveTo(9.8, 22.9, 11.2, 24.9, 13.2, 25.7);
  ctx.bezierCurveTo(13.6, 28.4, 15.9, 30.5, 18.8, 30.5);
  ctx.lineTo(20, 30.5);
  ctx.closePath();
  ctx.fillStyle = '#F59E0B';
  ctx.fill();

  // Right half (Emerald)
  ctx.beginPath();
  ctx.moveTo(20, 9.5);
  ctx.bezierCurveTo(24.2, 9.5, 27, 12.1, 27, 15.6);
  ctx.bezierCurveTo(28.9, 16.5, 30.2, 18.4, 30.2, 20.6);
  ctx.bezierCurveTo(30.2, 22.9, 28.8, 24.9, 26.8, 25.7);
  ctx.bezierCurveTo(26.4, 28.4, 24.1, 30.5, 21.2, 30.5);
  ctx.lineTo(20, 30.5);
  ctx.closePath();
  ctx.fillStyle = '#10B981';
  ctx.fill();

  ctx.strokeStyle = '#1a120c';
  ctx.lineWidth = 1.9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(20, 12);
  ctx.lineTo(20, 28);
  ctx.stroke();

  ctx.restore();
}

function drawStatTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  value: string,
  label: string,
  accentColor: string
): void {
  ctx.save();
  roundRect(ctx, x, y, w, h, 26);
  const bg = ctx.createLinearGradient(0, y, 0, y + h);
  bg.addColorStop(0, '#2a1e16');
  bg.addColorStop(1, '#1d140f');
  ctx.fillStyle = bg;
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 224, 178, 0.16)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Top sheen highlight
  ctx.beginPath();
  ctx.moveTo(x + 28, y + 3);
  ctx.lineTo(x + w - 28, y + 3);
  ctx.strokeStyle = 'rgba(255, 240, 215, 0.18)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accentColor;
  ctx.font = '700 66px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(value, x + w / 2, y + h * 0.43);

  ctx.fillStyle = '#C9B79F';
  ctx.font = '600 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(label.toUpperCase(), x + w / 2, y + h * 0.75);
  ctx.restore();
}

function drawWordleGridOnCanvas(
  ctx: CanvasRenderingContext2D,
  guesses: string[],
  targetWord: string,
  centerX: number,
  topY: number
): number {
  const tile = 74;
  const gap = 14;
  const cols = 5;
  const totalW = cols * tile + (cols - 1) * gap;
  const startX = centerX - totalW / 2;

  guesses.forEach((guess, rowIdx) => {
    const evals = evaluateGuess(guess, targetWord);
    const y = topY + rowIdx * (tile + gap);
    evals.forEach((status, colIdx) => {
      const x = startX + colIdx * (tile + gap);
      roundRect(ctx, x, y, tile, tile, 14);
      if (status === 'correct') {
        ctx.fillStyle = '#10B981';
      } else if (status === 'present') {
        ctx.fillStyle = '#F59E0B';
      } else {
        ctx.fillStyle = '#2d2119';
      }
      ctx.fill();

      ctx.strokeStyle =
        status === 'correct'
          ? 'rgba(167, 243, 208, 0.65)'
          : status === 'present'
            ? 'rgba(253, 230, 138, 0.7)'
            : 'rgba(255, 224, 178, 0.14)';
      ctx.lineWidth = 2;
      ctx.stroke();
    });
  });

  return topY + guesses.length * (tile + gap);
}

async function waitForFonts(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  await Promise.race([
    document.fonts.ready.catch(() => undefined),
    new Promise((resolve) => window.setTimeout(resolve, 250)),
  ]);
}

export async function generateStoryCardBlob(data: StoryCardData): Promise<Blob> {
  await waitForFonts();

  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not create canvas context');
  }

  drawWoodGrainBackground(ctx);

  // Top emblem
  drawBrainEmblem(ctx, CARD_WIDTH / 2, 205, 118);

  // Big bold title: DAILY DESI BRAIN
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FAF3E7';
  ctx.font = '800 84px "Bricolage Grotesque", system-ui, sans-serif';
  ctx.fillText('DAILY DESI BRAIN', CARD_WIDTH / 2, 336);

  // Subtle mode kicker
  ctx.fillStyle = '#F59E0B';
  ctx.font = '700 31px "Plus Jakarta Sans", system-ui, sans-serif';
  const modeLabel =
    data.mode === 'DAILY'
      ? `DAILY WORD #${data.puzzleNumber}  •  ${data.category.toUpperCase()}`
      : data.isNewHighScore
        ? 'TRIVIA RUSH  •  NEW HIGH SCORE'
        : 'ENDLESS TRIVIA RUSH';
  ctx.fillText(modeLabel, CARD_WIDTH / 2, 405);

  // Funny Hinglish Rank Banner
  const rankY = 468;
  roundRect(ctx, 110, rankY, CARD_WIDTH - 220, 178, 34);
  const rankGrad = ctx.createLinearGradient(0, rankY, 0, rankY + 178);
  rankGrad.addColorStop(0, 'rgba(245, 158, 11, 0.24)');
  rankGrad.addColorStop(1, 'rgba(245, 158, 11, 0.1)');
  ctx.fillStyle = rankGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.58)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#FCD34D';
  ctx.font = '700 26px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(data.mode === 'DAILY' ? 'DAILY RANK' : 'YOUR DESI RANK', CARD_WIDTH / 2, rankY + 46);

  ctx.fillStyle = '#FAF3E7';
  ctx.font = '800 62px "Bricolage Grotesque", system-ui, sans-serif';
  ctx.fillText(data.rankTitle, CARD_WIDTH / 2, rankY + 108);

  ctx.fillStyle = '#FDE68A';
  ctx.font = '500 26px "Plus Jakarta Sans", system-ui, sans-serif';
  const taglineLines = wrapText(ctx, data.rankTagline, CARD_WIDTH - 300);
  ctx.fillText(taglineLines[0] ?? '', CARD_WIDTH / 2, rankY + 152);

  // Centerpiece Score (Trivia) OR Emoji-Free Vector Grid + Score (Daily)
  if (data.mode === 'TRIVIA') {
    ctx.fillStyle = '#D9CBB6';
    ctx.font = '600 28px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('FINAL SCORE', CARD_WIDTH / 2, 745);

    ctx.fillStyle = '#FAF3E7';
    ctx.font = '800 176px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(String(data.score), CARD_WIDTH / 2, 878);

    // 2x2 crisp stat grid
    const tileW = 415;
    const tileH = 195;
    const gap = 30;
    const gridX = (CARD_WIDTH - (tileW * 2 + gap)) / 2;
    const gridY = 1020;

    drawStatTile(ctx, gridX, gridY, tileW, tileH, `×${data.bestCombo}`, 'Best Combo', '#F59E0B');
    drawStatTile(ctx, gridX + tileW + gap, gridY, tileW, tileH, `${data.accuracyPct}%`, 'Accuracy', '#10B981');
    drawStatTile(ctx, gridX, gridY + tileH + gap, tileW, tileH, `${data.dailyStreak}d`, 'Daily Streak', '#FDE68A');
    drawStatTile(
      ctx,
      gridX + tileW + gap,
      gridY + tileH + gap,
      tileW,
      tileH,
      `${data.correctCount}/${data.totalAnswered}`,
      'Correct',
      '#FAF3E7'
    );
  } else {
    // Draw crisp vector Wordle guess grid
    const gridTopY = 690;
    drawWordleGridOnCanvas(ctx, data.guesses.slice(0, 6), data.targetWord, CARD_WIDTH / 2, gridTopY);

    // Big Guess Count Headline below grid
    const resultY = 1265;
    ctx.fillStyle = data.won ? '#10B981' : '#F43F5E';
    ctx.font = '800 84px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(data.won ? `${data.guesses.length}/6 SOLVED` : 'X/6 SO CLOSE', CARD_WIDTH / 2, resultY);

    const tileW = 285;
    const tileH = 168;
    const gap = 22;
    const gridX = (CARD_WIDTH - (tileW * 3 + gap * 2)) / 2;
    const statsY = 1345;

    drawStatTile(ctx, gridX, statsY, tileW, tileH, String(data.score), 'Score', '#FAF3E7');
    drawStatTile(ctx, gridX + tileW + gap, statsY, tileW, tileH, `${data.accuracyPct}%`, 'Accuracy', '#10B981');
    drawStatTile(
      ctx,
      gridX + (tileW + gap) * 2,
      statsY,
      tileW,
      tileH,
      `${data.dailyStreak}d`,
      'Streak',
      '#F59E0B'
    );
  }

  // Bottom Branding & CTA Card
  const ctaY = 1588;
  roundRect(ctx, 96, ctaY, CARD_WIDTH - 192, 200, 34);
  const ctaGrad = ctx.createLinearGradient(96, ctaY, CARD_WIDTH - 96, ctaY + 200);
  ctaGrad.addColorStop(0, '#F59E0B');
  ctaGrad.addColorStop(1, '#D97706');
  ctx.fillStyle = ctaGrad;
  ctx.fill();

  ctx.fillStyle = '#19110A';
  ctx.font = '800 38px "Bricolage Grotesque", system-ui, sans-serif';
  ctx.fillText(`Tag ${SHOUTOUT_HANDLE} for a`, CARD_WIDTH / 2, ctaY + 62);
  ctx.fillText('Free Story Shoutout (11.6k+ IG)', CARD_WIDTH / 2, ctaY + 112);

  ctx.fillStyle = 'rgba(25, 17, 10, 0.8)';
  ctx.font = '700 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Can you beat my score?  •  Play now!', CARD_WIDTH / 2, ctaY + 162);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error('Failed to export PNG'));
      }
    }, 'image/png');
  });
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Generates a 1080x1920 PNG Story card and shares via Web Share API on mobile,
 * falling back to downloading the PNG + copying @jaydexverse26 to clipboard.
 */
export async function shareInstaStoryCard(data: StoryCardData): Promise<ShareStoryOutcome> {
  try {
    const blob = await generateStoryCardBlob(data);
    const filename = 'daily-desi-brain-story.png';
    const file = new File([blob], filename, { type: 'image/png' });

    const sharePayload: ShareData = {
      files: [file],
      title: 'Daily Desi Brain',
      text: `I ranked "${data.rankTitle}" on Daily Desi Brain! Tag ${SHOUTOUT_HANDLE} for a free shoutout.`,
    };

    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [file] })
    ) {
      try {
        await navigator.share(sharePayload);
        await copyToClipboard(SHOUTOUT_HANDLE);
        return 'shared';
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return 'cancelled';
        }
        // Fall through to PNG download + clipboard copy if native share rejects.
      }
    }

    triggerDownload(blob, filename);
    await copyToClipboard(SHOUTOUT_HANDLE);
    return 'downloaded';
  } catch {
    return 'failed';
  }
}
