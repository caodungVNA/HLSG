package vn.trackerrt.wear

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale
import java.util.UUID
import java.util.concurrent.TimeUnit

data class Alert(
    val id: String,
    val type: String,
    val title: String,
    val lat: Double,
    val lng: Double,
    val severity: String,
    val status: String,
    val upvotes: Int,
    val downvotes: Int,
) {
    companion object {
        fun from(o: JSONObject) = Alert(
            id = o.getString("id"),
            type = o.optString("type"),
            title = o.optString("title"),
            lat = o.optDouble("lat"),
            lng = o.optDouble("lng"),
            severity = o.optString("severity", "medium"),
            status = o.optString("status", "active"),
            upvotes = o.optInt("upvotes"),
            downvotes = o.optInt("downvotes"),
        )
    }
}

class ApiException(message: String) : Exception(message)

/** Minimal REST client for the watch. Anonymous device id, no login (same as the phone app). */
class TrackerApi(context: Context) {
    val baseUrl: String = BuildConfig.API_URL.trimEnd('/')
    private val prefs = context.getSharedPreferences("trackerrt", Context.MODE_PRIVATE)
    val deviceId: String = prefs.getString("deviceId", null) ?: UUID.randomUUID().toString().replace("-", "").also {
        prefs.edit().putString("deviceId", it).apply()
    }
    private val lang = if (Locale.getDefault().language == "vi") "vi" else "en"
    private val http = OkHttpClient.Builder()
        .connectTimeout(10, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .retryOnConnectionFailure(true)
        .build()

    private fun request(path: String) = Request.Builder()
        .url(baseUrl + path)
        .header("X-Device-Id", deviceId)
        .header("X-Platform", "wearos")
        .header("X-Lang", lang)
        .header("X-TRT-CSRF", "1")

    private fun execute(req: Request): JSONObject {
        http.newCall(req).execute().use { res ->
            val body = res.body?.string().orEmpty()
            val json = if (body.isBlank()) JSONObject() else JSONObject(body)
            if (!res.isSuccessful) throw ApiException(json.optString("error", "HTTP ${res.code}"))
            return json
        }
    }

    suspend fun nearby(lat: Double, lng: Double, radiusDeg: Double = 0.03): List<Alert> = withContext(Dispatchers.IO) {
        val bbox = "${lng - radiusDeg},${lat - radiusDeg},${lng + radiusDeg},${lat + radiusDeg}"
        val arr: JSONArray = execute(request("/api/reports?bbox=$bbox&status=active").get().build()).getJSONArray("reports")
        (0 until arr.length()).map { Alert.from(arr.getJSONObject(it)) }
    }

    suspend fun report(type: String, lat: Double, lng: Double): Boolean = withContext(Dispatchers.IO) {
        val data = JSONObject()
            .put("type", type)
            .put("lat", lat)
            .put("lng", lng)
            .put("reporterLat", lat)
            .put("reporterLng", lng)
            .put("description", "Wear OS quick report")
        val body = MultipartBody.Builder().setType(MultipartBody.FORM).addFormDataPart("data", data.toString()).build()
        execute(request("/api/reports").post(body).build()).optBoolean("merged")
    }

    suspend fun vote(id: String, value: Int, lat: Double?, lng: Double?) = withContext<Unit>(Dispatchers.IO) {
        val json = JSONObject().put("value", value)
        if (lat != null && lng != null) json.put("lat", lat).put("lng", lng)
        execute(request("/api/reports/$id/vote").post(json.toString().toRequestBody("application/json".toMediaType())).build())
    }
}
