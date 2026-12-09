package ir.neonpulse.numberrush;

import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import androidx.annotation.NonNull;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;

import ir.tapsell.plus.AdRequestCallback;
import ir.tapsell.plus.AdShowListener;
import ir.tapsell.plus.TapsellPlus;
import ir.tapsell.plus.TapsellPlusInitListener;
import ir.tapsell.plus.model.AdNetworkError;
import ir.tapsell.plus.model.AdNetworks;
import ir.tapsell.plus.model.TapsellPlusAdModel;
import ir.tapsell.plus.model.TapsellPlusErrorModel;

@CapacitorPlugin(name = "TapsellRewarded")
public class TapsellRewardedPlugin extends Plugin {
    private static final String TAG = "NomoraTapsell";
    private static final String TAPSELL_APP_KEY = "rlkflmgacjqnrgcpmddikpdgspcbfmjeoiaggcgnpedfabqponoskmriqeqtasdclebgrc";
    private final Map<String, String> loadedAds = new ConcurrentHashMap<>();
    private volatile boolean initialized = false;

    @Override
    public void load() {
        if (getActivity() == null) return;
        TapsellPlus.initialize(getActivity(), TAPSELL_APP_KEY, new TapsellPlusInitListener() {
            @Override
            public void onInitializeSuccess(AdNetworks adNetworks) {
                initialized = true;
                Log.i(TAG, "Tapsell initialized: " + adNetworks.name());
            }

            @Override
            public void onInitializeFailed(AdNetworks adNetworks, AdNetworkError error) {
                initialized = false;
                Log.e(TAG, "Tapsell initialization failed: " + error.getErrorMessage());
            }
        });
    }

    @PluginMethod
    public void loadRewardedAd(PluginCall call) {
        String zoneId = call.getString("zoneId");
        if (zoneId == null || zoneId.trim().isEmpty()) {
            call.reject("شناسه جایگاه تبلیغ معتبر نیست.");
            return;
        }
        if (!initialized) {
            call.reject("سرویس تپسل هنوز آماده نشده است. چند لحظه بعد دوباره تلاش کنید.");
            return;
        }

        TapsellPlus.requestRewardedVideoAd(getActivity(), zoneId, new AdRequestCallback() {
            @Override
            public void response(TapsellPlusAdModel model) {
                super.response(model);
                if (model == null || model.getResponseId() == null) {
                    call.reject("تبلیغی برای نمایش دریافت نشد.");
                    return;
                }
                loadedAds.put(zoneId, model.getResponseId());
                JSObject result = new JSObject();
                result.put("loaded", true);
                call.resolve(result);
            }

            @Override
            public void error(@NonNull String message) {
                Log.w(TAG, "Rewarded ad request failed: " + message);
                call.reject(message);
            }
        });
    }

    @PluginMethod
    public void showRewardedAd(PluginCall call) {
        String zoneId = call.getString("zoneId");
        String responseId = zoneId == null ? null : loadedAds.remove(zoneId);
        if (responseId == null) {
            call.reject("تبلیغ آماده‌ای برای این جایگاه وجود ندارد.");
            return;
        }

        AtomicBoolean finished = new AtomicBoolean(false);
        TapsellPlus.showRewardedVideoAd(getActivity(), responseId, new AdShowListener() {
            @Override
            public void onOpened(TapsellPlusAdModel model) {
                super.onOpened(model);
                Log.d(TAG, "Rewarded video opened for zone " + zoneId);
            }

            @Override
            public void onClosed(TapsellPlusAdModel model) {
                super.onClosed(model);
                new Handler(Looper.getMainLooper()).postDelayed(() -> {
                    if (finished.compareAndSet(false, true)) {
                        JSObject result = new JSObject();
                        result.put("rewarded", false);
                        call.resolve(result);
                    }
                }, 800);
            }

            @Override
            public void onRewarded(TapsellPlusAdModel model) {
                super.onRewarded(model);
                if (!finished.compareAndSet(false, true)) return;
                JSObject result = new JSObject();
                result.put("rewarded", true);
                result.put("transactionId", responseId + "-" + UUID.randomUUID());
                call.resolve(result);
            }

            @Override
            public void onError(TapsellPlusErrorModel error) {
                super.onError(error);
                if (!finished.compareAndSet(false, true)) return;
                Log.e(TAG, "Rewarded video show failed: " + error);
                call.reject(error.toString());
            }
        });
    }
}
