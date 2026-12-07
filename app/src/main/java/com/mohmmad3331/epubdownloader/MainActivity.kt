package com.mohmmad3331.epubdownloader

import android.app.Activity
import android.content.ContentValues
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.provider.MediaStore
import android.util.Base64
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.webkit.WebViewAssetLoader
import okhttp3.Call
import okhttp3.Callback
import okhttp3.Cookie
import okhttp3.CookieJar
import okhttp3.HttpUrl
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import org.json.JSONObject
import java.io.IOException
import java.io.OutputStream
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit

/**
 * Hosts WebToEpub's popup UI (assets/www/popup.html) in a WebView.
 * All HTTP requests from the page go through OkHttp (no CORS limits, shared cookies),
 * and finished EPUB files are written to the public Downloads folder.
 */
class MainActivity : Activity() {

    private lateinit var web: WebView
    private var pageLoaded = false
    private var pendingUrl: String? = null
    private var fileCallback: ValueCallback<Array<Uri>>? = null

    private val calls = ConcurrentHashMap<Int, Call>()
    private var saveUri: Uri? = null
    private var saveStream: OutputStream? = null

    private val cookieJar = object : CookieJar {
        override fun saveFromResponse(url: HttpUrl, cookies: List<Cookie>) {
            val cm = CookieManager.getInstance()
            cookies.forEach { cm.setCookie(url.toString(), it.toString()) }
        }

        override fun loadForRequest(url: HttpUrl): List<Cookie> {
            val raw = CookieManager.getInstance().getCookie(url.toString()) ?: return emptyList()
            return raw.split(";").mapNotNull { Cookie.parse(url, it.trim()) }
        }
    }

    private val client: OkHttpClient by lazy {
        OkHttpClient.Builder()
            .cookieJar(cookieJar)
            .connectTimeout(30, TimeUnit.SECONDS)
            .readTimeout(90, TimeUnit.SECONDS)
            .build()
    }
    private val clientNoRedirect: OkHttpClient by lazy {
        client.newBuilder().followRedirects(false).followSslRedirects(false).build()
    }

    private lateinit var userAgent: String

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // long downloads (thousands of chapters) must not stall when the screen turns off
        window.addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        web = WebView(this)
        setContentView(web)

