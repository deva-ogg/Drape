package io.github.deva_ogg.drape;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;

import androidx.browser.customtabs.CustomTabsClient;
import androidx.browser.customtabs.CustomTabsServiceConnection;
import androidx.browser.customtabs.CustomTabsSession;
import androidx.browser.trusted.TrustedWebActivityIntentBuilder;

import java.util.Arrays;

/** Launch only the production origin. Credentials and file selection stay in the browser. */
public final class LauncherActivity extends Activity {
    private static final Uri HOME = Uri.parse("https://drape-wardrobe-theta.vercel.app/");
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Runnable timeout = () -> launch(null);
    private boolean bound;
    private boolean launched;

    private final CustomTabsServiceConnection connection = new CustomTabsServiceConnection() {
        @Override public void onCustomTabsServiceConnected(ComponentName name, CustomTabsClient client) {
            if (launched || isFinishing() || isDestroyed()) return;
            CustomTabsSession session = null;
            try {
                client.warmup(0);
                session = client.newSession(null);
            } catch (SecurityException ignored) {
                // A provider can reject a session even after a successful bind.
            }
            launch(session);
        }

        @Override public void onServiceDisconnected(ComponentName name) {
            launch(null);
        }
    };

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        try {
            String browser = CustomTabsClient.getPackageName(this,
                Arrays.asList("com.android.chrome", "com.chrome.beta", "com.microsoft.emmx",
                    "com.sec.android.app.sbrowser"));
            if (browser != null) {
                bound = CustomTabsClient.bindCustomTabsService(this, browser, connection);
            }
        } catch (SecurityException ignored) {
            // Fall back to a regular browser when service binding is restricted.
        }
        if (bound) main.postDelayed(timeout, 3000);
        else launch(null);
    }

    private void launch(CustomTabsSession session) {
        if (launched || isFinishing() || isDestroyed()) return;
        launched = true;
        main.removeCallbacks(timeout);
        if (session != null) {
            try {
                new TrustedWebActivityIntentBuilder(HOME).build(session).launchTrustedWebActivity(this);
                finish();
                return;
            } catch (ActivityNotFoundException | SecurityException ignored) {
                // The browser could be disabled between discovery and launch.
            }
        }
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, HOME).addCategory(Intent.CATEGORY_BROWSABLE));
            finish();
        } catch (ActivityNotFoundException | SecurityException unavailable) {
            new AlertDialog.Builder(this)
                .setTitle("Drape needs a browser")
                .setMessage("Install or enable Chrome or another browser, then open Drape again.")
                .setPositiveButton(android.R.string.ok, (dialog, which) -> finish())
                .setOnCancelListener(dialog -> finish())
                .show();
        }
    }

    @Override protected void onDestroy() {
        main.removeCallbacks(timeout);
        if (bound) unbindService(connection);
        super.onDestroy();
    }
}
