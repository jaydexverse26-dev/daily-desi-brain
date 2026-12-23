import { Play, Tv, X } from 'lucide-react';
import { AdManager } from '../lib/adManager';
import type { AdOverlayState } from '../lib/types';

interface AdBannerSlotProps {
  visible: boolean;
}

/** Sticky 50px bottom container reserved for AdMob / H5 Game Ads banner slot. */
export function AdBannerSlot({ visible }: AdBannerSlotProps) {
  if (!visible) return null;

  return (
    <div
      id="ad-banner-slot"
      role="complementary"
      aria-label="Sponsor space"
      className="sticky bottom-0 z-30 flex min-h-[50px] w-full shrink-0 items-center justify-center border-t border-[#ffe0b2]/12 bg-[#140e0a]/95 px-4 pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
    >
      <div className="flex h-8 w-full max-w-[320px] items-center justify-center rounded-lg border border-[#ffe0b2]/8 bg-[#241a13]/70 text-[11px] font-medium tracking-wider text-[#c5b39b]">
        <span>Sponsor Space</span>
      </div>
    </div>
  );
}

interface AdTestOverlaysProps {
  adState: AdOverlayState;
}

/** Simulated interstitial and rewarded overlays shown only in dev/test mode. */
export function AdTestOverlays({ adState }: AdTestOverlaysProps) {
  if (adState.interstitialActive) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Simulated interstitial ad"
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 backdrop-blur-sm animate-fade-in"
      >
        <div className="arcade-card w-full max-w-[340px] rounded-2xl p-6 text-center shadow-2xl animate-sheet-up">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/18 text-amber-300">
            <Tv className="h-6 w-6" />
          </div>
          <p className="font-display text-lg font-bold text-[#faf3e7]">Sponsor Break</p>
          <p className="mt-1.5 text-sm text-[#d9cbb6]">
            Test placeholder between rounds. Back in{' '}
            <span className="font-mono-num font-semibold text-amber-400">{adState.interstitialSecondsLeft}s</span>.
          </p>
          <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-black/40">
            <div className="h-full w-full origin-left bg-gradient-to-r from-amber-500 to-emerald-400 animate-[shrinkBar_1s_linear_forwards]" />
          </div>
        </div>
      </div>
    );
  }

  if (adState.rewardedActive) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Simulated rewarded video ad"
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 px-4 backdrop-blur-sm animate-fade-in"
      >
        <div className="arcade-card w-full max-w-[360px] rounded-2xl p-6 text-center shadow-2xl animate-sheet-up">
          <div className="flex items-center justify-between text-xs text-[#d9cbb6]">
            <span>Rewarded Video · Test Mode</span>
            <button
              type="button"
              onClick={() => AdManager._cancelRewarded()}
              aria-label="Close ad without reward"
              className="btn-tactile flex h-8 w-8 items-center justify-center rounded-lg text-[#d9cbb6] hover:bg-[#ffe0b2]/10 hover:text-[#faf3e7]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mx-auto my-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/18 text-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.28)]">
            <Play className="h-7 w-7 fill-current" />
          </div>

          <p className="font-display text-lg font-bold text-[#faf3e7]">{adState.rewardedContext}</p>
          <p className="mt-1.5 text-sm text-[#d9cbb6]">
            {adState.rewardedReadyToClaim
              ? 'Ad complete. Claim your reward below.'
              : `Simulated ad playing (${adState.rewardedSecondsLeft}s left)...`}
          </p>

          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              disabled={!adState.rewardedReadyToClaim}
              onClick={() => AdManager._claimRewarded()}
              className="btn-tactile wood-bevel flex h-12 w-full items-center justify-center rounded-xl border border-emerald-300/70 border-b-[#047857] bg-emerald-500 px-4 text-sm font-bold text-zinc-950 hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {adState.rewardedReadyToClaim ? 'Claim Reward' : `Please wait (${adState.rewardedSecondsLeft}s)`}
            </button>
            <button
              type="button"
              onClick={() => AdManager._cancelRewarded()}
              className="btn-tactile flex h-10 w-full items-center justify-center rounded-xl text-xs font-medium text-[#d9cbb6] hover:bg-[#ffe0b2]/8 hover:text-[#faf3e7]"
            >
              Cancel (no reward)
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
