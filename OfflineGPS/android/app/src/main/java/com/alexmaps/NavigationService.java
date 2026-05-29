package com.alexmaps;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.os.Build;
import android.os.IBinder;

import androidx.core.app.NotificationCompat;

/**
 * NavigationService
 *
 * A foreground service that keeps the process alive while the user is actively
 * navigating. This prevents Android from killing the app (and thus the GPS
 * updates) when the screen turns off or the user switches apps.
 *
 * Started by JS via react-native's NativeModules when navigation begins,
 * and stopped when the user ends the journey.
 */
public class NavigationService extends Service {

    public static final String CHANNEL_ID    = "alex_maps_navigation";
    public static final String ACTION_START  = "START_NAVIGATION";
    public static final String ACTION_STOP   = "STOP_NAVIGATION";
    public static final int    NOTIF_ID      = 1001;

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) return START_NOT_STICKY;

        if (ACTION_START.equals(intent.getAction())) {
            createNotificationChannel();
            startForeground(NOTIF_ID, buildNotification("Navigating…", "Alex Maps is guiding you"));
        } else if (ACTION_STOP.equals(intent.getAction())) {
            stopForeground(true);
            stopSelf();
        }

        return START_STICKY;
    }

    /** Call this from JS to update the notification text mid-journey */
    public void updateNotification(String title, String body) {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (nm != null) nm.notify(NOTIF_ID, buildNotification(title, body));
    }

    private Notification buildNotification(String title, String body) {
        // Tapping the notification reopens the app
        Intent openApp = new Intent(this, MainActivity.class);
        openApp.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(
            this, 0, openApp,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle(title)
            .setContentText(body)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentIntent(pi)
            .setOngoing(true)
            .setCategory(NotificationCompat.CATEGORY_NAVIGATION)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .build();
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                CHANNEL_ID,
                "Navigation",
                NotificationManager.IMPORTANCE_HIGH
            );
            ch.setDescription("Turn-by-turn navigation guidance");
            ch.setShowBadge(false);
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(ch);
        }
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null; // Not a bound service
    }
}
