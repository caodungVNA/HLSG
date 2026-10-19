package vn.trackerrt.wear

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.util.Log
import android.util.LruCache
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.Stable
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.rotary.onRotaryScrollEvent
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.sync.withPermit
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import java.util.concurrent.TimeUnit
import kotlin.math.PI
import kotlin.math.atan
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.floor
import kotlin.math.ln
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.math.tan

/** Web Mercator in "world pixels" at a given integer zoom (256 px tiles). */
object Mercator {
    fun x(lng: Double, z: Int) = (lng + 180.0) / 360.0 * 256.0 * (1 shl z)

    fun y(lat: Double, z: Int): Double {
        val r = Math.toRadians(lat.coerceIn(-85.0, 85.0))
        return (1.0 - ln(tan(r) + 1.0 / cos(r)) / PI) / 2.0 * 256.0 * (1 shl z)
    }

    fun lng(x: Double, z: Int) = x / (256.0 * (1 shl z)) * 360.0 - 180.0

    fun lat(y: Double, z: Int): Double {
        val n = PI - 2.0 * PI * y / (256.0 * (1 shl z))
        return Math.toDegrees(atan(0.5 * (exp(n) - exp(-n))))
    }
}

/** Shared tile cache (a few MB) so moving between screens does not reload the map. */
private object Tiles {
    // OpenStreetMap: already drawn with the 2025 city map (new wards, no districts); shown inverted = dark (OLED).
    private const val BASE = "https://tile.openstreetmap.org/%d/%d/%d.png"
    const val MAX_NATIVE = 19

    private val cache = object : LruCache<String, Bitmap>(12 * 1024 * 1024) {
        override fun sizeOf(key: String, value: Bitmap) = value.byteCount
    }
    private val failed = HashSet<String>()
    private val loading = HashSet<String>()
    private val gate = Semaphore(4)
    private val http = OkHttpClient.Builder().connectTimeout(8, TimeUnit.SECONDS).readTimeout(12, TimeUnit.SECONDS).build()

    fun key(layer: Int, z: Int, x: Int, y: Int) = "$layer/$z/$x/$y"

    fun get(key: String): Bitmap? = cache.get(key)

    /** Loads a tile in the background; [onLoaded] runs on the main thread when it arrives. */
    fun request(scope: CoroutineScope, layer: Int, z: Int, x: Int, y: Int, onLoaded: () -> Unit) {
        val k = key(layer, z, x, y)
        synchronized(this) {
            if (cache.get(k) != null || k in loading || k in failed) return
            loading.add(k)
        }
        scope.launch {
            val bmp = gate.withPermit {
                withContext(Dispatchers.IO) {
                    try {
                        val url = String.format(java.util.Locale.US, BASE, z, x, y)
                        http.newCall(Request.Builder().url(url).header("User-Agent", "TrackerRT-WearOS").build()).execute().use { res ->
                            if (!res.isSuccessful) null else res.body?.bytes()?.let { BitmapFactory.decodeByteArray(it, 0, it.size) }
                        }
                    } catch (e: Exception) {
                        Log.w("TrackerRT", "tile $k: ${e.message}")
                        null
                    }
                }
            }
            synchronized(this@Tiles) {
                loading.remove(k)
                if (bmp != null) cache.put(k, bmp) else if (failed.size < 500) failed.add(k)
            }
            if (bmp != null) onLoaded()
        }
    }

    /** Lets failed tiles retry (e.g. after the network comes back). */
    fun retryFailed() = synchronized(this) { failed.clear() }
}

@Stable
class MapCamera(lat: Double, lng: Double, zoom: Int) {
    var lat by mutableStateOf(lat)
    var lng by mutableStateOf(lng)
    var zoom by mutableIntStateOf(zoom)

    /** Follow the user (navigation); a drag turns it off. */
    var follow by mutableStateOf(true)

    fun zoomBy(d: Int) {
        zoom = (zoom + d).coerceIn(MIN_ZOOM, MAX_ZOOM)
    }

