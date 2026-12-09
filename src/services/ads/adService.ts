import { RewardedAdPlacement, UserGameSave } from '../../types/game';
import { TapsellRewardedAdAdapter } from './tapsellRewardedAdapter';
import {
  DEFAULT_AD_CONFIG,
  RewardedAdAdapter,
  RewardedAdConfig,
  RewardedAdShowResult,
  RewardValidationOutcome,
  validateAndApplyRewardTransaction,
} from '../../engines/ads/rewardedAdEngine';

function isDeviceOnline(): boolean {
  if (typeof navigator === 'undefined') return true;
  if (typeof navigator.onLine === 'boolean') return navigator.onLine;
  return true;
}

/**
 * Safe QA/Test-Mode Rewarded Ad Adapter.
 * Uses test mode only; production builds must bind a real Cafe Bazaar / AdMob / Tapsell
 * native Capacitor plugin bridge before enabling real monetization.
 */
export class TestRewardedAdAdapter implements RewardedAdAdapter {
  public readonly providerName = 'NeonPulse-TestRewardedAdapter';

  isAvailable(): boolean {
    return isDeviceOnline();
  }

  async loadRewardedAd(
    _placement: RewardedAdPlacement
  ): Promise<{ loaded: boolean; errorReason?: string }> {
    if (!isDeviceOnline()) {
      return { loaded: false, errorReason: 'offline' };
    }
    return { loaded: true };
  }

  async showRewardedAd(
    placement: RewardedAdPlacement,
    options?: { simulateOutcome?: 'completed' | 'skipped' | 'failed' | 'offline'; transactionId?: string }
  ): Promise<RewardedAdShowResult> {
    if (!isDeviceOnline() || options?.simulateOutcome === 'offline') {
      return {
        status: 'offline',
        placement,
        providerName: this.providerName,
      };
    }

    if (options?.simulateOutcome === 'skipped' || options?.simulateOutcome === 'failed') {
      return {
        status: options.simulateOutcome,
        placement,
        providerName: this.providerName,
      };
    }

    const txId =
      options?.transactionId ??
      `rx-${placement}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    return {
      status: 'completed',
      placement,
      transactionId: txId,
      providerName: this.providerName,
    };
  }
}

/**
 * Unconfigured Production Adapter: never fakes rewards when no real Ad SDK is configured.
 */
export class UnconfiguredProductionAdAdapter implements RewardedAdAdapter {
  public readonly providerName = 'UnconfiguredProductionAdapter';

  isAvailable(): boolean {
    return false;
  }

  async loadRewardedAd(): Promise<{ loaded: boolean; errorReason?: string }> {
    return { loaded: false, errorReason: 'ad_sdk_not_configured' };
  }

  async showRewardedAd(placement: RewardedAdPlacement): Promise<RewardedAdShowResult> {
    return {
      status: 'failed',
      placement,
      providerName: this.providerName,
      errorCode: 'AD_SDK_NOT_CONFIGURED',
    };
  }
}

const META_ENV =
  typeof import.meta !== 'undefined'
    ? (
        import.meta as unknown as {
          env?: {
            PROD?: boolean;
            VITE_AD_TEST_MODE?: string;
            VITE_REWARDED_ADS_ENABLED?: string;
          };
        }
      ).env
    : undefined;

const IS_PROD_BUILD = META_ENV?.PROD === true;

class AdService {
  private adapter: RewardedAdAdapter = new TapsellRewardedAdAdapter();
  private config: RewardedAdConfig = {
    ...DEFAULT_AD_CONFIG,
    testMode: !IS_PROD_BUILD && META_ENV?.VITE_AD_TEST_MODE === 'true',
    providerEnabled: META_ENV?.VITE_REWARDED_ADS_ENABLED !== 'false',
  };

  constructor() {
    if (this.config.testMode && !IS_PROD_BUILD) {
      this.adapter = new TestRewardedAdAdapter();
    }
  }

  public setAdapter(adapter: RewardedAdAdapter, configPatch?: Partial<RewardedAdConfig>) {
    if (IS_PROD_BUILD && adapter instanceof TestRewardedAdAdapter) {
      this.adapter = new UnconfiguredProductionAdAdapter();
      this.config = { ...this.config, testMode: false };
      return;
    }
    this.adapter = adapter;
    if (configPatch) {
      this.config = {
        ...this.config,
        ...configPatch,
        testMode: IS_PROD_BUILD ? false : (configPatch.testMode ?? this.config.testMode),
      };
    }
  }

  public getConfig(): RewardedAdConfig {
    return { ...this.config };
  }

  public isTestMode(): boolean {
    return !IS_PROD_BUILD && this.config.testMode;
  }

  public isAdReady(): boolean {
    return this.config.providerEnabled && this.adapter.isAvailable();
  }

  public async requestRewardedAd(
    save: UserGameSave,
    placement: RewardedAdPlacement,
    options?: {
      simulateOutcome?: 'completed' | 'skipped' | 'failed' | 'offline';
      transactionId?: string;
    }
  ): Promise<RewardValidationOutcome> {
    if (!this.config.providerEnabled) {
      return validateAndApplyRewardTransaction(
        save,
        {
          status: 'failed',
          placement,
          providerName: this.adapter.providerName,
          errorCode: 'REWARDED_ADS_DISABLED',
        },
        { config: this.config }
      );
    }

    const allowSimulation = this.isTestMode();
    const safeOptions = allowSimulation
      ? options
      : options?.transactionId
        ? { transactionId: options.transactionId }
        : undefined;

    if (!isDeviceOnline() || safeOptions?.simulateOutcome === 'offline') {
      return validateAndApplyRewardTransaction(
        save,
        { status: 'offline', placement, providerName: this.adapter.providerName },
        { config: this.config }
      );
    }

    const loadRes = await this.adapter.loadRewardedAd(placement);
    if (!loadRes.loaded) {
      return validateAndApplyRewardTransaction(
        save,
        {
          status: loadRes.errorReason === 'offline' ? 'offline' : 'failed',
          placement,
          providerName: this.adapter.providerName,
          errorCode: loadRes.errorReason,
        },
        { config: this.config }
      );
    }

    const showRes = await this.adapter.showRewardedAd(placement, safeOptions);
    return validateAndApplyRewardTransaction(save, showRes, { config: this.config });
  }
}

export const adService = new AdService();
