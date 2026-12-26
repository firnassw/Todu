package app.todu

import android.Manifest
import android.annotation.SuppressLint
import android.content.ClipboardManager
import android.content.ComponentName
import android.content.ContentValues
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.PowerManager
import android.provider.MediaStore
import android.provider.Settings
import androidx.activity.result.ActivityResult
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import org.json.JSONArray

/** Yang bisa dipanggil app web, lihat src/data/hp.ts. */
@CapacitorPlugin(name = "Todu", permissions = [Permission(alias = "notifikasi", strings = [Manifest.permission.POST_NOTIFICATIONS])])
class PluginTodu : Plugin() {
    override fun load() { aktif = this }
    override fun handleOnDestroy() { if (aktif === this) aktif = null }

    companion object {
        private var aktif: PluginTodu? = null

        /** Tombol notifikasi ditekan selagi app terlihat, jadi app sendiri yang menerapkannya. */
        fun kabari() { aktif?.notifyListeners("aksi", JSObject()) }

        /** Teks dan app asalnya. Disimpan sampai app siap dan sudah masuk akun. */
        private var titipan: Pair<String, String>? = null

        fun titipkan(teks: String, dari: String) {
            titipan = teks to dari
            aktif?.notifyListeners("titipan", JSObject())
        }
    }

    private fun bacaKeadaan() = JSObject()
        .put("notifikasi", Tampilan.diizinkan(context))
        .put("alarm", Penjadwal.bolehTepat(context))
        .put("baterai", context.getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(context.packageName))
        .put("xiaomi", Build.MANUFACTURER.equals("Xiaomi", ignoreCase = true))

    @PluginMethod
    fun keadaan(call: PluginCall) = call.resolve(bacaKeadaan())

    @PluginMethod
    fun mintaNotifikasi(call: PluginCall) {
        val bisaDitanya = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && getPermissionState("notifikasi").let { it != PermissionState.GRANTED && it != PermissionState.DENIED }
        if (Tampilan.diizinkan(context)) call.resolve(bacaKeadaan())
        else if (bisaDitanya) requestPermissionForAlias("notifikasi", call, "setelahDitanya")
        // Sudah pernah ditolak, jadi Android hanya mengizinkannya dari pengaturan.
        else startActivityForResult(call, Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName), "setelahPengaturan")
    }

    @PermissionCallback
    private fun setelahDitanya(call: PluginCall) = call.resolve(bacaKeadaan())

    @ActivityCallback
    private fun setelahPengaturan(call: PluginCall?, hasil: ActivityResult) { call?.resolve(bacaKeadaan()) }

    /** Tanpa ini, Android boleh menunda sinkron dan pengingat saat layar lama mati. */
    @SuppressLint("BatteryLife")
    @PluginMethod
    fun bukaBaterai(call: PluginCall) =
        startActivityForResult(call, Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.fromParts("package", context.packageName, null)), "setelahPengaturan")

    @PluginMethod
    fun bukaMulaiOtomatis(call: PluginCall) {
        val milikXiaomi = Intent().setComponent(ComponentName("com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"))
        val milikAndroid = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", context.packageName, null))
        // Letak layarnya bisa berbeda di tiap versi HyperOS. Kalau tidak ada, dibuka info app biasa.
        try { activity.startActivity(milikXiaomi) } catch (e: Exception) { activity.startActivity(milikAndroid) }
        call.resolve()
    }

    @PluginMethod
    fun jadwalkan(call: PluginCall) {
        Penjadwal.ganti(context, (call.getArray("daftar") ?: JSONArray()).toString())
        call.resolve()
    }

    @PluginMethod
    fun widget(call: PluginCall) {
        PapanWidget.simpan(context, call.getString("isi") ?: return call.reject("Isi widget kosong"))
        call.resolve()
    }

    /** Lewat alarm yang sama dengan pengingat biasa, supaya yang dicoba benar-benar jalurnya. */
    @PluginMethod
    fun percobaan(call: PluginCall) {
        val waktu = System.currentTimeMillis() + 5000
        Penjadwal.pasang(context, Pengingat("percobaan-$waktu", "percobaan", waktu, "Percobaan berhasil", "Pengingatmu siap.", ""))
        call.resolve()
    }

    @PluginMethod
    fun catatan(call: PluginCall) = call.resolve(JSObject(Catatan.semua(context).toString()))

    @PluginMethod
    fun titipan(call: PluginCall) {
        val (teks, dari) = titipan ?: ("" to "")
        titipan = null
        call.resolve(JSObject().put("teks", teks).put("dari", dari))
    }

    @PluginMethod
    fun aksiBeres(call: PluginCall) {
        Catatan.aksiBeres(context, call.data.getLong("sampai"))
        call.resolve()
    }

    @PluginMethod
    fun simpanBerkas(call: PluginCall) {
        val nama = call.getString("nama") ?: return call.reject("Nama berkas kosong")
        val isi = call.getString("isi") ?: return call.reject("Isi berkas kosong")
        try {
            val rincian = ContentValues().apply {
                put(MediaStore.Downloads.DISPLAY_NAME, nama)
                put(MediaStore.Downloads.MIME_TYPE, "application/json")
                put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
            }
            val berkas = context.contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, rincian) ?: return call.reject("Berkas tidak bisa dibuat")
            context.contentResolver.openOutputStream(berkas)!!.use { it.write(isi.toByteArray()) }
            call.resolve()
        } catch (e: Exception) {
            call.reject("Berkas gagal disimpan", e)
        }
    }

    @PluginMethod
    fun papanKlip(call: PluginCall) {
        val isi = context.getSystemService(ClipboardManager::class.java).primaryClip?.takeIf { it.itemCount > 0 }?.getItemAt(0)
        call.resolve(JSObject().put("teks", isi?.coerceToText(context)?.toString() ?: "").put("html", isi?.htmlText ?: ""))
    }
}
