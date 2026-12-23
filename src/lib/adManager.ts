import type { AdOverlayState } from './types';

type Listener = (state: AdOverlayState) => void;

export interface AdManagerAPI {
  /** Whether simulated placeholder overlays are shown (dev/test mode). */
  readonly isTestMode: boolean;
  showBanner: () => void;
  hideBanner: () => void;
  showInterstitial: (callback?: () => void) => void;
  showRewarded: (onReward: () => void, onCancel?: () => void, contextLabel?: string) => void;
  subscribe: (listener: Listener) => () => void;
  getState: () => AdOverlayState;
  /** Internal UI hooks invoked only by the simulated test overlay. */
  _claimRewarded: () => void;
  _cancelRewarded: () => void;
}

/**
 * Check if simulated ad overlays should run.
 *
 * When integrating Google AdMob or H5 Game Ads SDK for production:
 *   1. Set `AD_SDK_ATTACHED = true` (or replace the bodies of showBanner,
 *      showInterstitial, and showRewarded with your SDK calls).
 *   2. Simulated overlays only render in development/test mode.
 */
function detectTestMode(): boolean {
  if (import.meta.env.DEV) return true;
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.endsWith('.run.app') ||
    new URLSearchParams(window.location.search).get('adTest') === '1'
  );
}

const initialState: AdOverlayState = {
  bannerVisible: false,
  interstitialActive: false,
  interstitialSecondsLeft: 0,
  rewardedActive: false,
  rewardedContext: 'Reward',
  rewardedReadyToClaim: false,
  rewardedSecondsLeft: 0,
};

let state: AdOverlayState = { ...initialState };
const listeners = new Set<Listener>();

let interstitialTimer: number | null = null;
let rewardedTimer: number | null = null;
let pendingRewardCallback: (() => void) | null = null;
let pendingCancelCallback: (() => void) | null = null;

function notify(): void {
  const snapshot = { ...state };
  listeners.forEach((listener) => listener(snapshot));
}

function clearTimers(): void {
  if (interstitialTimer !== null) {
    window.clearTimeout(interstitialTimer);
    interstitialTimer = null;
  }
  if (rewardedTimer !== null) {
    window.clearInterval(rewardedTimer);
    rewardedTimer = null;
  }
}

export const AdManager: AdManagerAPI = {
  get isTestMode(): boolean {
    return detectTestMode();
  },

  showBanner(): void {
    // PRODUCTION HOOK: Replace with your AdMob / H5 Game Ads sticky bottom banner call.
    state = { ...state, bannerVisible: true };
    notify();
  },

  hideBanner(): void {
    // PRODUCTION HOOK: Replace with your SDK hide/destroy banner call.
    state = { ...state, bannerVisible: false };
    notify();
  },

  showInterstitial(callback?: () => void): void {
    // PRODUCTION HOOK: Replace with adBreak({ type: 'next', name: 'round_complete', afterAd: callback })
    if (!this.isTestMode) {
      callback?.();
      return;
    }

    if (state.interstitialActive || state.rewardedActive) {
      callback?.();
      return;
    }

    if (interstitialTimer !== null) {
      window.clearTimeout(interstitialTimer);
    }

    state = {
      ...state,
      interstitialActive: true,
      interstitialSecondsLeft: 1,
    };
    notify();

    interstitialTimer = window.setTimeout(() => {
      interstitialTimer = null;
      state = {
        ...state,
        interstitialActive: false,
        interstitialSecondsLeft: 0,
      };
      notify();
      callback?.();
    }, 1000);
  },

  showRewarded(onReward: () => void, onCancel?: () => void, contextLabel = 'Unlock Reward'): void {
    // PRODUCTION HOOK: Replace with H5 Game Ads rewarded adBreak or AdMob RewardedAd.show()
    if (!this.isTestMode) {
      // Fail-safe in production when no live SDK is wired yet.
      onCancel?.();
      return;
    }

    if (state.rewardedActive || state.interstitialActive) {
      return;
    }

    clearTimers();
    pendingRewardCallback = onReward;
    pendingCancelCallback = onCancel ?? null;

    state = {
      ...state,
      rewardedActive: true,
      rewardedContext: contextLabel,
      rewardedReadyToClaim: false,
      rewardedSecondsLeft: 2,
    };
    notify();

    let remaining = 2;
    rewardedTimer = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        if (rewardedTimer !== null) {
          window.clearInterval(rewardedTimer);
          rewardedTimer = null;
        }
        state = {
          ...state,
          rewardedSecondsLeft: 0,
          rewardedReadyToClaim: true,
        };
        notify();
      } else {
        state = {
          ...state,
          rewardedSecondsLeft: remaining,
        };
        notify();
      }
    }, 650);
  },

  _claimRewarded(): void {
    clearTimers();
    const rewardCb = pendingRewardCallback;
    pendingRewardCallback = null;
    pendingCancelCallback = null;
    state = {
      ...state,
      rewardedActive: false,
      rewardedReadyToClaim: false,
      rewardedSecondsLeft: 0,
    };
    notify();
    rewardCb?.();
  },

  _cancelRewarded(): void {
    clearTimers();
    const cancelCb = pendingCancelCallback;
    pendingRewardCallback = null;
    pendingCancelCallback = null;
    state = {
      ...state,
      rewardedActive: false,
      rewardedReadyToClaim: false,
      rewardedSecondsLeft: 0,
    };
    notify();
    cancelCb?.();
  },

  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    listener({ ...state });
    return () => {
      listeners.delete(listener);
    };
  },

  getState(): AdOverlayState {
    return { ...state };
  },
};

declare global {
  interface Window {
    AdManager: AdManagerAPI;
  }
}

if (typeof window !== 'undefined') {
  window.AdManager = AdManager;
}
