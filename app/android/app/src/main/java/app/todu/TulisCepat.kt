package app.todu

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Bitmap
import android.graphics.BlurMaskFilter
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorFilter
import android.graphics.LinearGradient
import android.graphics.Outline
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PixelFormat
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.drawable.Drawable
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.os.Build
import android.os.Bundle
import android.text.InputFilter
import android.text.InputType
import android.util.Base64
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.view.animation.OvershootInterpolator
import android.view.inputmethod.EditorInfo
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.PopupWindow
import android.widget.TextView
import android.widget.Toast
import androidx.core.widget.doAfterTextChanged
import java.util.function.Consumer
import org.json.JSONArray
import org.json.JSONObject

/**
 * Kotak tulis di atas layar utama, dibuka dari tombol tambah di widget supaya app tidak perlu terbuka.
 * Matkul dan tanggalnya dibaca halaman tulis.html, dan tugasnya disimpan lewat jalur yang sama dengan centang widget (src/data/aksi.ts).
 */
class TulisCepat : Activity() {
    private lateinit var tulisan: EditText
    private lateinit var terbaca: LinearLayout
    private var atas: PopupWindow? = null
    private var pembaca: WebView? = null
    private var siap = false
    private var malam = false
    private val saatBuram = Consumer<Boolean> { pasangKaca(it) }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        malam = PapanWidget.malam(this)
        setContentView(isi())
        window.setGravity(Gravity.BOTTOM)
        window.attributes = window.attributes.apply { width = lebar(); height = WRAP_CONTENT; y = dp(14f) }
        pasangKaca(false)
        tulisan.requestFocus()
    }

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        // Dipanggil sekali saat didaftarkan, lalu tiap berubah. Mode hemat baterai mematikan efek buram.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) windowManager.addCrossWindowBlurEnabledListener(saatBuram)
        window.decorView.post { if (!isFinishing) { tampilkanAtas(); siapkanPembaca() } }
    }

    override fun onDetachedFromWindow() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) windowManager.removeCrossWindowBlurEnabledListener(saatBuram)
        super.onDetachedFromWindow()
    }

    override fun onDestroy() {
        atas?.dismiss()
        pembaca?.destroy()
        pembaca = null
        super.onDestroy()
    }

    /** Tanpa efek buram, kacanya dibuat hampir pekat supaya tulisannya tetap terbaca di atas ikon apa pun. */
    private fun pasangKaca(buram: Boolean) {
        val warna = if (malam) Color.argb(if (buram) 128 else 238, if (buram) 72 else 44, if (buram) 88 else 55, if (buram) 132 else 92) else Color.argb(if (buram) 128 else 236, 46, 59, 52)
        window.setBackgroundDrawable(Kaca(warna, dp(30f).toFloat(), dp(1f).toFloat()))
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) window.setBackgroundBlurRadius(if (buram) dp(24f) else 0)
    }

    private fun isi() = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(dp(20f), dp(16f), dp(14f), dp(14f))
        addView(teks("Tugas baru", 14f, R.font.inter_medium))
        tulisan = EditText(context).apply {
            huruf(this, 24f, R.font.inter_regular)
            letterSpacing = -.02f
            hint = "Tulis tugasmu"
            setHintTextColor(0xA6FFFFFF.toInt())
            background = null
            setPadding(0, 0, 0, 0)
            setTextCursorDrawable(GradientDrawable().apply { setColor(0xFFFFC65C.toInt()); setSize(dp(2f), 0) })
            inputType = InputType.TYPE_CLASS_TEXT
            imeOptions = EditorInfo.IME_ACTION_DONE
            filters = arrayOf(InputFilter.LengthFilter(200))
            doAfterTextChanged { baca() }
            setOnEditorActionListener { _, _, _ -> simpan(); true }
        }
        addView(tulisan, LinearLayout.LayoutParams(MATCH_PARENT, dp(44f)))
        terbaca = LinearLayout(context).apply { gravity = Gravity.CENTER_VERTICAL }
        addView(LinearLayout(context).apply {
            gravity = Gravity.CENTER_VERTICAL
            addView(terbaca, LinearLayout.LayoutParams(0, MATCH_PARENT, 1f))
            addView(ImageView(context).apply {
                setImageResource(R.drawable.tulis_tambah)
                scaleType = ImageView.ScaleType.CENTER
                background = tekan(if (malam) 0xFF4467AE.toInt() else 0xFF17231F.toInt(), 25f, Color.WHITE)
                contentDescription = "Simpan tugas"
                setOnClickListener { simpan() }
            }, LinearLayout.LayoutParams(dp(50f), dp(50f)))
        }, LinearLayout.LayoutParams(MATCH_PARENT, dp(50f)).apply { topMargin = dp(4f) })
        tampilkan(emptyList())
    }

    /** Batu dan "Isi lengkap" berada di luar kaca, jadi jendelanya sendiri. Ikut bergeser bersama kotaknya saat papan ketik muncul. */
    private fun tampilkanAtas() {
        val tinggi = dp(TINGGI_BATU)
        val batu = ImageView(this).apply { setImageResource(if (malam) R.drawable.tulis_batu_malam else R.drawable.tulis_batu); translationY = tinggi.toFloat() }
        val isi = FrameLayout(this).apply {
            setOnClickListener { finish() }
            // Bagian bawah gambarnya kosong dan terpotong jendela, jadi batunya menapak tepat di tepi kaca dan muncul dari baliknya.
            addView(batu, FrameLayout.LayoutParams(dp(104f), dp(104f), Gravity.END or Gravity.TOP).apply { rightMargin = dp(30f) })
            addView(teks("Isi lengkap", 15f, R.font.inter_medium, 0xFF17231F.toInt()).apply {
                gravity = Gravity.CENTER
                setPadding(dp(18f), 0, dp(18f), 0)
                background = tekan(if (malam) 0xFFEFF3FA.toInt() else Color.WHITE, 22f, 0xFF17231F.toInt())
                setOnClickListener { isiLengkap() }
            }, FrameLayout.LayoutParams(WRAP_CONTENT, dp(44f), Gravity.START or Gravity.BOTTOM).apply { bottomMargin = dp(10f) })
        }
        atas = PopupWindow(isi, lebar(), tinggi).apply {
            isClippingEnabled = false
            softInputMode = android.view.WindowManager.LayoutParams.SOFT_INPUT_ADJUST_NOTHING
            showAtLocation(window.decorView, Gravity.TOP or Gravity.START, 0, -tinggi)
        }
        batu.animate().translationY(0f).setStartDelay(120).setDuration(420).setInterpolator(OvershootInterpolator(1.1f)).start()
    }

    private fun siapkanPembaca() {
        val jadwal = PapanWidget.jadwal(this) ?: return
        pembaca = halamanLatar(applicationContext, "tulis.html", "ToduTulis", object {
            @JavascriptInterface fun jadwal() = jadwal
            @JavascriptInterface fun siap() = runOnUiThread { siap = true; baca() }
        }) { runOnUiThread { siap = false; pembaca?.destroy(); pembaca = null } }
    }

    private fun baca() {
        val teks = tulisan.text.toString()
        if (teks.isBlank()) return tampilkan(emptyList())
        if (siap) pembaca?.evaluateJavascript("baca(${JSONObject.quote(teks)})") { hasil ->
            // Jawaban untuk tulisan yang sudah berubah tidak dipakai.
            if (teks == tulisan.text.toString()) tampilkan(runCatching { JSONArray(hasil).let { a -> List(a.length()) { a.getString(it) } } }.getOrDefault(emptyList()))
        }
    }

    private fun tampilkan(keping: List<String>) {
        terbaca.removeAllViews()
        if (keping.isEmpty() && tulisan.text.isBlank()) terbaca.addView(teks("Matkul dan tanggalnya terbaca sendiri", 14f, R.font.inter_regular, 0xD9FFFFFF.toInt()))
        for (k in keping) terbaca.addView(teks(k, 14f, R.font.inter_semibold, 0xFF17231F.toInt()).apply {
            maxLines = 1
            setPadding(dp(12f), dp(5f), dp(12f), dp(6f))
            background = GradientDrawable().apply { setColor(0xFFBFE6B8.toInt()); cornerRadius = dp(15f).toFloat() }
        }, LinearLayout.LayoutParams(WRAP_CONTENT, WRAP_CONTENT).apply { rightMargin = dp(6f) })
        terbaca.contentDescription = keping.joinToString(", ").ifEmpty { null }
    }

    private fun simpan() {
        val teks = tulisan.text.toString().trim()
        if (teks.isEmpty()) return
        PapanWidget.titipTulisan(applicationContext, teks)
        Toast.makeText(applicationContext, "Tugas ditambah", Toast.LENGTH_SHORT).show()
        finish()
    }

    /** Tulisannya dibawa ke app lewat alamat, jadi hanya memakai huruf yang diterima MainActivity. */
    private fun isiLengkap() {
        // Yang kosong dikirim sebagai spasi, supaya tetap membuka isian lengkap dan bukan input cepat lagi.
        val kode = Base64.encodeToString(tulisan.text.toString().trim().ifEmpty { " " }.toByteArray(), Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING)
        startActivity(Intent(this, MainActivity::class.java).setAction(Intent.ACTION_MAIN).putExtra(MainActivity.BUKA, "#/hari-ini/tulis/$kode").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP))
        finish()
    }

    private fun lebar() = minOf(resources.displayMetrics.widthPixels - dp(28f), dp(440f))
    private fun dp(n: Float) = (n * resources.displayMetrics.density).toInt()

    /** Ukurannya dp seperti di widget, supaya susunannya tidak rusak saat huruf HP diperbesar. */
    private fun huruf(t: TextView, ukuran: Float, jenis: Int, warna: Int = Color.WHITE) {
        t.setTextSize(TypedValue.COMPLEX_UNIT_DIP, ukuran)
        t.typeface = resources.getFont(jenis)
        t.setTextColor(warna)
        t.includeFontPadding = false
    }

    private fun teks(isi: String, ukuran: Float, jenis: Int, warna: Int = Color.WHITE) = TextView(this).apply { text = isi; huruf(this, ukuran, jenis, warna) }
    private fun tekan(warna: Int, sudut: Float, riak: Int) = RippleDrawable(ColorStateList.valueOf(riak and 0x33FFFFFF), GradientDrawable().apply { setColor(warna); cornerRadius = dp(sudut).toFloat() }, null)

    private companion object {
        const val TINGGI_BATU = 85f
    }
}

