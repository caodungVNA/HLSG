package vn.trackerrt.wear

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
    private val onConnection: (Boolean) -> Unit,
) {
    private var viewport: String? = null
    private val socket: Socket = IO.socket(
        URI.create(url),
        IO.Options.builder()
            .setTransports(arrayOf(WebSocket.NAME))
            .setAuth(mapOf("deviceId" to deviceId, "platform" to "wearos"))
            .setReconnection(true)
            .setReconnectionDelay(1000)
            .setReconnectionDelayMax(10_000)
            .build(),
    )

    init {
        socket.on(Socket.EVENT_CONNECT) {
            onConnection(true)
            viewport?.let { socket.emit("viewport", it) }
        }
        socket.on(Socket.EVENT_DISCONNECT) { onConnection(false) }
        socket.on("report:upsert") { args -> (args.firstOrNull() as? JSONObject)?.let { onUpsert(Alert.from(it)) } }
        socket.on("report:remove") { args -> (args.firstOrNull() as? JSONObject)?.optString("id")?.let(onRemove) }
    }

    fun connect() = socket.connect()

    fun setViewport(lat: Double, lng: Double, radiusDeg: Double = 0.03) {
        val b = "${lng - radiusDeg},${lat - radiusDeg},${lng + radiusDeg},${lat + radiusDeg}"
        viewport = b
        socket.emit("viewport", b)
    }

    /** Anonymous speed sample: helps the live traffic picture (throttled by the caller). */
    fun sendLocation(lat: Double, lng: Double, speedMs: Float) {
        socket.emit("loc", JSONObject().put("lat", lat).put("lng", lng).put("speed", speedMs.toDouble()))
    }

    fun close() {
        socket.off()
        socket.disconnect()
    }
}
