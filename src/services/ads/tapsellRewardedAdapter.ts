import { Capacitor, registerPlugin } from '@capacitor/core';
import { RewardedAdPlacement } from '../../types/game';
import { RewardedAdAdapter, RewardedAdShowResult } from '../../engines/ads/rewardedAdEngine';

interface TapsellRewardedPlugin {
  loadRewardedAd(options: { zoneId: string }): Promise<{ loaded: boolean }>;
  showRewardedAd(options: { zoneId: string }): Promise<{
    rewarded: boolean;
    transactionId?: string;
  }>;
}

const TapsellRewarded = registerPlugin<TapsellRewardedPlugin>('TapsellRewarded');

const ZONES: Record<RewardedAdPlacement, string> = {
  success_pulse_points: '6b198b5312a52b386e5f0dad',
  failure_continue: '6b198ba486402a09ca088a75',
  extra_daily_attempt: '6b198b5312a52b386e5f0dad',
  hint_tokens: '6b198b5312a52b386e5f0dad',
  post_round_xp: '6b198bb886402a09ca088a76',
  neon_boost: '6b198b5312a52b386e5f0dad',
};

export class TapsellRewardedAdAdapter implements RewardedAdAdapter {
  public readonly providerName = 'Tapsell';

  isAvailable(): boolean {
    return Capacitor.getPlatform() === 'android';
  }

  async loadRewardedAd(
    placement: RewardedAdPlacement
  ): Promise<{ loaded: boolean; errorReason?: string }> {
    if (!this.isAvailable()) {
      return { loaded: false, errorReason: 'android_native_sdk_unavailable' };
    }
    try {
      await TapsellRewarded.loadRewardedAd({ zoneId: ZONES[placement] });
      return { loaded: true };
    } catch (error) {
      return {
        loaded: false,
        errorReason: error instanceof Error ? error.message : 'tapsell_load_failed',
      };
    }
  }

  async showRewardedAd(placement: RewardedAdPlacement): Promise<RewardedAdShowResult> {
    try {
      const result = await TapsellRewarded.showRewardedAd({
        zoneId: ZONES[placement],
      });
      if (!result.rewarded || !result.transactionId) {
        return {
          status: 'skipped',
          placement,
          providerName: this.providerName,
        };
      }
      return {
        status: 'completed',
        placement,
        transactionId: result.transactionId,
        providerName: this.providerName,
      };
    } catch (error) {
      return {
        status: 'failed',
        placement,
        providerName: this.providerName,
        errorCode: error instanceof Error ? error.message : 'tapsell_show_failed',
      };
    }
  }
}
