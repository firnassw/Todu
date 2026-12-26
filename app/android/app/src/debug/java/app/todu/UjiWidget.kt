package app.todu

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.util.Base64
import java.io.File
import org.json.JSONObject

/** Hanya ada di versi debug, dan hanya bisa dipanggil lewat kabel: menggambar widget ke berkas untuk dibandingkan dengan desain. */
class UjiWidget : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        val o = JSONObject(String(Base64.decode(intent.getStringExtra("isi"), Base64.DEFAULT)))
        val t = o.getJSONArray("tugas")
        val k = KeadaanWidget(o.getBoolean("masuk"), o.getBoolean("malam"), o.getString("hari"), List(t.length()) { n -> t.getJSONObject(n).let { BarisWidget("$n", it.getString("nama"), it.getString("sisa"), it.getString("jenis"), it.optBoolean("dicentang")) } })
        val g = GambarWidget(ctx, o.getInt("lebar").toFloat(), o.getInt("tinggi").toFloat()).gambar(k)
        File(ctx.cacheDir, "widget-${o.getString("nama")}.png").outputStream().use { g.compress(Bitmap.CompressFormat.PNG, 100, it) }
    }
}