/** Kaca Todu: isi tembus, tepi atas dan bawah yang terang, dan cahaya tipis di dalamnya. Sama dengan .kaca di app.css. */
private class Kaca(private val warna: Int, private val sudut: Float, private val dp: Float) : Drawable() {
    private var gambar: Bitmap? = null

    override fun onBoundsChange(b: android.graphics.Rect) { gambar = null }

    override fun draw(c: Canvas) {
        if (bounds.isEmpty) return
        // Digambar sekali ke bitmap, karena cahaya buramnya tidak selalu didukung kanvas layar.
        c.drawBitmap(gambar ?: lukis().also { gambar = it }, bounds.left.toFloat(), bounds.top.toFloat(), null)
    }

    private fun lukis(): Bitmap {
        val b = Bitmap.createBitmap(bounds.width(), bounds.height(), Bitmap.Config.ARGB_8888)
        val c = Canvas(b)
        val kotak = RectF(0f, 0f, b.width.toFloat(), b.height.toFloat())
        val halus = Paint(Paint.ANTI_ALIAS_FLAG)
        c.drawRoundRect(kotak, sudut, sudut, halus.apply { color = warna })
        c.save()
        c.clipPath(Path().apply { addRoundRect(kotak, sudut, sudut, Path.Direction.CW) })
        c.drawRoundRect(kotak, sudut, sudut, Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = 10 * dp; color = Color.WHITE; alpha = 40; maskFilter = BlurMaskFilter(7 * dp, BlurMaskFilter.Blur.NORMAL) })
        c.restore()
        val tepi = RectF(kotak).apply { inset(.6f * dp, .6f * dp) }
        c.drawRoundRect(tepi, sudut - .6f * dp, sudut - .6f * dp, Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeWidth = 1.2f * dp
            shader = LinearGradient(0f, 0f, 0f, kotak.bottom, intArrayOf(0x96FFFFFF.toInt(), 0x2EFFFFFF, 0x2EFFFFFF, 0x55FFFFFF), floatArrayOf(0f, .3f, .7f, 1f), Shader.TileMode.CLAMP)
        })
        return b
    }

    /** Sudutnya dipakai Android untuk memotong bagian yang diburamkan. */
    override fun getOutline(o: Outline) { o.setRoundRect(bounds, sudut); o.alpha = 0f }
    override fun setAlpha(alpha: Int) {}
    override fun setColorFilter(f: ColorFilter?) {}
    @Deprecated("Diminta Drawable") override fun getOpacity() = PixelFormat.TRANSLUCENT
}
