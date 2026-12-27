package app.todu

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri

/**
 * Hanya ada di versi debug, dan hanya bisa dipanggil lewat kabel: mengukur telatnya alarm tanpa menampilkan notifikasi.
 * detik: jarak tiap alarm dari sekarang, dipisah koma. weker: jenis yang dipakai. Hasilnya di shared_prefs/uji-alarm.xml.
 */
class UjiAlarm : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        val catatan = ctx.getSharedPreferences("uji-alarm", Context.MODE_PRIVATE)
        val rencana = intent.getLongExtra("rencana", 0)
        if (rencana > 0) return catatan.edit().putLong(intent.data!!.schemeSpecificPart, System.currentTimeMillis() - rencana).apply()
        val weker = intent.getBooleanExtra("weker", true)
        catatan.edit().clear().apply()
        for (d in intent.getStringExtra("detik")!!.split(',')) {
            val waktu = System.currentTimeMillis() + d.toLong() * 1000
            val kirim = Intent(ctx, UjiAlarm::class.java).setData(Uri.fromParts("uji", "${if (weker) "weker" else "lama"}-$d", null)).putExtra("rencana", waktu).addFlags(Intent.FLAG_RECEIVER_FOREGROUND)
            Penjadwal.pasangAlarm(ctx, waktu, PendingIntent.getBroadcast(ctx, 0, kirim, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE), weker)
        }
    }
}
