package com.alexmaps;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;

/**
 * SplashActivity
 *
 * Displayed immediately on launch (using SplashTheme which sets the
 * splash_screen drawable as the window background — zero white flash).
 *
 * After a short delay it starts MainActivity and finishes itself so
 * the back button doesn't return here.
 */
public class SplashActivity extends Activity {

    private static final int SPLASH_DELAY_MS = 1200;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // No setContentView — the window background IS the splash screen.

        new Handler().postDelayed(() -> {
            Intent intent = new Intent(SplashActivity.this, MainActivity.class);
            // Pass any launch intent extras through (deep links, shortcuts, etc.)
            intent.addFlags(Intent.FLAG_ACTIVITY_NO_ANIMATION);
            startActivity(intent);
            finish();
        }, SPLASH_DELAY_MS);
    }
}
