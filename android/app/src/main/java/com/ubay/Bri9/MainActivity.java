package com.ubay.Bri9;

import android.content.Intent;
import android.os.Bundle;
import android.provider.Settings;
import android.app.AlertDialog;
import android.text.TextUtils;
import android.net.Uri;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Jalankan pengecekan izin khusus saat aplikasi Bri9 dibuka
        checkSultanPermissions();
    }

    private void checkSultanPermissions() {
        // 1. CEK IZIN MEMBACA NOTIFIKASI
        boolean isNotificationListenerGranted = false;
        String pkgName = getPackageName();
        String enabledListeners = Settings.Secure.getString(getContentResolver(), "enabled_notification_listeners");
        if (!TextUtils.isEmpty(enabledListeners)) {
            isNotificationListenerGranted = enabledListeners.contains(pkgName);
        }

        if (!isNotificationListenerGranted) {
            new AlertDialog.Builder(this)
                .setTitle("🚨 Izin Notifikasi Wajib")
                .setMessage("Agar Bri9 bisa mendeteksi uang masuk/keluar otomatis, tolong izinkan Bri9 membaca notifikasi HP Anda.")
                .setCancelable(false)
                .setPositiveButton("Buka Pengaturan", (dialog, which) -> {
                    startActivity(new Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS"));
                })
                .show();
        }

        // 2. CEK IZIN MUNCUL DI ATAS LAYAR (Mendobrak Layar dari Background)
        if (!Settings.canDrawOverlays(this)) {
            new AlertDialog.Builder(this)
                .setTitle("🚨 Izin Pop-Up Otomatis")
                .setMessage("Agar Bri9 bisa langsung muncul di layar saat Anda selesai transfer, izinkan fitur 'Tampilkan di atas aplikasi lain' / 'Display over other apps'.")
                .setCancelable(false)
                .setPositiveButton("Buka Pengaturan", (dialog, which) -> {
                    Intent intent = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName()));
                    startActivity(intent);
                })
                .show();
        }
    }
}