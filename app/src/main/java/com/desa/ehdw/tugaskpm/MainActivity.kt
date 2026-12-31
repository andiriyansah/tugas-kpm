package com.desa.ehdw.tugaskpm

import android.Manifest
import android.app.DownloadManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import android.webkit.JavascriptInterface
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.view.View
import android.view.ViewGroup
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.app.ActivityCompat
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.view.WindowCompat
import java.io.File

class MainActivity : ComponentActivity() {

    private lateinit var webView: WebView
    private val PERMISSION_REQUEST_CODE = 101
    private val NOTIFICATION_CHANNEL_ID = "kpm_general_channel"
    private val NOTIFICATION_CHANNEL_NAME = "Notifikasi Tugas KPM"
    private var doubleBackToExitPressedOnce = false

    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == RESULT_OK) {
            val data = result.data
            val uris = data?.dataString?.let { arrayOf(Uri.parse(it)) }
                ?: data?.clipData?.let { clipData ->
                    Array(clipData.itemCount) { i -> clipData.getItemAt(i).uri }
                }
            filePathCallback?.onReceiveValue(uris)
        } else {
            filePathCallback?.onReceiveValue(null)
        }
        filePathCallback = null
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // 1. Buat Notification Channel untuk Android 8.0+
        createNotificationChannel()

        // 2. Minta Izin Sistem saat Aplikasi Dibuka
        checkAndRequestPermissions()

        val isDarkMode = (resources.configuration.uiMode and android.content.res.Configuration.UI_MODE_NIGHT_MASK) ==
                android.content.res.Configuration.UI_MODE_NIGHT_YES

        WindowCompat.getInsetsController(window, window.decorView).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = !isDarkMode
        }

        val bgColor = if (isDarkMode) {
            android.graphics.Color.parseColor("#101512")
        } else {
            android.graphics.Color.parseColor("#f5f7f5")
        }
        val navColor = if (isDarkMode) {
            android.graphics.Color.parseColor("#161c18")
        } else {
            android.graphics.Color.parseColor("#ffffff")
        }
        val statusColor = if (isDarkMode) {
            android.graphics.Color.parseColor("#12351f")
        } else {
            android.graphics.Color.parseColor("#176b3a")
        }

        window.statusBarColor = statusColor
        window.navigationBarColor = navColor

        // 3. Konfigurasi WebView Lengkap dengan Akses Sistem
        webView = WebView(this).apply {
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            overScrollMode = View.OVER_SCROLL_NEVER
            isVerticalScrollBarEnabled = false
            isHorizontalScrollBarEnabled = false
            scrollBarStyle = View.SCROLLBARS_INSIDE_OVERLAY
            setBackgroundColor(bgColor)

            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                allowFileAccess = true
                allowContentAccess = true
                useWideViewPort = true
                loadWithOverviewMode = false
                setSupportZoom(false)
                builtInZoomControls = false
                displayZoomControls = false
                textZoom = 100
                cacheMode = WebSettings.LOAD_NO_CACHE
                databaseEnabled = true

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    isAlgorithmicDarkeningAllowed = false
                } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    @Suppress("DEPRECATION")
                    forceDark = WebSettings.FORCE_DARK_AUTO
                }

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.JELLY_BEAN_MR1) {
                    mediaPlaybackRequiresUserGesture = false
                }
            }

            clearCache(true)

            addJavascriptInterface(AndroidBridge(), "AndroidBridge")

            webViewClient = WebViewClient()
            webChromeClient = object : WebChromeClient() {
                override fun onShowFileChooser(
                    webView: WebView?,
                    callback: ValueCallback<Array<Uri>>?,
                    params: FileChooserParams?
                ): Boolean {
                    filePathCallback?.onReceiveValue(null)
                    filePathCallback = callback

                    val intent = try {
                        params?.createIntent()
                    } catch (e: Exception) {
                        null
                    } ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "*/*"
                    }

                    try {
                        fileChooserLauncher.launch(intent)
                    } catch (e: Exception) {
                        filePathCallback = null
                        return false
                    }
                    return true
                }
            }

            setDownloadListener { url, userAgent, contentDisposition, mimeType, contentLength ->
                try {
                    val request = DownloadManager.Request(Uri.parse(url)).apply {
                        setMimeType(mimeType)
                        addRequestHeader("User-Agent", userAgent)
                        setDescription("Mengunduh file...")
                        setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                        setDestinationInExternalPublicDir(
                            Environment.DIRECTORY_DOWNLOADS,
                            URLUtil.guessFileName(url, contentDisposition, mimeType)
                        )
                    }
                    val dm = getSystemService(DOWNLOAD_SERVICE) as DownloadManager
                    dm.enqueue(request)
                    Toast.makeText(this@MainActivity, "Mengunduh file...", Toast.LENGTH_SHORT).show()
                } catch (e: Exception) {
                    e.printStackTrace()
                    Toast.makeText(this@MainActivity, "Gagal mengunduh: ${e.message}", Toast.LENGTH_LONG).show()
                }
            }

            loadUrl("file:///android_asset/index.html")
        }

        // 4. Penanganan Tombol / Gesture Back Hierarkis sesuai alur aplikasi Android
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (::webView.isInitialized) {
                    webView.evaluateJavascript("(function(){ if (typeof window.handleAppBack === 'function') { return window.handleAppBack(); } return false; })()") { result ->
                        val handled = result == "true"
                        if (!handled) {
                            if (doubleBackToExitPressedOnce) {
                                finish()
                            } else {
                                doubleBackToExitPressedOnce = true
                                Toast.makeText(this@MainActivity, "Tekan sekali lagi untuk keluar", Toast.LENGTH_SHORT).show()
                                Handler(Looper.getMainLooper()).postDelayed({
                                    doubleBackToExitPressedOnce = false
                                }, 2000)
                            }
                        }
                    }
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })

        setContentView(webView)
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                NOTIFICATION_CHANNEL_ID,
                NOTIFICATION_CHANNEL_NAME,
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Pemberitahuan aktivitas aplikasi Tugas KPM"
            }
            val notificationManager = getSystemService(NotificationManager::class.java)
            notificationManager?.createNotificationChannel(channel)
        }
    }

    fun postNotification(title: String, message: String, openUri: Uri? = null, mimeType: String? = null) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                    return
                }
            }

            val notificationManager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

            val builder = NotificationCompat.Builder(this, NOTIFICATION_CHANNEL_ID)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(title)
                .setContentText(message)
                .setStyle(NotificationCompat.BigTextStyle().bigText(message))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)

            if (openUri != null && !mimeType.isNullOrEmpty()) {
                val viewIntent = Intent(Intent.ACTION_VIEW).apply {
                    setDataAndType(openUri, mimeType)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                val pendingIntent = PendingIntent.getActivity(
                    this,
                    (System.currentTimeMillis() % 100000).toInt(),
                    Intent.createChooser(viewIntent, "Buka file"),
                    PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0)
                )
                builder.setContentIntent(pendingIntent)
            }

            val notificationId = (System.currentTimeMillis() % 100000).toInt()
            notificationManager.notify(notificationId, builder.build())
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    inner class AndroidBridge {
        @JavascriptInterface
        fun saveFile(base64Data: String, filename: String, mimeType: String) {
            try {
                val bytes = android.util.Base64.decode(base64Data, android.util.Base64.DEFAULT)
                val resolver = contentResolver
                var savedUri: Uri? = null

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    val contentValues = ContentValues().apply {
                        put(MediaStore.MediaColumns.DISPLAY_NAME, filename)
                        put(MediaStore.MediaColumns.MIME_TYPE, mimeType)
                        put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
                    }
                    savedUri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, contentValues)
                    savedUri?.let { destUri ->
                        resolver.openOutputStream(destUri)?.use { outputStream ->
                            outputStream.write(bytes)
                        }
                    }
                } else {
                    val downloadsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
                    if (!downloadsDir.exists()) downloadsDir.mkdirs()
                    val file = File(downloadsDir, filename)
                    file.writeBytes(bytes)
                    savedUri = FileProvider.getUriForFile(this@MainActivity, "${packageName}.fileprovider", file)
                }

                runOnUiThread {
                    Toast.makeText(this@MainActivity, "File berhasil disimpan: $filename", Toast.LENGTH_LONG).show()
                }

                postNotification(
                    title = "Ekspor Berhasil",
                    message = "File $filename tersimpan di folder Download.",
                    openUri = savedUri,
                    mimeType = mimeType
                )
            } catch (e: Exception) {
                e.printStackTrace()
                runOnUiThread {
                    Toast.makeText(this@MainActivity, "Gagal menyimpan file: ${e.message}", Toast.LENGTH_LONG).show()
                }
            }
        }

        @JavascriptInterface
        fun openFile(base64Data: String, filename: String, mimeType: String) {
            try {
                val bytes = android.util.Base64.decode(base64Data, android.util.Base64.DEFAULT)
                val docsDir = File(cacheDir, "documents").apply { if (!exists()) mkdirs() }
                val cacheFile = File(docsDir, filename)
                cacheFile.writeBytes(bytes)

                val uri = FileProvider.getUriForFile(
                    this@MainActivity,
                    "${packageName}.fileprovider",
                    cacheFile
                )

                val intent = Intent(Intent.ACTION_VIEW).apply {
                    setDataAndType(uri, mimeType.ifEmpty { "*/*" })
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }

                val chooser = Intent.createChooser(intent, "Buka $filename")
                chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                startActivity(chooser)
            } catch (e: Exception) {
                e.printStackTrace()
                runOnUiThread {
                    Toast.makeText(this@MainActivity, "Gagal membuka file: ${e.message}", Toast.LENGTH_LONG).show()
                }
            }
        }

        @JavascriptInterface
        fun shareFile(base64Data: String, filename: String, mimeType: String) {
            try {
                val bytes = android.util.Base64.decode(base64Data, android.util.Base64.DEFAULT)
                val docsDir = File(cacheDir, "documents").apply { if (!exists()) mkdirs() }
                val cacheFile = File(docsDir, filename)
                cacheFile.writeBytes(bytes)

                val uri = FileProvider.getUriForFile(
                    this@MainActivity,
                    "${packageName}.fileprovider",
                    cacheFile
                )

                val intent = Intent(Intent.ACTION_SEND).apply {
                    type = mimeType.ifEmpty { "*/*" }
                    putExtra(Intent.EXTRA_STREAM, uri)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }

                val chooser = Intent.createChooser(intent, "Bagikan $filename")
                chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                startActivity(chooser)
            } catch (e: Exception) {
                e.printStackTrace()
                runOnUiThread {
                    Toast.makeText(this@MainActivity, "Gagal membagikan file: ${e.message}", Toast.LENGTH_LONG).show()
                }
            }
        }

        @JavascriptInterface
        fun showNotification(title: String, message: String) {
            postNotification(title, message, null, null)
        }

        @JavascriptInterface
        fun appVersion(): String {
            return try {
                packageManager.getPackageInfo(packageName, 0).versionName ?: ""
            } catch (e: Exception) {
                ""
            }
        }

        @JavascriptInterface
        fun setReminder(enabled: Boolean): Boolean {
            ReminderScheduler.setEnabled(this@MainActivity, enabled)
            if (enabled && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
            ) {
                runOnUiThread { checkAndRequestPermissions() }
            }
            return ReminderScheduler.isEnabled(this@MainActivity)
        }

        @JavascriptInterface
        fun updateReminderState(monthKey: String, incomplete: Boolean) {
            ReminderScheduler.updateState(this@MainActivity, monthKey, incomplete)
        }

        @JavascriptInterface
        fun exitApp() {
            runOnUiThread {
                try {
                    finishAndRemoveTask()
                } catch (e: Exception) {
                    finishAffinity()
                }
            }
        }

        @JavascriptInterface
        fun httpRequest(requestId: String, method: String, urlString: String, jsonBody: String, headersJson: String) {
            Thread {
                var statusCode = 0
                var responseText = ""
                var errorMessage = ""
                try {
                    var currentUrl = urlString.trim()
                    if (!currentUrl.startsWith("https://")) {
                        throw IllegalArgumentException("URL cloud harus menggunakan https://")
                    }
                    var currentMethod = method.uppercase()
                    var currentBody = jsonBody
                    var redirects = 0
                    val maxRedirects = 5

                    // Hanya header yang dibutuhkan provider cloud yang diizinkan.
                    // Nilai header tidak boleh berisi baris baru (cegah header injection).
                    val extraHeaders = HashMap<String, String>()
                    if (headersJson.isNotBlank()) {
                        val allowedHeaders = setOf("apikey", "authorization", "content-type", "accept", "prefer", "x-client-info")
                        val parsedHeaders = org.json.JSONObject(headersJson)
                        for (key in parsedHeaders.keys()) {
                            val lowerKey = key.lowercase()
                            if (lowerKey !in allowedHeaders) continue
                            val value = parsedHeaders.optString(key, "")
                            if (value.contains('\r') || value.contains('\n')) {
                                throw IllegalArgumentException("Header cloud tidak valid.")
                            }
                            if (value.isNotBlank()) extraHeaders[lowerKey] = value
                        }
                    }

                    while (true) {
                        val url = java.net.URL(currentUrl)
                        val conn = (url.openConnection() as java.net.HttpURLConnection).apply {
                            requestMethod = currentMethod
                            connectTimeout = 20000
                            readTimeout = 60000
                            instanceFollowRedirects = false
                            setRequestProperty("Accept", extraHeaders["accept"] ?: "application/json")
                            extraHeaders.forEach { (headerName, headerValue) ->
                                if (headerName != "accept" && headerName != "content-type") {
                                    setRequestProperty(headerName, headerValue)
                                }
                            }
                            if (currentMethod == "POST" && currentBody.isNotEmpty()) {
                                doOutput = true
                                setRequestProperty("Content-Type", extraHeaders["content-type"] ?: "text/plain; charset=utf-8")
                                outputStream.use { os ->
                                    os.write(currentBody.toByteArray(Charsets.UTF_8))
                                    os.flush()
                                }
                            }
                        }

                        statusCode = conn.responseCode
                        if (statusCode == java.net.HttpURLConnection.HTTP_MOVED_PERM ||
                            statusCode == java.net.HttpURLConnection.HTTP_MOVED_TEMP ||
                            statusCode == java.net.HttpURLConnection.HTTP_SEE_OTHER ||
                            statusCode == 307 || statusCode == 308
                        ) {
                            val location = conn.getHeaderField("Location")
                            conn.disconnect()
                            if (location.isNullOrBlank() || redirects >= maxRedirects) {
                                throw java.io.IOException("Terlalu banyak pengalihan URL dari server cloud.")
                            }
                            currentUrl = location
                            if (statusCode != 307 && statusCode != 308) {
                                currentMethod = "GET"
                                currentBody = ""
                            }
                            redirects++
                            continue
                        }

                        val stream = if (statusCode in 200..299) conn.inputStream else conn.errorStream
                        responseText = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: ""
                        conn.disconnect()
                        break
                    }
                } catch (e: Exception) {
                    errorMessage = e.message ?: "Gagal menghubungi server cloud."
                }

                val payload = org.json.JSONObject().apply {
                    put("status", statusCode)
                    put("body", responseText)
                    put("error", errorMessage)
                }.toString()

                val safeId = org.json.JSONObject.quote(requestId)
                runOnUiThread {
                    if (::webView.isInitialized) {
                        webView.evaluateJavascript(
                            "window.__onAndroidHttpResponse && window.__onAndroidHttpResponse($safeId, $payload);",
                            null
                        )
                    }
                }
            }.start()
        }
    }

    private fun checkAndRequestPermissions() {
        val permissions = mutableListOf<String>()

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
                permissions.add(Manifest.permission.POST_NOTIFICATIONS)
            }
        }

        if (Build.VERSION.SDK_INT <= Build.VERSION_CODES.P) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.WRITE_EXTERNAL_STORAGE)
                != PackageManager.PERMISSION_GRANTED) {
                permissions.add(Manifest.permission.WRITE_EXTERNAL_STORAGE)
            }
        }

        if (permissions.isNotEmpty()) {
            ActivityCompat.requestPermissions(this, permissions.toTypedArray(), PERMISSION_REQUEST_CODE)
        }
    }
}
