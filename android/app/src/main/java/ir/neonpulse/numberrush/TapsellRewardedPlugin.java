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

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Set;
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
    private final Map<String, List<PluginCall>> pendingLoads = new ConcurrentHashMap<>();
    private final Set<String> loadingZones = ConcurrentHashMap.newKeySet();
    private volatile boolean initialized = false;

    @Override
    public void load() {
        if (getActivity() == null) return;
        TapsellPlus.initialize(getActivity(), TAPSELL_APP_KEY, new TapsellPlusInitListener() {
            @Override
            public void onInitializeSuccess(AdNetworks adNetworks) {
                initialized = true;
                Log.i(TAG, "Tapsell initialized: " + adNetworks.name());
                preloadRewardedZones();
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

        requestRewardedAd(zoneId, call);
    }


    private void preloadRewardedZones() {
        String[] zones = new String[] {
            "6b198b5312a52b386e5f0dad",
            "6b198ba486402a09ca088a75",
            "6b198bb886402a09ca088a76"
        };
        for (String zoneId : zones) {
            requestRewardedAd(zoneId, null);
        }
    }

    private void requestRewardedAd(String zoneId, PluginCall call) {
        String cached = loadedAds.get(zoneId);
        if (cached != null) {
            if (call != null) {
                JSObject result = new JSObject();
                result.put("loaded", true);
                call.resolve(result);
            }
            return;
        }

        if (call != null) {
            pendingLoads.computeIfAbsent(zoneId,
                key -> Collections.synchronizedList(new ArrayList<>())).add(call);
        }
        if (!loadingZones.add(zoneId)) return;

        TapsellPlus.requestRewardedVideoAd(getActivity(), zoneId, new AdRequestCallback() {
            @Override
            public void response(TapsellPlusAdModel model) {
                super.response(model);
                loadingZones.remove(zoneId);
                if (model == null || model.getResponseId() == null) {
                    rejectPendingLoads(zoneId, "تبلیغی برای نمایش دریافت نشد.");
                    return;
                }
                loadedAds.put(zoneId, model.getResponseId());
                List<PluginCall> waiting = pendingLoads.remove(zoneId);
                if (waiting != null) {
                    synchronized (waiting) {
                        for (PluginCall pending : waiting) {
                            JSObject result = new JSObject();
                            result.put("loaded", true);
                            pending.resolve(result);
                        }
                    }
                }
            }

            @Override
            public void error(@NonNull String message) {
                super.error(message);
                loadingZones.remove(zoneId);
                Log.w(TAG, "Rewarded ad preload/request failed for " + zoneId + ": " + message);
                rejectPendingLoads(zoneId, message);
            }
        });
    }

    private void rejectPendingLoads(String zoneId, String message) {
        List<PluginCall> waiting = pendingLoads.remove(zoneId);
        if (waiting == null) return;
        synchronized (waiting) {
            for (PluginCall pending : waiting) {
                pending.reject(message);
            }
        }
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
                        requestRewardedAd(zoneId, null);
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
                requestRewardedAd(zoneId, null);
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