        val s = web.settings
        s.javaScriptEnabled = true
        s.domStorageEnabled = true
        s.allowFileAccess = false
        s.allowContentAccess = false
        s.mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
        userAgent = s.userAgentString.replace("; wv", "").replace("Version/4.0 ", "")

        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                loader.shouldInterceptRequest(request.url)

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (request.url.host == WebViewAssetLoader.DEFAULT_DOMAIN) return false
                try { startActivity(Intent(Intent.ACTION_VIEW, request.url)) } catch (_: Exception) {}
                return true
            }

            override fun onPageFinished(view: WebView, url: String) {
                pageLoaded = true
                pendingUrl?.let { loadSharedUrl(it); pendingUrl = null }
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                webView: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams
            ): Boolean {
                fileCallback?.onReceiveValue(null)
                fileCallback = callback
                return try {
                    startActivityForResult(params.createIntent(), REQ_FILE); true
                } catch (e: Exception) {
                    fileCallback = null; false
                }
            }
        }
        web.addJavascriptInterface(Bridge(), "AndroidBridge")

        pendingUrl = extractUrl(intent)
        if (savedInstanceState != null) web.restoreState(savedInstanceState)
        else web.loadUrl("https://${WebViewAssetLoader.DEFAULT_DOMAIN}/assets/www/popup.html")
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        val url = extractUrl(intent) ?: return
        if (pageLoaded) loadSharedUrl(url) else pendingUrl = url
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (web.canGoBack()) web.goBack() else super.onBackPressed()
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode == REQ_FILE) {
            fileCallback?.onReceiveValue(
                if (resultCode == RESULT_OK && data != null) android.webkit.WebChromeClient.FileChooserParams.parseResult(resultCode, data) else null
            )
            fileCallback = null
        } else super.onActivityResult(requestCode, resultCode, data)
    }

    override fun onDestroy() {
        calls.values.forEach { it.cancel() }
        try { saveStream?.close() } catch (_: Exception) {}
        super.onDestroy()
    }

    private fun extractUrl(i: Intent?): String? {
        if (i?.action != Intent.ACTION_SEND) return null
        val text = i.getStringExtra(Intent.EXTRA_TEXT) ?: return null
        return Regex("https?://\\S+").find(text)?.value
    }

    private fun loadSharedUrl(url: String) {
        web.evaluateJavascript("window.__w2eLoadUrl(${JSONObject.quote(url)})", null)
    }

    private fun toast(msg: String) = runOnUiThread { Toast.makeText(this, msg, Toast.LENGTH_LONG).show() }

    /** Methods callable from the page as window.AndroidBridge.* (run on a background thread). */
    inner class Bridge {

        @JavascriptInterface
        fun fetch(id: Int, url: String, method: String, headersJson: String, bodyB64: String, redirect: String) {
            try {
                val builder = Request.Builder().url(url)
                var contentType: String? = null
                var hasUa = false
                val h = JSONObject(headersJson)
                for (k in h.keys()) {
                    val lk = k.lowercase()
                    if (lk == "content-length" || lk == "host" || lk == "accept-encoding") continue
                    if (lk == "user-agent") hasUa = true
                    if (lk == "content-type") contentType = h.getString(k)
                    builder.header(k, h.getString(k))
                }
                if (!hasUa) builder.header("User-Agent", userAgent)
                val body = if (method == "GET" || method == "HEAD") null
                else Base64.decode(bodyB64, Base64.DEFAULT).toRequestBody(contentType?.toMediaTypeOrNull())
                builder.method(method, body)

                val call = (if (redirect == "manual") clientNoRedirect else client).newCall(builder.build())
                calls[id] = call
                call.enqueue(object : Callback {
                    override fun onFailure(call: Call, e: IOException) {
                        calls.remove(id)
                        if (!call.isCanceled()) reply(id, JSONObject().put("error", e.message ?: "Network error"))
                    }

                    override fun onResponse(call: Call, response: Response) {
                        calls.remove(id)
                        response.use { r ->
                            val headers = JSONObject()
                            for (name in r.headers.names()) {
                                if (name.equals("set-cookie", true)) continue
                                headers.put(name, r.headers.values(name).joinToString(", "))
                            }
                            val bytes = r.body?.bytes() ?: ByteArray(0)
                            reply(
                                id, JSONObject()
                                    .put("status", r.code)
                                    .put("statusText", r.message)
                                    .put("url", r.request.url.toString())
                                    .put("headers", headers)
                                    .put("body", Base64.encodeToString(bytes, Base64.NO_WRAP))
                            )
                        }
                    }
                })
            } catch (e: Exception) {
                reply(id, JSONObject().put("error", e.message ?: e.toString()))
            }
        }

        private fun reply(id: Int, json: JSONObject) {
            val js = "window.__nativeFetchDone($id, ${JSONObject.quote(json.toString())})"
            runOnUiThread { web.evaluateJavascript(js, null) }
        }

        @JavascriptInterface
        fun cancelFetch(id: Int) { calls.remove(id)?.cancel() }

        @JavascriptInterface
        fun openExternal(url: String) {
            if (!url.startsWith("http")) return
            runOnUiThread { try { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) } catch (_: Exception) {} }
        }

        @JavascriptInterface
        fun getCookies(url: String): String = CookieManager.getInstance().getCookie(url) ?: ""

        @JavascriptInterface
        fun setCookie(url: String, cookie: String) { CookieManager.getInstance().setCookie(url, cookie) }

        /** Starts writing a file into the public Downloads folder. Returns "" or an error message. */
        @JavascriptInterface
        fun saveBegin(name: String): String {
            return try {
                try { saveStream?.close() } catch (_: Exception) {}
                val clean = name.replace(Regex("[\\\\/:*?\"<>|\\u0000-\\u001F]"), "_").trim().ifEmpty { "book.epub" }
                val mime = if (clean.endsWith(".epub", true)) "application/epub+zip" else "application/octet-stream"
                val values = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, clean)
                    put(MediaStore.Downloads.MIME_TYPE, mime)
                    put(MediaStore.Downloads.IS_PENDING, 1)
                }
                val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                    ?: return "Could not create file in Downloads"
                saveUri = uri
                saveStream = contentResolver.openOutputStream(uri)
                lastSavedName = clean
                ""
            } catch (e: Exception) { e.message ?: e.toString() }
        }

        @JavascriptInterface
        fun saveChunk(b64: String) { saveStream?.write(Base64.decode(b64, Base64.DEFAULT)) }

        @JavascriptInterface
        fun saveEnd(): String {
            return try {
                saveStream?.close(); saveStream = null
                saveUri?.let {
                    val v = ContentValues().apply { put(MediaStore.Downloads.IS_PENDING, 0) }
                    contentResolver.update(it, v, null, null)
                }
                toast("Saved to Downloads: $lastSavedName")
                "OK"
            } catch (e: Exception) { "ERROR:" + (e.message ?: e.toString()) }
        }
    }

    private var lastSavedName = ""

    companion object {
        private const val REQ_FILE = 1
    }
}
