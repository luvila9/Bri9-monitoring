package com.ubay.Bri9;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import android.util.Log;

import java.util.Arrays;
import java.util.List;
import java.util.regex.Pattern;

public class BankNotificationListener extends NotificationListenerService {

    private String lastSavedText = "";
    private long lastSavedTime = 0;

    // 1. WHITELIST KETAT: Hanya izinkan package name aplikasi bank/e-wallet asli
    private static final List<String> ALLOWED_PACKAGES = Arrays.asList(
            "id.co.bankbkemobile.digitalbank", // SeaBank
            "com.bke.seabank",                 // SeaBank (varian lama)
            "com.bca",                         // BCA Mobile
            "com.bca.mybca.omni.android",      // myBCA
            "com.bcadigital.blu",              // blu BCA
            "id.bmri.livin",                   // Livin' by Mandiri
            "com.gojek.app",                   // Gojek
            "com.gojek.gopay",                 // GoPay
            "com.shopee.id",                   // Shopee
            "com.shopeepay.id",                // ShopeePay
            "id.dana",                         // DANA
            "ovo.id",                          // OVO
            "id.co.bri.brimo",                 // BRImo
            "com.jago.digitalbanking"          // Bank Jago
    );

    // 2. POLA NOMINAL UANG: Wajib "Rp" atau "IDR" yang diikuti angka (bukan huruf "rp" di tengah kata)
    private static final Pattern MONEY_PATTERN = Pattern.compile(
            "\\b(rp|idr)\\s*\\.?\\s*\\d+",
            Pattern.CASE_INSENSITIVE
    );

    // 3. FILTER SPAM / PROMO / OTP langsung di level Java
    private static final List<String> SPAM_KEYWORDS = Arrays.asList(
            "voucher", "promo", "diskon", "cashback", "gratis ongkir",
            "flash sale", "klaim", "hadiah", "koin", "s.d.", "s/d", "hingga",
            "cek sekarang", "pesanan", "dikirim", "driver", "sedang berjalan",
            "otp", "kode verifikasi", "jangan bagikan", "login"
    );

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        if (sbn == null || sbn.getNotification() == null) return;

        String packageName = sbn.getPackageName() != null ? sbn.getPackageName().toLowerCase() : "";

        // Abaikan notifikasi dari Bri9 sendiri dan aplikasi di luar whitelist bank
        if (packageName.equals(getPackageName().toLowerCase())) return;
        if (!ALLOWED_PACKAGES.contains(packageName)) return;

        // Abaikan notifikasi permanen (ongoing) dan notifikasi ringkasan grup
        int flags = sbn.getNotification().flags;
        if ((flags & Notification.FLAG_ONGOING_EVENT) != 0) return;
        if ((flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;

        Bundle extras = sbn.getNotification().extras;
        if (extras == null) return;

        CharSequence titleSeq = extras.getCharSequence("android.title");
        CharSequence bigTextSeq = extras.getCharSequence("android.bigText");
        CharSequence textSeq = extras.getCharSequence("android.text");

        String title = titleSeq != null ? titleSeq.toString().trim() : "";
        String text = (bigTextSeq != null && bigTextSeq.length() > 0)
                ? bigTextSeq.toString().trim()
                : (textSeq != null ? textSeq.toString().trim() : "");

        if (title.isEmpty() && text.isEmpty()) return;

        String lowerText = (title + " " + text).toLowerCase();

        // Tolak jika mengandung kata promo, iklan, atau OTP
        for (String spam : SPAM_KEYWORDS) {
            if (lowerText.contains(spam)) return;
        }

        // Wajib ada format nominal uang asli (misal Rp3.000 / Rp 50.000) DAN kata transaksi
        boolean hasMoneyAmount = MONEY_PATTERN.matcher(lowerText).find();
        boolean hasTxKeyword = lowerText.contains("transfer") || lowerText.contains("berhasil") ||
                lowerText.contains("pembayaran") || lowerText.contains("dibayar") ||
                lowerText.contains("diterima") || lowerText.contains("masuk") ||
                lowerText.contains("keluar") || lowerText.contains("top up") ||
                lowerText.contains("qris") || lowerText.contains("debit") ||
                lowerText.contains("kredit");

        if (hasMoneyAmount && hasTxKeyword) {
            String bankNamePrefix = resolveBankName(packageName);
            String fullText = bankNamePrefix + " | " + title + " | " + text;
            long currentTime = System.currentTimeMillis();

            // Cegah duplikasi dalam rentang 10 detik
            if (fullText.equals(lastSavedText) && (currentTime - lastSavedTime) < 10000) {
                return;
            }

            lastSavedText = fullText;
            lastSavedTime = currentTime;
            Log.d("Bri9_Notif", "Transaksi Valid Terdeteksi: " + fullText);

            Intent intent = new Intent(this, MainActivity.class);
            intent.setAction(Intent.ACTION_VIEW);
            intent.setData(Uri.parse("bri9app://add?autoText=" + Uri.encode(fullText)));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK
                    | Intent.FLAG_ACTIVITY_CLEAR_TOP
                    | Intent.FLAG_ACTIVITY_SINGLE_TOP);

            // Munculkan notifikasi pancingan sebagai cadangan
            PendingIntent pendingIntent = PendingIntent.getActivity(
                    this,
                    (int) currentTime,
                    intent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );

            NotificationManager notificationManager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            String channelId = "bri9_auto_catch";

            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
                NotificationChannel channel = new NotificationChannel(
                        channelId,
                        "Bri9 Auto Capture",
                        NotificationManager.IMPORTANCE_HIGH
                );
                notificationManager.createNotificationChannel(channel);
            }

            Notification.Builder builder = (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O)
                    ? new Notification.Builder(this, channelId)
                    : new Notification.Builder(this);

            builder.setSmallIcon(android.R.drawable.ic_dialog_info)
                    .setContentTitle("💰 " + bankNamePrefix + " Terdeteksi!")
                    .setContentText("Ketuk untuk menyimpan transaksi ini ke Bri9")
                    .setContentIntent(pendingIntent)
                    .setAutoCancel(true);

            notificationManager.notify((int) currentTime, builder.build());

            // Buka aplikasi otomatis ke depan layar
            try {
                startActivity(intent);
            } catch (Exception e) {
                Log.e("Bri9_Notif", "Gagal membuka MainActivity: " + e.getMessage());
            }
        }
    }

    private String resolveBankName(String pkg) {
        if (pkg.contains("seabank") || pkg.contains("bankbke")) return "SeaBank";
        if (pkg.contains("gojek") || pkg.contains("gopay")) return "GoPay";
        if (pkg.contains("shopee")) return "ShopeePay";
        if (pkg.contains("dana")) return "DANA";
        if (pkg.contains("ovo")) return "OVO";
        if (pkg.contains("blu")) return "blu BCA";
        if (pkg.contains("bca")) return "BCA";
        if (pkg.contains("livin")) return "Mandiri";
        if (pkg.contains("brimo")) return "BRImo";
        if (pkg.contains("jago")) return "Jago";
        return "Bank";
    }

    @Override
    public void onNotificationRemoved(StatusBarNotification sbn) {
    }
}