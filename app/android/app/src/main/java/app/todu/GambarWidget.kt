package app.todu

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.BitmapShader
import android.graphics.BlurMaskFilter
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Shader
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import android.text.TextUtils
import kotlin.math.max

/** Yang terlihat di widget saat ini, sudah dipilih dari lini waktunya. dicentang: baru ditekan dan masih bisa dibatalkan. */
data class BarisWidget(val id: String, val nama: String, val sisa: String, val jenis: String, val dicentang: Boolean)
data class KeadaanWidget(val masuk: Boolean, val malam: Boolean, val hari: String, val tugas: List<BarisWidget>)

/**
 * Isi widget digambar sendiri, karena widget Android tidak bisa memakai huruf Inter maupun gambar yang bertumpuk rapi.
 * Ukurannya dalam dp, dan letak bagian yang bisa ditekan di res/layout/widget.xml harus sama dengan di sini.
 */
class GambarWidget(private val ctx: Context, private val lebar: Float, private val tinggi: Float) {
    private val skala = ctx.resources.displayMetrics.density
    private val halus = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)

    fun gambar(k: KeadaanWidget): Bitmap {
        val hasil = Bitmap.createBitmap((lebar * skala).toInt().coerceAtLeast(1), (tinggi * skala).toInt().coerceAtLeast(1), Bitmap.Config.ARGB_8888)
        val c = Canvas(hasil)
        c.scale(skala, skala)
        latar(c, k.malam)
        val permukaan = if (k.malam) 0xFFEFF3FA.toInt() else Color.WHITE
        if (!k.masuk || k.tugas.isEmpty()) kosong(c, k, permukaan) else tugas(c, k.tugas, permukaan)
        return hasil
    }

    /** Memenuhi widget tanpa berubah bentuk. Yang terpotong bagian bawahnya, supaya gunungnya tetap utuh. */
    private fun latar(c: Canvas, malam: Boolean) {
        val g = aset(if (malam) R.drawable.widget_latar_malam else R.drawable.widget_latar_pagi)
        val s = max(lebar / g.width, tinggi / g.height)
        // Lewat shader supaya sudut bulatnya halus. Memotong kanvas membuat tepinya bergerigi.
        val p = Paint(halus).apply { shader = BitmapShader(g, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP).apply { setLocalMatrix(Matrix().apply { setScale(s, s); postTranslate((lebar - g.width * s) / 2, 0f) }) } }
        c.drawRoundRect(RectF(0f, 0f, lebar, tinggi), SUDUT, SUDUT, p)
    }

    private fun tugas(c: Canvas, daftar: List<BarisWidget>, permukaan: Int) {
        val utama = daftar[0]
        val ruang = lebar - KIRI - KANAN_JUDUL
        val label = huruf(R.font.inter_semibold, 13f, Color.WHITE)
        val judul = huruf(R.font.inter_besar, if (lebar < 340) 32f else 38f, Color.WHITE, -.035f)
        if (utama.dicentang) judul.alpha = 165
        c.drawText("Kerjakan dulu", 20f, 31f, label)
        // Nama yang tidak muat sebaris memakai huruf lebih kecil dua baris, dan sisa waktunya pindah ke samping label.
        if (judul.measureText(utama.nama) <= ruang && tinggi >= 164) {
            c.drawText(utama.nama, KIRI, 68f, judul)
            tanda(c, utama, KIRI, 80f)
        } else {
            tanda(c, utama, 20f + label.measureText("Kerjakan dulu") + 9f, 14f)
            val kecil = huruf(R.font.inter_medium, 24f, Color.WHITE, -.02f)
            kecil.alpha = judul.alpha
            paragraf(c, utama.nama, kecil, KIRI + 1, 46f, ruang.toInt(), if (tinggi >= 158) 2 else 1, 28f)
        }
        val t = aset(if (utama.dicentang) R.drawable.widget_tandai_selesai else R.drawable.widget_tandai)
        val besar = minOf(72f, tinggi - BAWAH - PIL - 20)
        c.drawBitmap(t, null, RectF(lebar - 14 - besar, 16f, lebar - 14, 16 + besar), halus)

        val y = tinggi - BAWAH - PIL
        val pil = lebarPil()
        daftar.drop(1).take(2).forEachIndexed { n, b -> pil(c, b, 14 + n * (pil + SELA), y, pil, permukaan) }
        if (daftar.size > 1) bulatTambah(c, y) else tombolTambah(c, y, permukaan, "Tambah tugas")
    }

    private fun lebarPil() = (lebar - 28 - PIL - 2 * SELA) / 2

    private fun pil(c: Canvas, b: BarisWidget, x: Float, y: Float, lebar: Float, permukaan: Int) {
        c.drawRoundRect(RectF(x, y, x + lebar, y + PIL), PIL / 2, PIL / 2, isi(permukaan))
        c.drawBitmap(aset(if (b.dicentang) R.drawable.widget_beres else R.drawable.widget_kosong), null, RectF(x + 7, y + 11.4f, x + 33, y + 32.6f), halus)
        val ruang = lebar - 38 - 12
        val nama = huruf(R.font.inter_semibold, 13f, TINTA)
        val sisa = huruf(R.font.inter_regular, 14f, 0xFF43524C.toInt())
        if (b.dicentang) nama.alpha = 130
        c.drawText(potong(b.nama, nama, ruang), x + 38, y + 17.4f, nama)
        c.drawText(potong(if (b.dicentang) "Selesai" else b.sisa, sisa, ruang), x + 38, y + 35f, sisa)
    }

    private fun bulatTambah(c: Canvas, y: Float) {
        val x = lebar - 14 - PIL / 2
        c.drawCircle(x, y + PIL / 2, PIL / 2, isi(TINTA))
        plus(c, x, y + PIL / 2, 7.4f, Color.WHITE)
    }

    private fun tombolTambah(c: Canvas, y: Float, permukaan: Int, teks: String) {
        val h = huruf(R.font.inter_semibold, 15f, TINTA)
        val adaPlus = teks != MASUK
        val awal = if (adaPlus) 40f else 18f
        c.drawRoundRect(RectF(14f, y, 14 + awal + h.measureText(teks) + 18, y + PIL), PIL / 2, PIL / 2, isi(permukaan))
        if (adaPlus) plus(c, 14 + 23f, y + PIL / 2, 7f, TINTA)
        c.drawText(teks, 14 + awal, y + PIL / 2 + 5.3f, h)
    }

    private fun plus(c: Canvas, x: Float, y: Float, r: Float, warna: Int) {
        val p = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = warna; strokeWidth = 2f; strokeCap = Paint.Cap.ROUND }
        c.drawLine(x - r, y, x + r, y, p)
        c.drawLine(x, y - r, x, y + r, p)
    }

    private fun kosong(c: Canvas, k: KeadaanWidget, permukaan: Int) {
        // Batunya di kanan, dan tulisannya berhenti sebelum batu itu.
        val sisi = minOf(132f, tinggi * .75f)
        val x = lebar - sisi + 6
        val y = tinggi - sisi - 14
        c.drawOval(RectF(x + sisi * .16f, y + sisi * .77f, x + sisi * .84f, y + sisi * .87f), Paint(Paint.ANTI_ALIAS_FLAG).apply { color = TINTA; alpha = 70; maskFilter = BlurMaskFilter(5f, BlurMaskFilter.Blur.NORMAL) })
        c.drawBitmap(aset(R.drawable.widget_batu), null, RectF(x, y, x + sisi, y + sisi), halus)
        val teks = if (k.masuk) "Tidak ada deadline 7\u00a0hari\u00a0ke\u00a0depan" else "Masuk dulu untuk melihat tugasmu"
        val ruang = (lebar - KIRI - sisi + 12).toInt()
        if (tinggi >= 158) {
            c.drawText(if (k.masuk) k.hari else "Todu", 20f, 31f, huruf(R.font.inter_semibold, 13f, Color.WHITE))
            paragraf(c, teks, huruf(R.font.inter_medium, 24f, Color.WHITE, -.02f), KIRI + 1, 40f, ruang, 2, 28f)
        } else paragraf(c, teks, huruf(R.font.inter_medium, 20f, Color.WHITE, -.02f), KIRI + 1, 14f, ruang, 2, 24f)
        tombolTambah(c, tinggi - BAWAH - PIL, permukaan, if (k.masuk) "Tambah tugas" else MASUK)
    }

    private fun tanda(c: Canvas, b: BarisWidget, x: Float, y: Float) {
        val (warna, ikon) = when {
            b.dicentang -> 0xFFBFE6B8.toInt() to R.drawable.widget_ikon_selesai
            b.jenis == "telat" -> 0xFFFF9F85.toInt() to R.drawable.widget_ikon_telat
            b.jenis == "hari-ini" -> 0xFFFFC65C.toInt() to R.drawable.widget_ikon_hari
            else -> Color.WHITE to R.drawable.widget_ikon_nanti
        }
        val teks = if (b.dicentang) "Selesai" else b.sisa
        val h = huruf(R.font.inter_semibold, 13f, TINTA)
        c.drawRoundRect(RectF(x, y, x + 27 + h.measureText(teks) + 10, y + 26), 13f, 13f, isi(warna))
        c.drawBitmap(aset(ikon), null, RectF(x + 8, y + 6, x + 22, y + 20), halus)
        c.drawText(teks, x + 27, y + 17.6f, h)
    }

    private fun paragraf(c: Canvas, teks: String, h: TextPaint, x: Float, y: Float, ruang: Int, baris: Int, tinggiBaris: Float) {
        val tinggiHuruf = h.fontMetrics.let { it.descent - it.ascent }
        val l = StaticLayout.Builder.obtain(teks, 0, teks.length, h, ruang).setMaxLines(baris).setEllipsize(TextUtils.TruncateAt.END)
            .setLineSpacing(tinggiBaris - tinggiHuruf, 1f).setIncludePad(false).setAlignment(Layout.Alignment.ALIGN_NORMAL).setBreakStrategy(Layout.BREAK_STRATEGY_SIMPLE).build()
        c.save()
        c.translate(x, y)
        l.draw(c)
        c.restore()
    }

    private fun potong(teks: String, h: TextPaint, ruang: Float) = TextUtils.ellipsize(teks, h, ruang, TextUtils.TruncateAt.END).toString()
    private fun isi(warna: Int) = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = warna }
    private fun huruf(jenis: Int, ukuran: Float, warna: Int, jarak: Float = 0f) = TextPaint(Paint.ANTI_ALIAS_FLAG or Paint.SUBPIXEL_TEXT_FLAG).apply {
        typeface = ctx.resources.getFont(jenis)
        textSize = ukuran
        color = warna
        letterSpacing = jarak
    }

    private fun aset(id: Int): Bitmap = tersimpan.getOrPut(id) { BitmapFactory.decodeResource(ctx.resources, id) }

    private companion object {
        val tersimpan = HashMap<Int, Bitmap>()
        const val SUDUT = 28f
        const val KIRI = 18f
        /** Jarak judul dari tepi kanan, supaya tidak menyentuh tombol centang. */
        const val KANAN_JUDUL = 96f
        const val PIL = 44f
        const val SELA = 6f
        const val BAWAH = 12f
        const val MASUK = "Buka Todu"
        const val TINTA = 0xFF17231F.toInt()
    }
}