    fun moveTo(p: LatLng) {
        lat = p.lat
        lng = p.lng
    }

    companion object {
        const val MIN_ZOOM = 10
        const val MAX_ZOOM = 18
    }
}

/** Light OpenStreetMap tiles turned into a dark map: inverted, slightly dimmed and desaturated. */
private val DARK = androidx.compose.ui.graphics.ColorFilter.colorMatrix(
    androidx.compose.ui.graphics.ColorMatrix(
        floatArrayOf(
            -0.62f, -0.18f, -0.05f, 0f, 225f,
            -0.15f, -0.65f, -0.05f, 0f, 225f,
            -0.15f, -0.18f, -0.52f, 0f, 225f,
            0f, 0f, 0f, 1f, 0f,
        ),
    ),
)

class MapLine(val points: List<LatLng>, val color: Color, val width: Float, val casing: Color? = null)

class MapDot(val at: LatLng, val color: Color, val radius: Float, val ring: Color? = null)

/**
 * A small slippy map for the watch: Esri dark tiles + labels, lines (traffic, route) and dots (alerts, you).
 * Drag to pan, rotary crown / bezel to zoom, double tap to zoom in.
 */
@Composable
fun WatchMap(
    camera: MapCamera,
    lines: List<MapLine>,
    dots: List<MapDot>,
    modifier: Modifier = Modifier,
    /** dark map (inverted OpenStreetMap) for the black theme, the normal light map otherwise */
    dark: Boolean = true,
) {
    val scope = rememberCoroutineScope()
    var tick by remember { mutableIntStateOf(0) }
    val focus = remember { FocusRequester() }
    val density = LocalDensity.current.density
    // Tiles are 256 px images: show them a bit larger on dense watch screens so street names stay readable.
    val tileScale = (density / 1.6f).coerceIn(1f, 1.6f)
    var rotaryAcc by remember { mutableStateOf(0f) }

    LaunchedEffect(Unit) {
        runCatching { focus.requestFocus() }
        Tiles.retryFailed()
    }

    Canvas(
        modifier
            .onRotaryScrollEvent {
                rotaryAcc += it.verticalScrollPixels
                if (kotlin.math.abs(rotaryAcc) > 60f) {
                    camera.zoomBy(if (rotaryAcc > 0) 1 else -1)
                    rotaryAcc = 0f
                }
                true
            }
            .focusRequester(focus)
            .focusable()
            .pointerInput(camera) {
                detectTapGestures(onDoubleTap = { camera.zoomBy(1) })
            }
            .pointerInput(camera) {
                detectDragGestures { change, drag ->
                    change.consume()
                    camera.follow = false
                    val z = camera.zoom
                    val s = tileScale.toDouble()
                    val cx = Mercator.x(camera.lng, z) - drag.x / s
                    val cy = Mercator.y(camera.lat, z) - drag.y / s
                    camera.lng = Mercator.lng(cx, z)
                    camera.lat = Mercator.lat(cy, z).coerceIn(-85.0, 85.0)
                }
            },
    ) {
        @Suppress("UNUSED_EXPRESSION") tick // redraw when tiles arrive
        val z = camera.zoom
        val tz = minOf(z, Tiles.MAX_NATIVE)
        // Above the last native level, the z16 tiles are drawn larger (no grey squares when zoomed in close).
        val over = 2.0.pow(z - tz)
        val s = tileScale * over
        val cx = Mercator.x(camera.lng, tz)
        val cy = Mercator.y(camera.lat, tz)
        val w = this.size.width
        val h = this.size.height
        val left = cx - w / 2 / s
        val top = cy - h / 2 / s
        val n = 1 shl tz
        val x0 = floor(left / 256).toInt()
        val y0 = floor(top / 256).toInt()
        val x1 = floor((left + w / s) / 256).toInt()
        val y1 = floor((top + h / s) / 256).toInt()
        val tilePx = (256 * s).toFloat()
        for (layer in 0..0) {
            for (ty in y0..y1) {
                if (ty < 0 || ty >= n) continue
                for (tx in x0..x1) {
                    val wx = ((tx % n) + n) % n
                    val key = Tiles.key(layer, tz, wx, ty)
                    val bmp = Tiles.get(key)
                    val dx = ((tx * 256 - left) * s).toFloat()
                    val dy = ((ty * 256 - top) * s).toFloat()
                    if (bmp != null) {
                        drawImage(
                            bmp.asImageBitmap(),
                            dstOffset = IntOffset(dx.roundToInt(), dy.roundToInt()),
                            dstSize = IntSize(tilePx.roundToInt() + 1, tilePx.roundToInt() + 1),
                            colorFilter = if (dark) DARK else null,
                        )
                    } else {
                        Tiles.request(scope, layer, tz, wx, ty) { tick++ }
                    }
                }
            }
            for (l in lines) drawLine(l, tz, left, top, s)
        }
        for (d in dots) {
            val p = project(d.at, tz, left, top, s)
            d.ring?.let { drawCircle(it, d.radius + 3f * density, p) }
            drawCircle(d.color, d.radius, p)
        }
    }
}

