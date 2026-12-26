package app.todu

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.os.Bundle

/** Membuka alamat web dari notifikasi di browser, lalu menutup notifikasinya. Tidak punya tampilan sendiri. */
class BukaTautan : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        intent.data?.schemeSpecificPart?.let { Tampilan.tutup(this, it) }
        val alamat = intent.getStringExtra(ALAMAT)?.let(Uri::parse)
        if (alamat?.scheme == "https" || alamat?.scheme == "http") {
            try {
                startActivity(Intent(Intent.ACTION_VIEW, alamat).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            } catch (e: ActivityNotFoundException) {
                // Tidak ada browser di HP ini, jadi yang dibuka Todu.
                startActivity(Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            }
        }
        finish()
    }

    companion object {
        const val ALAMAT = "alamat"
    }
}
