package app.todu

import android.Manifest
import android.annotation.SuppressLint
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Bundle
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import java.util.UUID
import org.json.JSONArray
import org.json.JSONObject

/** Menampilkan pengingat sebagai notifikasi. Bentuk kartunya mengikuti HP. */
object Tampilan {
    private const val SALURAN = "pengingat"
    private const val TUGAS = "todu.tugas"

    /** Batu berikon di kartu notifikasi, sama dengan yang ada di Pengaturan. */
    private fun gambar(jenis: String) = when (jenis) {
        "pagi" -> R.drawable.notif_pagi
        "h3" -> R.drawable.notif_h3
        "kelas" -> R.drawable.notif_kelas
        "pretest" -> R.drawable.notif_pretest
        "jam3" -> R.drawable.notif_jam3
        "menit10" -> R.drawable.notif_menit10
        else -> R.drawable.notif_malam
    }

    /** Alamat web dibuka di browser, selain itu di app. nomor membedakan tombol dalam satu notifikasi. */
    private fun bukaan(ctx: Context, id: String, ke: String, nomor: Int): PendingIntent {
        val web = ke.startsWith("https://") || ke.startsWith("http://")
        val tujuan = if (web) Intent(ctx, BukaTautan::class.java).putExtra(BukaTautan.ALAMAT, ke)
            else Intent(ctx, MainActivity::class.java).setAction(Intent.ACTION_MAIN).putExtra(MainActivity.BUKA, ke)
        tujuan.setData(Uri.fromParts("todu", id, null)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        return PendingIntent.getActivity(ctx, nomor, tujuan, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    private fun tekan(ctx: Context, p: Pengingat, t: Tombol, nomor: Int): PendingIntent = when (t.aksi) {
        "buka" -> bukaan(ctx, p.id, t.ke, nomor)
        else -> {
            val kirim = Intent(ctx, PenerimaTombol::class.java).setAction(if (t.aksi == "selesai") PenerimaTombol.SELESAI else PenerimaTombol.NANTI)
                .setData(Uri.fromParts("todu", p.id, null)).putExtra(Penjadwal.ISI, p.keJson().toString()).addFlags(Intent.FLAG_RECEIVER_FOREGROUND)
            PendingIntent.getBroadcast(ctx, nomor, kirim, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        }
    }

    fun tutup(ctx: Context, id: String) = NotificationManagerCompat.from(ctx).cancel(id, 0)

    /** Menutup semua notifikasi lain tentang tugas yang baru ditandai selesai. */
    fun tutupTugas(ctx: Context, t: TugasNotifikasi) {
        val kunci = t.keJson().toString()
        val pengatur = ctx.getSystemService(NotificationManager::class.java)
        pengatur.activeNotifications.filter { it.notification.extras.getString(TUGAS) == kunci }.forEach { pengatur.cancel(it.tag, it.id) }
    }

    fun diizinkan(ctx: Context) = NotificationManagerCompat.from(ctx).areNotificationsEnabled()

    @SuppressLint("MissingPermission")
    fun tampilkan(ctx: Context, p: Pengingat) {
        // Dicatat hanya kalau benar-benar tampil, supaya hasil uji tidak terlihat lebih baik dari kenyataannya.
        if (!diizinkan(ctx) || Catatan.sudahMuncul(ctx, p.id)) return
        // Baru ditandai selesai dari notifikasi lain, tetapi pengingatnya belum sempat dihitung ulang.
        if (p.tugas != null && Catatan.menungguSelesai(ctx, p.tugas)) return
        val pengatur = NotificationManagerCompat.from(ctx)
        pengatur.createNotificationChannel(NotificationChannel(SALURAN, "Pengingat", NotificationManager.IMPORTANCE_HIGH))
        val isi = NotificationCompat.Builder(ctx, SALURAN)
            .setSmallIcon(R.drawable.ic_stat_todu)
            .setLargeIcon(BitmapFactory.decodeResource(ctx.resources, gambar(p.jenis)))
            .setColor(ctx.getColor(R.color.todu_hijau))
            .setContentTitle(p.judul)
            .setContentText(p.teks.ifEmpty { null })
            .setStyle(if (p.teks.isEmpty()) null else NotificationCompat.BigTextStyle().bigText(p.teks))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setAutoCancel(true)
            .setContentIntent(bukaan(ctx, p.id, p.buka, 0))
        p.tombol.forEachIndexed { n, t -> isi.addAction(0, t.teks, tekan(ctx, p, t, n + 1)) }
        if (p.tugas != null) isi.addExtras(Bundle().apply { putString(TUGAS, p.tugas.keJson().toString()) })
        pengatur.notify(p.id, 0, isi.build())
        Catatan.tambahMuncul(ctx, p)
    }
}

/** Yang dicatat HP untuk app: pengingat yang muncul, sinkron latar, notifikasi yang ditunda, dan tombol "Selesai" yang belum diterapkan. */
object Catatan {
    private const val MUNCUL = "muncul"
    private const val SINKRON = "sinkron"
    private const val TUNDA = "tunda"
    private const val AKSI = "aksi"
    private const val PALING_BANYAK = 300

    private fun simpanan(ctx: Context) = ctx.getSharedPreferences("catatan", Context.MODE_PRIVATE)
    private fun baca(ctx: Context, kunci: String) = JSONArray(simpanan(ctx).getString(kunci, null) ?: "[]")

    private fun daftar(ctx: Context, kunci: String) = baca(ctx, kunci).let { a -> List(a.length()) { a.getJSONObject(it) } }

    @Synchronized
    private fun ganti(ctx: Context, kunci: String, ubah: (List<JSONObject>) -> List<JSONObject>) =
        simpanan(ctx).edit().putString(kunci, JSONArray(ubah(daftar(ctx, kunci)).takeLast(PALING_BANYAK)).toString()).apply()

    private fun tambah(ctx: Context, kunci: String, o: JSONObject) = ganti(ctx, kunci) { it + o }

    fun sudahMuncul(ctx: Context, id: String) = daftar(ctx, MUNCUL).any { it.getString("id") == id }
    fun tambahMuncul(ctx: Context, p: Pengingat) = tambah(ctx, MUNCUL, JSONObject().put("id", p.id).put("rencana", p.waktu).put("muncul", System.currentTimeMillis()))
    fun tambahSinkron(ctx: Context, waktu: Long, hasil: String) = tambah(ctx, SINKRON, JSONObject().put("waktu", waktu).put("hasil", hasil))

    /** Satu notifikasi asal hanya punya satu tundaan, dan yang sudah lewat dibuang. */
    fun tambahTunda(ctx: Context, id: String, waktu: Long) = ganti(ctx, TUNDA) { lama -> lama.filter { it.getString("id") != id && it.getLong("waktu") > System.currentTimeMillis() } + JSONObject().put("id", id).put("waktu", waktu) }

    fun tambahAksi(ctx: Context, t: TugasNotifikasi) = tambah(ctx, AKSI, t.keJson().put("waktu", System.currentTimeMillis()))
    /** Tugas yang ditulis di kotak widget. Nomornya dibuat di sini, supaya tidak tersimpan dua kali kalau diterapkan ulang. */
    fun tambahTulis(ctx: Context, teks: String) = tambah(ctx, AKSI, JSONObject().put("tulis", JSONObject().put("id", UUID.randomUUID().toString()).put("teks", teks)).put("waktu", System.currentTimeMillis()))
    fun menungguSelesai(ctx: Context, t: TugasNotifikasi) = daftar(ctx, AKSI).any { !it.has("tulis") && TugasNotifikasi.dari(it) == t }
    fun aksiBeres(ctx: Context, sampai: Long) = ganti(ctx, AKSI) { lama -> lama.filter { it.getLong("waktu") > sampai } }

    fun semua(ctx: Context): JSONObject = JSONObject().also { o -> for (k in listOf(MUNCUL, SINKRON, TUNDA, AKSI)) o.put(k, baca(ctx, k)) }
}
