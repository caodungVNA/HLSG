package vn.trackerrt.wear

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/** Progress along the active route, recomputed on every GPS fix. */
data class NavProgress(
    /** next manoeuvre to announce (null once only the arrival is left) */
    val next: Step?,
    val toNext: Double,
    val remaining: Double,
    val remainingSec: Double,
    val offRoute: Boolean,
    val arrived: Boolean,
)

/** Turn-by-turn maths, independent of the UI so it can be reasoned about (and tested) on its own. */
class Navigator(val route: PlannedRoute) {
    private val total = lineLength(route.geometry).coerceAtLeast(1.0)

    /** where each manoeuvre sits along the route (m from the start) */
    private val stepAlong: List<Pair<Step, Double>> = route.steps.map { it to alongLine(route.geometry, LatLng(it.lat, it.lng)).travelled }
    private var offCount = 0

    fun update(p: LatLng): NavProgress {
        val a = alongLine(route.geometry, p)
        val travelled = a.travelled
        offCount = if (a.off > 45) offCount + 1 else 0
        val next = stepAlong.firstOrNull { (s, at) -> at > travelled + 8 && s.maneuver != "depart" }
        val remaining = (total - travelled).coerceAtLeast(0.0)
        return NavProgress(
            next = next?.first?.takeIf { it.maneuver != "arrive" } ?: next?.first,
            toNext = ((next?.second ?: total) - travelled).coerceAtLeast(0.0),
            remaining = remaining,
            remainingSec = route.duration * remaining / total,
            offRoute = offCount >= 3,
            arrived = remaining < 25 || (metres(p, route.geometry.last()) < 25),
        )
    }

    fun resetOffRoute() {
        offCount = 0
    }
}

/** The last few destinations, so they can be picked again with one tap. */
class RecentPlaces(context: Context) {
    private val prefs = context.getSharedPreferences("trackerrt", Context.MODE_PRIVATE)

    fun list(): List<Place> =
        runCatching {
            val arr = JSONArray(prefs.getString("recent", "[]"))
            (0 until arr.length()).mapNotNull { i ->
                val o = arr.optJSONObject(i) ?: return@mapNotNull null
                Place(o.optString("name"), o.optString("address"), o.optDouble("lat"), o.optDouble("lng")).takeIf { !it.lat.isNaN() && !it.lng.isNaN() }
            }
        }.getOrDefault(emptyList())

    fun add(p: Place) {
        val all = (listOf(p) + list().filter { it.name != p.name || metres(LatLng(it.lat, it.lng), LatLng(p.lat, p.lng)) > 50 }).take(5)
        val arr = JSONArray()
        all.forEach { arr.put(JSONObject().put("name", it.name).put("address", it.address).put("lat", it.lat).put("lng", it.lng)) }
        prefs.edit().putString("recent", arr.toString()).apply()
    }
}

fun maneuverGlyph(m: String?): String = when (m) {
    "left" -> "←"
    "right" -> "→"
    "slight_left" -> "↖"
    "slight_right" -> "↗"
    "sharp_left" -> "↙"
    "sharp_right" -> "↘"
    "uturn" -> "↶"
    "arrive" -> "◎"
    else -> "↑"
}

fun formatDistance(m: Double): String =
    when {
        m < 950 -> "${((m / 10).toInt() * 10).coerceAtLeast(0)} m"
        m < 9_950 -> String.format(java.util.Locale.US, "%.1f km", m / 1000)
        else -> "${(m / 1000).toInt()} km"
    }

fun formatDuration(sec: Double, vi: Boolean): String {
    val min = (sec / 60).toInt().coerceAtLeast(1)
    return if (min < 60) "$min ${if (vi) "phút" else "min"}" else "${min / 60} ${if (vi) "giờ" else "h"} ${min % 60}"
}
