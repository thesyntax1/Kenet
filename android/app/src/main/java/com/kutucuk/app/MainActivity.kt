package com.kutucuk.app

import android.os.Bundle
import com.getcapacitor.BridgeActivity

/**
 * Kutucuk'un Android kabuğu. Web katmanı Capacitor köprüsü üzerinden çalışır;
 * burada yalnızca cihaza özel yetenekler (widget, odak sayacı) kaydedilir.
 */
class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(KutucukWidgetPlugin::class.java)
        registerPlugin(KutucukFocusPlugin::class.java)
        registerPlugin(HealthPlugin::class.java)
        registerPlugin(BookPrintPlugin::class.java)
        super.onCreate(savedInstanceState)
    }
}
