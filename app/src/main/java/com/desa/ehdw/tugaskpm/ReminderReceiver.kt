package com.desa.ehdw.tugaskpm

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import java.util.Calendar
import java.util.Locale

/**
 * Menerima alarm pengingat bulanan, menampilkan notifikasi di panel
 * notifikasi HP bila pengaturan aktif dan pendataan/pemantauan bulan ini
 * belum selesai, lalu menjadwalkan pengingat bulan berikutnya.
 */
class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        val action = intent?.action ?: return
        when (action) {
            Intent.ACTION_BOOT_COMPLETED,
            Intent.ACTION_MY_PACKAGE_REPLACED,
            Intent.ACTION_TIME_CHANGED,
            Intent.ACTION_TIMEZONE_CHANGED -> {
                if (ReminderScheduler.isEnabled(context)) ReminderScheduler.scheduleNext(context)
            }
            ReminderScheduler.ACTION_REMINDER -> {
                if (!ReminderScheduler.isEnabled(context)) return
                val now = Calendar.getInstance()
                val currentMonth = String.format(
                    Locale.US,
                    "%04d-%02d",
                    now.get(Calendar.YEAR),
                    now.get(Calendar.MONTH) + 1
                )
                val stateMonth = ReminderScheduler.stateMonth(context)
                // Bila aplikasi belum dibuka bulan ini, status belum diketahui:
                // tetap ingatkan agar kader memeriksa pendataan/pemantauan.
                val incomplete = if (stateMonth == currentMonth) {
                    ReminderScheduler.stateIncomplete(context)
                } else {
                    true
                }
                if (incomplete) showNotification(context)
                ReminderScheduler.scheduleNext(context)
            }
        }
    }

    private fun showNotification(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            return
        }
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Pengingat Pendataan",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Pengingat bulanan pendataan dan pemantauan sasaran"
            }
            manager.createNotificationChannel(channel)
        }
        val message = "5 hari lagi ganti bulan. Jika pendataan atau pemantauan bulan ini belum selesai, segera lengkapi di aplikasi TUGAS KPM."
        val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
            ?: Intent(context, MainActivity::class.java)
        launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        val contentIntent = PendingIntent.getActivity(
            context,
            7302,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val notification = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle("Pengingat Pendataan & Pemantauan")
            .setContentText(message)
            .setStyle(NotificationCompat.BigTextStyle().bigText(message))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(contentIntent)
            .build()
        try {
            manager.notify(NOTIFICATION_ID, notification)
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    companion object {
        const val CHANNEL_ID = "kpm_reminder_channel"
        const val NOTIFICATION_ID = 7303
    }
}
