package app.todu

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.View
import android.widget.RemoteViews
import org.json.JSONArray
import org.json.JSONObject

/**
 * Isi widget yang dihitung app (src/aturan/widget.ts), dan centang yang baru ditekan.
 * Teks sisa waktu sudah disiapkan app untuk beberapa hari, jadi di sini tinggal dipilih menurut jam sekarang.
 */
object PapanWidget {
    private const val ISI = "isi"
    private const val CENTANG = "centang"
    private const val SELESAI = "selesai"

    /** Selama ini centang bisa dibatalkan dengan menekannya lagi. */
    const val JEDA_BATAL = 3500L

    private fun simpanan(ctx: Context) = ctx.getSharedPreferences("widget", Context.MODE_PRIVATE)
    private fun isi(ctx: Context) = simpanan(ctx).getString(ISI, null)?.let { JSONObject(it) }
    private fun centang(ctx: Context) = JSONObject(simpanan(ctx).getString(CENTANG, null) ?: "{}")
    private fun selesai(ctx: Context): Set<String> = simpanan(ctx).getStringSet(SELESAI, null) ?: emptySet()

    /** Nilai yang berlaku sekarang dari [[sejak, nilai], ...]. */
    private fun kini(lini: JSONArray, sekarang: Long): Any = (0 until lini.length()).map { lini.getJSONArray(it) }.last { it.getLong(0) <= sekarang }.get(1)
    private fun berikutnya(lini: JSONArray, sekarang: Long) = (0 until lini.length()).map { lini.getJSONArray(it).getLong(0) }.firstOrNull { it > sekarang }

    /** Isi baru dari app. Yang sudah selesai pasti sudah tidak ada di dalamnya. */
    @Synchronized
    fun simpan(ctx: Context, baru: String) {
        simpanan(ctx).edit().putString(ISI, baru).remove(SELESAI).apply()
        gambarUlang(ctx)
    }

    private fun tugas(ctx: Context): List<JSONObject> {
        val semua = isi(ctx)?.getJSONArray("tugas") ?: return emptyList()
        val beres = selesai(ctx)
        return List(semua.length()) { semua.getJSONObject(it) }.filter { it.getString("id") !in beres && !Catatan.menungguSelesai(ctx, TugasNotifikasi.dari(it.getJSONObject("tujuan"))) }
    }

    fun malam(ctx: Context) = isi(ctx)?.let { kini(it.getJSONArray("malam"), System.currentTimeMillis()) as Boolean } ?: false

    /** Untuk membaca matkul dan tanggal. Belum ada kalau isinya masih dari versi lama. */
    fun jadwal(ctx: Context): String? = isi(ctx)?.optJSONObject("jadwal")?.toString()

    /** Tugas baru dari kotak tulis, disimpan app walaupun app-nya tidak terbuka. */
    fun titipTulisan(ctx: Context, teks: String) {
        Catatan.tambahTulis(ctx, teks)
        terapkan(ctx)
    }

    private fun terapkan(ctx: Context) = if (MainActivity.terlihat) PluginTodu.kabari() else KerjaSinkron.terapkan(ctx)

    private fun keadaan(ctx: Context, sekarang: Long): KeadaanWidget {
        val i = isi(ctx) ?: return KeadaanWidget(false, false, "", emptyList())
        val c = centang(ctx)
        return KeadaanWidget(i.getBoolean("masuk"), kini(i.getJSONArray("malam"), sekarang) as Boolean, kini(i.getJSONArray("hari"), sekarang) as String, tugas(ctx).take(3).map {
            val s = kini(it.getJSONArray("sisa"), sekarang) as JSONObject
            BarisWidget(it.getString("id"), it.getString("nama"), s.getString("teks"), s.getString("jenis"), c.has(it.getString("id")))
        })
    }

    @Synchronized
    fun gambarUlang(ctx: Context) {
        val pengatur = AppWidgetManager.getInstance(ctx)
        val semua = pengatur.getAppWidgetIds(ComponentName(ctx, WidgetTodu::class.java))
        if (semua.isEmpty()) return
        val sekarang = System.currentTimeMillis()
        val k = keadaan(ctx, sekarang)
        for (id in semua) pengatur.updateAppWidget(id, tampilan(ctx, k, pengatur.getAppWidgetOptions(id)))
        pasangGantian(ctx, sekarang)
    }

    /** Digambar lagi tepat saat teks atau latarnya berganti. Tidak membangunkan HP, cukup saat layarnya menyala. */
    private fun pasangGantian(ctx: Context, sekarang: Long) {
        val i = isi(ctx) ?: return
        val saat = (tugas(ctx).take(3).map { it.getJSONArray("sisa") } + i.getJSONArray("malam") + i.getJSONArray("hari")).mapNotNull { berikutnya(it, sekarang) }.minOrNull() ?: return
        ctx.getSystemService(AlarmManager::class.java).set(AlarmManager.RTC, saat, tekan(ctx, PenerimaWidget.GAMBAR, "gantian"))
    }