private fun project(p: LatLng, z: Int, left: Double, top: Double, s: Double) =
    Offset(((Mercator.x(p.lng, z) - left) * s).toFloat(), ((Mercator.y(p.lat, z) - top) * s).toFloat())

private fun DrawScope.drawLine(l: MapLine, z: Int, left: Double, top: Double, s: Double) {
    if (l.points.size < 2) return
    val path = Path()
    l.points.forEachIndexed { i, p ->
        val o = project(p, z, left, top, s)
        if (i == 0) path.moveTo(o.x, o.y) else path.lineTo(o.x, o.y)
    }
    l.casing?.let { drawPath(path, it, style = Stroke(width = l.width + 4f, cap = StrokeCap.Round, join = StrokeJoin.Round)) }
    drawPath(path, l.color, style = Stroke(width = l.width, cap = StrokeCap.Round, join = StrokeJoin.Round))
}

/** Metres between two points (fast equirectangular approximation, fine below a few km). */
fun metres(a: LatLng, b: LatLng): Double {
    val k = 111_320.0
    val dx = (b.lng - a.lng) * k * cos(Math.toRadians((a.lat + b.lat) / 2))
    val dy = (b.lat - a.lat) * k
    return kotlin.math.sqrt(dx * dx + dy * dy)
}

/** Position along a polyline: distance travelled from its start (m) and distance off the line (m). */
data class Along(val travelled: Double, val off: Double)

fun alongLine(line: List<LatLng>, p: LatLng): Along {
    var best = Double.MAX_VALUE
    var bestAlong = 0.0
    var acc = 0.0
    val k = 111_320.0
    val cosLat = cos(Math.toRadians(p.lat))
    for (i in 0 until line.size - 1) {
        val a = line[i]
        val b = line[i + 1]
        val ax = (a.lng - p.lng) * k * cosLat
        val ay = (a.lat - p.lat) * k
        val bx = (b.lng - p.lng) * k * cosLat
        val by = (b.lat - p.lat) * k
        val dx = bx - ax
        val dy = by - ay
        val len2 = dx * dx + dy * dy
        val t = if (len2 == 0.0) 0.0 else (-(ax * dx + ay * dy) / len2).coerceIn(0.0, 1.0)
        val qx = ax + t * dx
        val qy = ay + t * dy
        val d = kotlin.math.sqrt(qx * qx + qy * qy)
        val segLen = kotlin.math.sqrt(len2)
        if (d < best) {
            best = d
            bestAlong = acc + t * segLen
        }
        acc += segLen
    }
    return Along(bestAlong, best)
}

fun lineLength(line: List<LatLng>): Double {
    var acc = 0.0
    for (i in 0 until line.size - 1) acc += metres(line[i], line[i + 1])
    return acc
}

