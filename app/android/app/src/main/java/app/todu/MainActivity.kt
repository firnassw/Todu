package app.todu

import android.annotation.SuppressLint
import android.content.Intent
import android.os.Bundle
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import com.getcapacitor.BridgeActivity
import com.getcapacitor.WebViewListener
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext

class MainActivity : BridgeActivity() {
    /** Alamat dari notifikasi yang baru ditekan, dipakai begitu halamannya siap. */
    private var tujuan: String? = null
    private var siap = false

    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(PluginTodu::class.java)
        super.onCreate(savedInstanceState)
        sekarang = this
        enableEdgeToEdge()
        // Saat layarnya dibuat ulang oleh Android, alamat lama tidak dibuka lagi.
        if (savedInstanceState == null) tujuan = alamat(intent)
        bridge.addWebViewListener(object : WebViewListener() {
            override fun onPageLoaded(webView: WebView) { siap = true; pergi() }
        })
        KerjaSinkron.berkala(this)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        tujuan = alamat(intent)
        if (siap) pergi()
    }

    override fun onStart() { super.onStart(); terlihat = true }
    override fun onStop() { terlihat = false; super.onStop() }
    override fun onDestroy() { super.onDestroy(); if (sekarang === this) sekarang = null }

    private fun pergi() {
        val ke = tujuan ?: return
        tujuan = null
        bridge.webView.evaluateJavascript("location.hash = '$ke'", null)
    }

    /** App lain juga bisa membuka layar ini, jadi hanya alamat Todu yang diterima. */
    private fun alamat(intent: Intent?): String? {
        val ke = intent?.getStringExtra(BUKA) ?: return null
        // Dibuka dari daftar app terakhir: Android mengirim lagi alamat lama yang sudah pernah dibuka.
        if (intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0) return null
        // Tombol di notifikasi tidak menutup notifikasinya sendiri, berbeda dengan menekan kartunya.
        intent.data?.schemeSpecificPart?.let { Tampilan.tutup(this, it) }
        return ke.takeIf { it.matches(Regex("#/[a-zA-Z0-9/_-]*")) }
    }

    companion object {
        const val BUKA = "buka"

        /** Selama app terlihat, sinkron latar tidak perlu jalan. */
        @Volatile var terlihat = false

        @SuppressLint("StaticFieldLeak")
        private var sekarang: MainActivity? = null

        /** Menutup layar app yang sedang tidak terlihat, lalu menunggu sampai benar-benar tertutup. Hasilnya false kalau tidak ada yang ditutup. */
        suspend fun tutupYangBeku(): Boolean = withContext(Dispatchers.Main) {
            val layar = sekarang?.takeUnless { terlihat } ?: return@withContext false
            layar.finish()
            repeat(50) { if (sekarang == null) return@withContext true; delay(200) }
            false
        }
    }
}