    private fun tekan(ctx: Context, aksi: String, id: String): PendingIntent = PendingIntent.getBroadcast(
        ctx, 0, Intent(ctx, PenerimaWidget::class.java).setAction(aksi).setData(Uri.fromParts("widget", id, null)).putExtra(PenerimaWidget.ID, id).addFlags(Intent.FLAG_RECEIVER_FOREGROUND),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    private fun buka(ctx: Context, ke: String): PendingIntent = PendingIntent.getActivity(
        ctx, 0, Intent(ctx, MainActivity::class.java).setAction(Intent.ACTION_MAIN).setData(Uri.fromParts("widget", ke, null)).putExtra(MainActivity.BUKA, ke)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    private fun tampilan(ctx: Context, k: KeadaanWidget, ukuran: Bundle): RemoteViews {
        // HP dipegang tegak: lebar terkecil dan tinggi terbesar yang berlaku.
        val lebar = ukuran.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH).let { if (it > 0) it.coerceAtMost(600) else 357 }
        val tinggi = ukuran.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT).let { if (it > 0) it.coerceAtMost(400) else 176 }
        val v = RemoteViews(ctx.packageName, R.layout.widget)
        v.setImageViewBitmap(R.id.gambar, GambarWidget(ctx, lebar.toFloat(), tinggi.toFloat()).gambar(k))
        v.setContentDescription(R.id.gambar, when {
            !k.masuk -> "Todu, masuk dulu untuk melihat tugasmu"
            k.tugas.isEmpty() -> "Todu, tidak ada deadline 7 hari ke depan"
            else -> "Kerjakan dulu: " + k.tugas.joinToString(". ") { "${it.nama}, ${if (it.dicentang) "selesai" else it.sisa}" }
        })
        v.setOnClickPendingIntent(R.id.gambar, buka(ctx, "#/hari-ini"))
        val utama = k.tugas.firstOrNull()
        v.setViewVisibility(R.id.tandai, if (utama != null) View.VISIBLE else View.GONE)
        if (utama != null) centangi(ctx, v, R.id.tandai, utama)
        listOf(Triple(R.id.pil1, R.id.pil1_centang, k.tugas.getOrNull(1)), Triple(R.id.pil2, R.id.pil2_centang, k.tugas.getOrNull(2))).forEach { (pil, batu, b) ->
            v.setViewVisibility(pil, if (b != null) View.VISIBLE else View.INVISIBLE)
            if (b != null) centangi(ctx, v, batu, b)
        }
        val banyak = k.tugas.size > 1
        v.setViewVisibility(R.id.baris_pil, if (banyak) View.VISIBLE else View.GONE)
        v.setViewVisibility(R.id.tambah_lebar, if (banyak) View.GONE else View.VISIBLE)
        val tambah = if (k.masuk) PendingIntent.getActivity(ctx, 0, Intent(ctx, TulisCepat::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE) else buka(ctx, "#/")
        v.setOnClickPendingIntent(R.id.tambah, tambah)
        v.setOnClickPendingIntent(R.id.tambah_lebar, tambah)
        return v
    }

    private fun centangi(ctx: Context, v: RemoteViews, tempat: Int, b: BarisWidget) {
        v.setOnClickPendingIntent(tempat, tekan(ctx, PenerimaWidget.CENTANG, b.id))
        v.setContentDescription(tempat, if (b.dicentang) "Batalkan ${b.nama}" else "Tandai ${b.nama} selesai")
    }

    /** Hasilnya true kalau jadi dicentang, false kalau centangnya dibatalkan. */
    @Synchronized
    fun tekanCentang(ctx: Context, id: String): Boolean {
        val c = centang(ctx)
        val jadi = !c.has(id)
        if (jadi) c.put(id, System.currentTimeMillis()) else c.remove(id)
        simpanan(ctx).edit().putString(CENTANG, c.toString()).apply()
        gambarUlang(ctx)
        return jadi
    }

    /** Centang yang tidak dibatalkan diserahkan ke app, lalu tugas berikutnya naik. umur: hanya yang sudah selama ini. */
    @Synchronized
    fun tetapkan(ctx: Context, umur: Long = JEDA_BATAL - 200) {
        val c = centang(ctx)
        val sekarang = System.currentTimeMillis()
        val jadi = tugas(ctx).filter { c.has(it.getString("id")) && sekarang - c.getLong(it.getString("id")) >= umur }
        if (jadi.isEmpty()) return
        for (t in jadi) {
            val tujuan = TugasNotifikasi.dari(t.getJSONObject("tujuan"))
            Catatan.tambahAksi(ctx, tujuan)
            Tampilan.tutupTugas(ctx, tujuan)
            c.remove(t.getString("id"))
        }
        simpanan(ctx).edit().putString(CENTANG, c.toString()).putStringSet(SELESAI, selesai(ctx) + jadi.map { it.getString("id") }).apply()
        gambarUlang(ctx)
        terapkan(ctx)
    }
}

/** Dipanggil Android saat widget dipasang, diubah ukurannya, dan tiap 30 menit. */
class WidgetTodu : AppWidgetProvider() {
    override fun onUpdate(ctx: Context, pengatur: AppWidgetManager, semua: IntArray) {
        PapanWidget.tetapkan(ctx)
        PapanWidget.gambarUlang(ctx)
    }

    override fun onAppWidgetOptionsChanged(ctx: Context, pengatur: AppWidgetManager, id: Int, ukuran: Bundle) = PapanWidget.gambarUlang(ctx)

    /** Widget pertama: isinya mungkin belum pernah dihitung. */
    override fun onEnabled(ctx: Context) = KerjaSinkron.terapkan(ctx)
}

/** Centang di widget, dan saatnya teks atau latar berganti. */
class PenerimaWidget : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        if (intent.action == GAMBAR) return PapanWidget.gambarUlang(ctx)
        val id = intent.getStringExtra(ID) ?: return
        if (intent.action != CENTANG || !PapanWidget.tekanCentang(ctx, id)) return
        // Ditunggu sebentar supaya salah tekan bisa dibatalkan dari widget itu juga.
        val tunggu = goAsync()
        Handler(Looper.getMainLooper()).postDelayed({ try { PapanWidget.tetapkan(ctx) } finally { tunggu.finish() } }, PapanWidget.JEDA_BATAL)
    }

    companion object {
        const val CENTANG = "app.todu.CENTANG"
        const val GAMBAR = "app.todu.GAMBAR"
        const val ID = "id"
    }
}
