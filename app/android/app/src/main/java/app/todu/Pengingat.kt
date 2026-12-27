package app.todu

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject

/** aksi: "selesai", "nanti", atau "buka" dengan alamat di ke. */
data class Tombol(val teks: String, val aksi: String, val ke: String) {
    fun keJson(): JSONObject = JSONObject().put("teks", teks).put("aksi", aksi).put("ke", ke)
}

/** Yang ditandai selesai lewat notifikasi atau widget. kemunculan: tanggal minggunya, hanya untuk tugas mingguan. langkahId: hanya untuk langkah projek. */
data class TugasNotifikasi(val tugasId: String, val kemunculan: String?, val langkahId: String? = null) {
    fun keJson(): JSONObject = JSONObject().put("tugasId", tugasId).put("kemunculan", kemunculan ?: JSONObject.NULL).put("langkahId", langkahId ?: JSONObject.NULL)

    companion object {
        private fun ada(o: JSONObject, nama: String) = if (o.isNull(nama)) null else o.getString(nama)
        fun dari(o: JSONObject) = TugasNotifikasi(o.getString("tugasId"), ada(o, "kemunculan"), ada(o, "langkahId"))
    }
}

/** Satu pengingat yang sudah dihitung app. Bentuknya sama dengan tipe Pengingat di src/aturan/pengingat.ts. */
data class Pengingat(
    val id: String, val jenis: String, val waktu: Long, val judul: String, val teks: String, val buka: String,
    val tombol: List<Tombol> = emptyList(), val tugas: TugasNotifikasi? = null
) {
    fun keJson(): JSONObject = JSONObject().put("id", id).put("jenis", jenis).put("waktu", waktu).put("judul", judul).put("teks", teks).put("buka", buka)
        .put("tombol", JSONArray(tombol.map { it.keJson() })).put("tugas", tugas?.keJson() ?: JSONObject.NULL)

    companion object {
        /** Daftar yang disimpan versi lama belum punya tombol dan tugas. */
        fun dari(o: JSONObject) = Pengingat(
            o.getString("id"), o.getString("jenis"), o.getLong("waktu"), o.getString("judul"), o.getString("teks"), o.getString("buka"),
            o.optJSONArray("tombol")?.let { a -> List(a.length()) { n -> a.getJSONObject(n).let { t -> Tombol(t.getString("teks"), t.getString("aksi"), t.optString("ke")) } } } ?: emptyList(),
            o.optJSONObject("tugas")?.let { TugasNotifikasi.dari(it) }
        )

        fun daftar(isi: String): List<Pengingat> = JSONArray(isi).let { a -> List(a.length()) { dari(a.getJSONObject(it)) } }
    }
}

/** Menaruh pengingat di AlarmManager. Daftarnya disimpan juga, karena Android melupakan alarm setelah HP dinyalakan ulang. */
object Penjadwal {
    private const val DAFTAR = "daftar"

    /** Pengingat yang waktunya lewat saat HP mati masih ditampilkan kalau belum selama ini. */
    private const val MASIH_BERGUNA = 60 * 60_000L

    private fun simpanan(ctx: Context) = ctx.getSharedPreferences("pengingat", Context.MODE_PRIVATE)
    private fun tersimpan(ctx: Context) = Pengingat.daftar(simpanan(ctx).getString(DAFTAR, null) ?: "[]")

    /** Mengganti semua pengingat yang belum muncul dengan daftar baru. */
    @Synchronized
    fun ganti(ctx: Context, isi: String) {
        val kini = System.currentTimeMillis()
        val baru = Pengingat.daftar(isi).filter { it.waktu > kini }
        val id = baru.map { it.id }.toSet()
        // Yang waktunya sudah lewat tidak dibatalkan: alarmnya mungkin sedang dikirim Android.
        tersimpan(ctx).filter { it.waktu > kini && it.id !in id }.forEach { batalkan(ctx, it) }
        simpanan(ctx).edit().putString(DAFTAR, JSONArray(baru.map { it.keJson() }).toString()).apply()
        baru.forEach { pasang(ctx, it) }
    }

    @Synchronized
    fun pasangLagi(ctx: Context) {
        val kini = System.currentTimeMillis()
        for (p in tersimpan(ctx)) {
            if (p.waktu > kini) pasang(ctx, p)
            else if (p.jenis != "sinkron" && kini - p.waktu < MASIH_BERGUNA) Tampilan.tampilkan(ctx, p)
        }
    }

    /** Satu jam lagi, isinya dihitung ulang oleh app. Kalau app belum sempat menghitung, dipakai isi yang lama. */
    @Synchronized
    fun ingatkanLagi(ctx: Context, p: Pengingat) {
        val asal = p.id.substringBefore('~')
        val waktu = System.currentTimeMillis() + 60 * 60_000L
        val nanti = p.copy(id = "$asal~$waktu", waktu = waktu)
        Catatan.tambahTunda(ctx, asal, waktu)
        simpanan(ctx).edit().putString(DAFTAR, JSONArray((tersimpan(ctx) + nanti).map { it.keJson() }).toString()).apply()
        pasang(ctx, nanti)
    }

