package vn.trackerrt.wear

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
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

data class Contributor(val id: String, val name: String, val points: Int, val rank: Int?) {
    companion object {
        fun parse(o: JSONObject) = Contributor(o.optString("id"), o.optString("name"), o.optInt("points"), o.optInt("rank").takeIf { it > 0 })
    }
}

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
        /** Null for anything that is not a usable report (missing id or position). */
        fun parse(o: JSONObject): Alert? {
            val id = o.optString("id")
            val lat = o.optDouble("lat")
            val lng = o.optDouble("lng")
            if (id.isEmpty() || lat.isNaN() || lng.isNaN()) return null
            return Alert(
                id = id,
                type = o.optString("type"),
                title = o.optString("title").ifBlank { o.optString("type") },
                lat = lat,
                lng = lng,
                severity = o.optString("severity", "medium"),
                status = o.optString("status", "active"),
                upvotes = o.optInt("upvotes"),
                downvotes = o.optInt("downvotes"),
            )
        }
    }
}


data class Place(val name: String, val address: String, val lat: Double, val lng: Double)

data class Step(val instruction: String, val maneuver: String, val distance: Double, val lat: Double, val lng: Double)

/** A stretch of road coloured by traffic: 0 green, 1 yellow, 2 red. */
data class TrafficLine(val level: Int, val points: List<LatLng>, val predicted: Boolean = false)

data class LatLng(val lat: Double, val lng: Double)

data class PlannedRoute(
    val id: String,
    val distance: Double,
    val duration: Double,
    val kind: String,
    val geometry: List<LatLng>,
    val steps: List<Step>,
    val traffic: List<TrafficLine>,
)

private fun JSONArray?.points(): List<LatLng> {
    if (this == null) return emptyList()
    val out = ArrayList<LatLng>(length())
    for (i in 0 until length()) {
        val p = optJSONArray(i) ?: continue
        val lat = p.optDouble(0)
        val lng = p.optDouble(1)
        if (!lat.isNaN() && !lng.isNaN()) out.add(LatLng(lat, lng))
    }
    return out
}

/** [maintenance] is true when the server answered 503 because a moderator switched maintenance mode on. */
class ApiException(message: String, val maintenance: Boolean = false) : Exception(message)

