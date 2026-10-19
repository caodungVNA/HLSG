package vn.trackerrt.wear

import android.util.Log
import io.socket.client.IO
import io.socket.client.Socket
import io.socket.engineio.client.transports.WebSocket
import org.json.JSONObject
import java.net.URI

/** Socket.IO connection: receives report upserts/removals for the watch's region in real time. */
class Realtime(
    url: String,
    deviceId: String,
    private val onUpsert: (Alert) -> Unit,
    private val onRemove: (String) -> Unit,
    private val onMaintenance: (Boolean, String?) -> Unit,
) {
    private var viewport: String? = null

    /** Null when the server address cannot be used: the watch then works from periodic refreshes only. */
    private val socket: Socket? =
        try {
            IO.socket(
                URI.create(url),
                IO.Options.builder()
                    .setTransports(arrayOf(WebSocket.NAME))
                    .setAuth(mapOf("deviceId" to deviceId, "platform" to "wearos"))
                    .setReconnection(true)
                    .setReconnectionDelay(1000)
                    .setReconnectionDelayMax(10_000)
                    .build(),
            )
        } catch (e: Exception) {
            Log.w("TrackerRT", "realtime disabled: ${e.message}")
            null
        }

    init {
        socket?.apply {
            on(Socket.EVENT_CONNECT) { viewport?.let { emit("viewport", it) } }
            // Events arrive on the socket thread: never let a malformed payload crash the app.
            on("report:upsert") { args -> safely { (args.firstOrNull() as? JSONObject)?.let(Alert::parse)?.let(onUpsert) } }
            on("report:remove") { args -> safely { (args.firstOrNull() as? JSONObject)?.optString("id")?.takeIf { it.isNotEmpty() }?.let(onRemove) } }
            on("maintenance") { args ->
                safely {
                    val o = args.firstOrNull() as? JSONObject ?: return@safely
                    onMaintenance(o.optBoolean("on"), o.optString("message").takeIf { it.isNotBlank() && it != "null" })
                }
            }
        }
    }

    private inline fun safely(block: () -> Unit) {
        try {
            block()
        } catch (e: Exception) {
            Log.w("TrackerRT", "realtime event ignored: ${e.message}")
        }
    }

    fun connect() {
        safely { socket?.connect() }
    }

    fun setViewport(lat: Double, lng: Double, radiusDeg: Double = 0.03) {
        val b = "${lng - radiusDeg},${lat - radiusDeg},${lng + radiusDeg},${lat + radiusDeg}"
        viewport = b
        safely { socket?.emit("viewport", b) }
    }

    /** Anonymous speed sample: helps the live traffic picture (throttled by the caller). */
    fun sendLocation(lat: Double, lng: Double, speedMs: Float) {
        safely { socket?.emit("loc", JSONObject().put("lat", lat).put("lng", lng).put("speed", speedMs.toDouble())) }
    }

    fun close() {
        safely {
            socket?.off()
            socket?.disconnect()
        }
    }
}
