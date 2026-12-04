package com.kutucuk.app

import android.content.Context
import android.print.PrintAttributes
import android.print.PrintManager
import android.webkit.WebView
import android.webkit.WebViewClient
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/**
 * 0.17.0 · Kutu Kitabı baskısı.
 *
 * HTML'i cihazın yazdırma servisine verir: A5 kitap ya da A6 kartpostal,
 * 300 DPI, kenar boşluksuz. Dosya bir sunucuya gitmez; Android yazdırma
 * penceresinden PDF olarak kaydedilebilir veya doğrudan yazıcıya gönderilir.
 */
@CapacitorPlugin(name = "BookPrint")
class BookPrintPlugin : Plugin() {
    private var printWebView: WebView? = null

    @PluginMethod
    fun printHtml(call: PluginCall) {
        val html = call.getString("html")
        if (html.isNullOrBlank()) {
            call.reject("Basılacak kitap boş.")
            return
        }
        val pageSize = call.getString("pageSize") ?: "A5"
        val activity = bridge.activity
        activity.runOnUiThread {
            try {
                val webView = WebView(activity)
                printWebView = webView
                webView.settings.javaScriptEnabled = false
                webView.settings.loadsImagesAutomatically = true
                webView.webViewClient = object : WebViewClient() {
                    override fun onPageFinished(view: WebView?, url: String?) {
                        // data: URL görsellerinin çizilmesini bekle, sonra yazdırma servisini aç.
                        view?.postDelayed({
                            try {
                                val printManager = activity.getSystemService(Context.PRINT_SERVICE) as PrintManager
                                val mediaSize = if (pageSize == "A6") {
                                    PrintAttributes.MediaSize.ISO_A6
                                } else {
                                    PrintAttributes.MediaSize.ISO_A5
                                }
                                val attributes = PrintAttributes.Builder()
                                    .setMediaSize(mediaSize)
                                    .setResolution(PrintAttributes.Resolution("kutucuk300", "300 dpi", 300, 300))
                                    .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                                    .setColorMode(PrintAttributes.COLOR_MODE_COLOR)
                                    .build()
                                val adapter = view.createPrintDocumentAdapter("Kutucuk Kitabi")
                                printManager.print("Kutucuk Kitabi", adapter, attributes)
                                call.resolve(JSObject().put("ok", true))
                            } catch (error: Exception) {
                                call.reject("Yazdırma açılamadı: ${error.message}")
                            }
                        }, 1000)
                    }
                }
                webView.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null)
            } catch (error: Exception) {
                call.reject("Yazdırma hazırlanamadı: ${error.message}")
            }
        }
    }
}