/** Minimal REST client for the watch. Anonymous device id; a Google account is linked through a code opened on the phone. */
class TrackerApi(context: Context) {
    /** Server address baked into the build; falls back to the public server if the build value is unusable. */
    val baseUrl: String =
        BuildConfig.API_URL.trim().trimEnd('/').takeIf { it.toHttpUrlOrNull()?.host?.contains('.') == true } ?: DEFAULT_URL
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
            val json = runCatching { if (body.isBlank()) JSONObject() else JSONObject(body) }.getOrDefault(JSONObject())
            if (!res.isSuccessful) {
                val maintenance = res.code == 503 && json.optJSONObject("maintenance")?.optBoolean("on") == true
                throw ApiException(json.optString("error").ifBlank { "HTTP ${res.code}" }, maintenance)
            }
            return json
        }
    }

    /** The contribution leaderboard and this watch's own account (null until linked). */
    suspend fun ranks(limit: Int = 10): Pair<Contributor?, List<Contributor>> = withContext(Dispatchers.IO) {
        val board = execute(request("/api/leaderboard?limit=$limit").get().build()).optJSONArray("top") ?: JSONArray()
        val me = runCatching { execute(request("/api/account/device").get().build()).optJSONObject("account") }.getOrNull()
        me?.let(Contributor::parse) to (0 until board.length()).mapNotNull { board.optJSONObject(it)?.let(Contributor::parse) }
    }

    /** The page that links this watch to a Google account (valid 10 minutes), to open on the phone. */
    suspend fun linkUrl(): String = withContext(Dispatchers.IO) {
        val code = execute(request("/api/account/link-code").post("{}".toRequestBody("application/json".toMediaType())).build()).optString("code")
        "$baseUrl/xep-hang/toi?code=" + java.net.URLEncoder.encode(code, "UTF-8")
    }

    suspend fun nearby(lat: Double, lng: Double, radiusDeg: Double = 0.03): List<Alert> = withContext(Dispatchers.IO) {
        val bbox = "${lng - radiusDeg},${lat - radiusDeg},${lng + radiusDeg},${lat + radiusDeg}"
        val arr: JSONArray = execute(request("/api/reports?bbox=$bbox&status=active").get().build()).optJSONArray("reports") ?: JSONArray()
        (0 until arr.length()).mapNotNull { i -> arr.optJSONObject(i)?.let(Alert::parse) }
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

    suspend fun geocode(q: String, near: LatLng?): List<Place> = withContext(Dispatchers.IO) {
        val enc = java.net.URLEncoder.encode(q, "UTF-8")
        val nearQ = near?.let { "&lat=${it.lat}&lng=${it.lng}" } ?: ""
        val arr = execute(request("/api/geocode?q=$enc$nearQ").get().build()).optJSONArray("results") ?: JSONArray()
        (0 until arr.length()).mapNotNull { i ->
            val o = arr.optJSONObject(i) ?: return@mapNotNull null
            val lat = o.optDouble("lat")
            val lng = o.optDouble("lng")
            if (lat.isNaN() || lng.isNaN()) null else Place(o.optString("name"), o.optString("address"), lat, lng)
        }
    }

    /** Route options from [from] to [to] (fastest first), with turn-by-turn steps and traffic colours. */
    suspend fun route(from: LatLng, to: LatLng, profile: String): List<PlannedRoute> = withContext(Dispatchers.IO) {
        val body = JSONObject()
            .put("from", JSONObject().put("lat", from.lat).put("lng", from.lng))
            .put("to", JSONObject().put("lat", to.lat).put("lng", to.lng))
            .put("profile", profile)
            .put("alternatives", 3)
        val res = execute(request("/api/route").post(body.toString().toRequestBody("application/json".toMediaType())).build())
        val arr = res.optJSONArray("routes") ?: JSONArray()
        val rec = res.optInt("recommendedIndex", 0)
        val list = (0 until arr.length()).mapNotNull { i ->
            val o = arr.optJSONObject(i) ?: return@mapNotNull null
            val geometry = o.optJSONArray("geometry").points()
            if (geometry.size < 2) return@mapNotNull null
            val stepsJ = o.optJSONArray("steps") ?: JSONArray()
            val steps = (0 until stepsJ.length()).mapNotNull { k ->
                val st = stepsJ.optJSONObject(k) ?: return@mapNotNull null
                Step(st.optString("instruction"), st.optString("maneuver"), st.optDouble("distance", 0.0), st.optDouble("lat"), st.optDouble("lng"))
            }.filter { !it.lat.isNaN() && !it.lng.isNaN() }
            val trafficJ = o.optJSONArray("traffic") ?: JSONArray()
            val traffic = (0 until trafficJ.length()).mapNotNull { k ->
                val t = trafficJ.optJSONObject(k) ?: return@mapNotNull null
                TrafficLine(t.optInt("l"), t.optJSONArray("p").points()).takeIf { it.points.size >= 2 }
            }
            PlannedRoute(o.optString("id"), o.optDouble("distance", 0.0), o.optDouble("duration", 0.0), o.optString("kind", "alternative"), geometry, steps, traffic)
        }
        // recommended option first
        if (rec in list.indices) listOf(list[rec]) + list.filterIndexed { i, _ -> i != rec } else list
    }

    /** Live and usual-for-this-hour traffic colours of the roads in the box [c] ± [dLat] / [dLng]. */
    suspend fun traffic(c: LatLng, dLat: Double, dLng: Double): List<TrafficLine> = withContext(Dispatchers.IO) {
        val box = String.format(java.util.Locale.US, "%.5f,%.5f,%.5f,%.5f", c.lng - dLng, c.lat - dLat, c.lng + dLng, c.lat + dLat)
        val res = execute(request("/api/traffic?bbox=$box").get().build())
        listOf("predicted", "segments").flatMap { key ->
            val arr = res.optJSONArray(key) ?: JSONArray()
            (0 until arr.length()).mapNotNull { i ->
                val o = arr.optJSONObject(i) ?: return@mapNotNull null
                TrafficLine(o.optInt("l"), o.optJSONArray("p").points(), predicted = key == "predicted").takeIf { it.points.size >= 2 }
            }
        }
    }

    companion object {
        const val DEFAULT_URL = "https://incident404.com"
    }
}
