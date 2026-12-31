package com.desa.ehdw.tugaskpm

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import java.util.Calendar

/**
 * Penjadwal pengingat bulanan di panel notifikasi HP.
 *
 * Pengingat berbunyi pada H-5 sebelum pergantian bulan (tanggal 1 bulan
 * berikutnya dikurangi 5 hari) pukul 08.00 waktu perangkat. Pengaturan
 * aktif/nonaktif dan status "belum selesai" disimpan di SharedPreferences
 * agar dapat dibaca juga oleh ReminderReceiver saat aplikasi tidak berjalan.
 */
object ReminderScheduler {
    const val PREFS = "kpm_reminder"
    const val KEY_ENABLED = "enabled"
    const val KEY_MONTH = "state_month"
    const val KEY_INCOMPLETE = "state_incomplete"
    const val ACTION_REMINDER = "com.desa.ehdw.tugaskpm.action.MONTHLY_REMINDER"
    const val REQUEST_CODE = 7301
    const val REMINDER_HOUR = 8

    private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun isEnabled(context: Context): Boolean = prefs(context).getBoolean(KEY_ENABLED, false)

    fun setEnabled(context: Context, enabled: Boolean) {
        prefs(context).edit().putBoolean(KEY_ENABLED, enabled).apply()
        if (enabled) scheduleNext(context) else cancel(context)
    }

    fun updateState(context: Context, monthKey: String, incomplete: Boolean) {
        prefs(context).edit()
            .putString(KEY_MONTH, monthKey)
            .putBoolean(KEY_INCOMPLETE, incomplete)
            .apply()
        if (isEnabled(context)) scheduleNext(context)
    }

    fun stateMonth(context: Context): String = prefs(context).getString(KEY_MONTH, "") ?: ""

    fun stateIncomplete(context: Context): Boolean = prefs(context).getBoolean(KEY_INCOMPLETE, true)

    /** H-5 sebelum ganti bulan untuk bulan (year, month0) pukul 08.00. */
    fun triggerForMonth(year: Int, month0: Int): Calendar {
        val cal = Calendar.getInstance()
        cal.clear()
        cal.set(year, month0, 1, REMINDER_HOUR, 0, 0)
        cal.add(Calendar.MONTH, 1)
        cal.add(Calendar.DAY_OF_MONTH, -5)
        return cal
    }

    /** Waktu pengingat berikutnya yang masih akan datang. */
    fun nextTrigger(now: Calendar = Calendar.getInstance()): Calendar {
        var year = now.get(Calendar.YEAR)
        var month = now.get(Calendar.MONTH)
        var trigger = triggerForMonth(year, month)
        if (!trigger.after(now)) {
            month += 1
            if (month > 11) {
                month = 0
                year += 1
            }
            trigger = triggerForMonth(year, month)
        }
        return trigger
    }

    fun scheduleNext(context: Context) {
        if (!isEnabled(context)) return
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val trigger = nextTrigger()
        val intent = Intent(context, ReminderReceiver::class.java).setAction(ACTION_REMINDER)
        val pending = PendingIntent.getBroadcast(
            context,
            REQUEST_CODE,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        try {
            // Tidak memerlukan izin exact alarm; Android boleh menggeser sedikit
            // demi hemat baterai, tetap pada hari H-5.
            alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, trigger.timeInMillis, pending)
        } catch (e: Exception) {
            alarmManager.set(AlarmManager.RTC_WAKEUP, trigger.timeInMillis, pending)
        }
    }

    fun cancel(context: Context) {
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val intent = Intent(context, ReminderReceiver::class.java).setAction(ACTION_REMINDER)
        val pending = PendingIntent.getBroadcast(
            context,
            REQUEST_CODE,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        alarmManager.cancel(pending)
        pending.cancel()
    }
}