    /** Sinkron tidak terlihat pengguna, jadi boleh tertunda dan tidak perlu tampil sebagai alarm di HP. */
    fun pasang(ctx: Context, p: Pengingat) = pasangAlarm(ctx, p.waktu, tunda(ctx, p, PendingIntent.FLAG_UPDATE_CURRENT)!!, weker = p.jenis != "sinkron")

    /**
     * weker: jenis yang dipakai jam weker, tanpa bunyi tambahan. Xiaomi mengumpulkan jenis lainnya saat layar mati dan tidak dicas,
     * dan di HP pengguna pengingat 06.30 pernah telat 4 menit karena itu. Akibatnya HP bisa menampilkan ikon jam di bar atas.
     */
    internal fun pasangAlarm(ctx: Context, waktu: Long, kirim: PendingIntent, weker: Boolean) {
        val alarm = ctx.getSystemService(AlarmManager::class.java)
        if (!bolehTepat(ctx)) alarm.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, waktu, kirim)
        else if (weker) alarm.setAlarmClock(AlarmManager.AlarmClockInfo(waktu, bukaApp(ctx)), kirim)
        else alarm.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, waktu, kirim)
    }

    /** Dibuka kalau pengguna menekan jam alarm berikutnya di HP. Alamat datanya membedakannya dari tombol notifikasi dan widget. */
    private fun bukaApp(ctx: Context): PendingIntent =
        PendingIntent.getActivity(ctx, 0, Intent(ctx, MainActivity::class.java).setAction(Intent.ACTION_MAIN).setData(Uri.fromParts("todu", "alarm", null)), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

    fun bolehTepat(ctx: Context) = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || ctx.getSystemService(AlarmManager::class.java).canScheduleExactAlarms()

    private fun batalkan(ctx: Context, p: Pengingat) {
        val kirim = tunda(ctx, p, PendingIntent.FLAG_NO_CREATE) ?: return
        ctx.getSystemService(AlarmManager::class.java).cancel(kirim)
        kirim.cancel()
    }

    /** Alamat datanya berisi id, jadi tiap pengingat punya alarmnya sendiri. */
    private fun tunda(ctx: Context, p: Pengingat, tanda: Int): PendingIntent? {
        val intent = Intent(ctx, PenerimaAlarm::class.java).setData(Uri.fromParts("todu", p.id, null)).putExtra(ISI, p.keJson().toString()).addFlags(Intent.FLAG_RECEIVER_FOREGROUND)
        return PendingIntent.getBroadcast(ctx, 0, intent, tanda or PendingIntent.FLAG_IMMUTABLE)
    }

    const val ISI = "isi"
}

/** Dipanggil Android tepat di waktu pengingat, juga saat app tidak berjalan. */
class PenerimaAlarm : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        val p = Pengingat.dari(JSONObject(intent.getStringExtra(Penjadwal.ISI) ?: return))
        if (p.jenis == "sinkron") KerjaSinkron.sekarang(ctx) else Tampilan.tampilkan(ctx, p)
    }
}

/** Tombol "Selesai" dan "Ingatkan 1 jam lagi" di notifikasi. Jalan tanpa membuka app. */
class PenerimaTombol : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        val p = Pengingat.dari(JSONObject(intent.getStringExtra(Penjadwal.ISI) ?: return))
        when (intent.action) {
            SELESAI -> {
                val tugas = p.tugas ?: return
                Catatan.tambahAksi(ctx, tugas)
                Tampilan.tutupTugas(ctx, tugas)
            }
            NANTI -> Penjadwal.ingatkanLagi(ctx, p)
            else -> return
        }
        Tampilan.tutup(ctx, p.id)
        // Datanya disimpan oleh kode app yang sama: langsung kalau app sedang terlihat, atau lewat halaman latar.
        if (MainActivity.terlihat) PluginTodu.kabari() else KerjaSinkron.terapkan(ctx)
    }

    companion object {
        const val SELESAI = "app.todu.SELESAI"
        const val NANTI = "app.todu.NANTI"
    }
}

/** HP dinyalakan ulang, app diperbarui, atau jam HP diganti. */
class PenerimaSistem : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        Penjadwal.pasangLagi(ctx)
        PapanWidget.gambarUlang(ctx)
        // Jam pengingat mengikuti jam setempat, jadi perlu dihitung ulang kalau zona waktunya berubah.
        if (intent.action == Intent.ACTION_TIMEZONE_CHANGED || intent.action == Intent.ACTION_TIME_CHANGED) KerjaSinkron.sekarang(ctx)
        // Versi baru bisa butuh isi widget yang belum pernah dihitung versi lama.
        if (intent.action == Intent.ACTION_MY_PACKAGE_REPLACED) KerjaSinkron.terapkan(ctx)
    }
}
