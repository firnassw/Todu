package app.todu

import android.annotation.SuppressLint
import android.content.Context
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.webkit.WebViewAssetLoader
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.OutOfQuotaPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import java.io.IOException
import java.util.concurrent.TimeUnit
import kotlin.coroutines.resume
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull

/**
 * Sinkron saat app tidak terbuka. Halaman latar.html dijalankan di WebView tanpa tampilan,
 * jadi penyimpanan, login, dan rumus pengingatnya sama persis dengan app, tidak ditulis dua kali.
 */
class KerjaSinkron(ctx: Context, p: WorkerParameters) : CoroutineWorker(ctx, p) {
    override suspend fun doWork(): Result {
        // App yang sedang terlihat sudah menyinkronkan sendiri tiap 30 detik.
        if (MainActivity.terlihat) return Result.success()
        val mulai = System.currentTimeMillis()
        var hasil = coba()
        // Halaman app yang dibekukan Android masih memegang database, jadi ditutup dulu. Todu nanti terbuka dari awal, datanya sudah tersimpan.
        if (hasil in MACET && MainActivity.tutupYangBeku()) {
            Catatan.tambahSinkron(applicationContext, mulai, hasil)
            hasil = coba()
        }
        Catatan.tambahSinkron(applicationContext, mulai, hasil)
        return if (hasil in SELESAI || runAttemptCount >= 2) Result.success() else Result.retry()
    }

    private suspend fun coba() = withContext(Dispatchers.Main) { withTimeoutOrNull(PALING_LAMA) { jalankan() } } ?: KELAMAAN

    private suspend fun jalankan(): String = suspendCancellableCoroutine { lanjut ->
        val ctx = applicationContext
        val utama = Handler(Looper.getMainLooper())
        var web: WebView? = null
        var beres = false
        // Ditunda satu giliran, karena WebView tidak boleh dibuang di dalam panggilannya sendiri.
        val tutup = { hasil: String ->
            utama.post {
                if (!beres) {
                    beres = true
                    web?.destroy()
                    if (lanjut.isActive) lanjut.resume(hasil)
                }
            }
        }
        lanjut.invokeOnCancellation { tutup("dihentikan") }

        web = halamanLatar(
            ctx, "latar.html", "ToduLatar",
            object {
                @JavascriptInterface fun catatan() = Catatan.semua(ctx).toString()
                @JavascriptInterface fun aksiBeres(sampai: String) = Catatan.aksiBeres(ctx, sampai.toLong())
                @JavascriptInterface fun widget(isi: String) = PapanWidget.simpan(ctx, isi)
                @JavascriptInterface fun jadwalkan(daftar: String) = Penjadwal.ganti(ctx, daftar)
                @JavascriptInterface fun selesai(hasil: String) { tutup(hasil.take(200)) }
            }
        ) { tutup(it) }
        if (web == null) tutup("gagal: WebView tidak tersedia")
    }

    companion object {
        private const val PALING_LAMA = 45_000L
        private const val KELAMAAN = "kelamaan"
        private val MACET = setOf(KELAMAAN, "database terkunci")
        private val SELESAI = setOf("ok", "belum masuk", "sesi habis")
        private val internet = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()

        fun berkala(ctx: Context) {
            val kerja = PeriodicWorkRequestBuilder<KerjaSinkron>(30, TimeUnit.MINUTES).setConstraints(internet).build()
            WorkManager.getInstance(ctx).enqueueUniquePeriodicWork("sinkron-berkala", ExistingPeriodicWorkPolicy.KEEP, kerja)
        }

        fun sekarang(ctx: Context) = segera(ctx, "sinkron-sekarang", ExistingWorkPolicy.KEEP, internet)

        /** Menerapkan tombol notifikasi. Tidak menunggu internet, dan yang ditekan belakangan mengantre supaya tidak terlewat. */
        fun terapkan(ctx: Context) = segera(ctx, "terapkan-tombol", ExistingWorkPolicy.APPEND_OR_REPLACE, Constraints.NONE)

        private fun segera(ctx: Context, nama: String, kalauAda: ExistingWorkPolicy, syarat: Constraints) {
            val kerja = OneTimeWorkRequestBuilder<KerjaSinkron>().setConstraints(syarat)
            // Sebelum Android 12, kerja yang didahulukan wajib menampilkan notifikasi sendiri.
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) kerja.setExpedited(OutOfQuotaPolicy.RUN_AS_NON_EXPEDITED_WORK_REQUEST)
            WorkManager.getInstance(ctx).enqueueUniqueWork(nama, kalauAda, kerja.build())
        }
    }
}

/** Membuka satu halaman dari dalam APK tanpa tampilan. Hasilnya null kalau WebView sebentar tidak ada, misalnya saat sedang diperbarui dari Play Store. */
@SuppressLint("SetJavaScriptEnabled", "JavascriptInterface")
internal fun halamanLatar(ctx: Context, halaman: String, nama: String, sambungan: Any, gagal: (String) -> Unit): WebView? {
    val web = try { WebView(ctx) } catch (e: Exception) { return null }
    val aset = WebViewAssetLoader.Builder().setDomain("localhost").addPathHandler("/", AsetWeb(ctx)).build()
    web.settings.javaScriptEnabled = true
    web.settings.domStorageEnabled = true
    web.webViewClient = object : WebViewClient() {
        override fun shouldInterceptRequest(v: WebView, r: WebResourceRequest): WebResourceResponse? = aset.shouldInterceptRequest(r.url)
        // Hanya halaman ini yang boleh dibuka, karena punya sambungan ke Kotlin.
        override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest) = true
        override fun onReceivedError(v: WebView, r: WebResourceRequest, e: WebResourceError) { if (r.isForMainFrame) gagal("gagal: halaman latar tidak termuat") }
        override fun onRenderProcessGone(v: WebView, d: RenderProcessGoneDetail): Boolean { gagal("gagal: kehabisan memori"); return true }
    }
    web.addJavascriptInterface(sambungan, nama)
    web.loadUrl("https://localhost/$halaman")
    return web
}

/** Berkas web di dalam APK, dengan alamat yang sama seperti di app supaya penyimpanannya juga sama. */
private class AsetWeb(private val ctx: Context) : WebViewAssetLoader.PathHandler {
    override fun handle(path: String): WebResourceResponse? = try {
        val jenis = when (path.substringAfterLast('.')) {
            "html" -> "text/html"
            "js" -> "text/javascript"
            "css" -> "text/css"
            else -> "application/octet-stream"
        }
        WebResourceResponse(jenis, "utf-8", ctx.assets.open("public/$path"))
    } catch (e: IOException) {
        null
    }
}
