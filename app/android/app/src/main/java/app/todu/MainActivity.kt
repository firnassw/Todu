package app.todu

import android.content.Intent
import android.os.Bundle
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import com.getcapacitor.BridgeActivity
import com.getcapacitor.WebViewListener

class MainActivity : BridgeActivity() {
    /** Alamat dari notifikasi yang baru ditekan, dipakai begitu halamannya siap. */
    private var tujuan: String? = null
    private var siap = false

    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(PluginTodu::class.java)
        super.onCreate(savedInstanceState)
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

    private fun pergi() {
        val ke = tujuan ?: return
        tujuan = null
        bridge.webView.evaluateJavascript("location.hash = '$ke'", null)
    }

    /** App lain juga bisa membuka layar ini, jadi hanya alamat Todu yang diterima. */
    private fun alamat(intent: Intent?): String? {
        val ke = intent?.getStringExtra(BUKA) ?: return null
        // Tombol di notifikasi tidak menutup notifikasinya sendiri, berbeda dengan menekan kartunya.
        intent.data?.schemeSpecificPart?.let { Tampilan.tutup(this, it) }
        return ke.takeIf { it.matches(Regex("#/[a-zA-Z0-9/_-]*")) }
    }

    companion object {
        const val BUKA = "buka"

        /** Selama app terlihat, sinkron latar tidak perlu jalan. */
        @Volatile var terlihat = false
    }
}
