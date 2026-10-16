package vn.trackerrt.wear

import android.Manifest
import android.annotation.SuppressLint
import android.app.Application
import android.content.pm.PackageManager
import android.location.Location
import android.os.Bundle
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.background
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.wear.compose.foundation.lazy.ScalingLazyColumn
import androidx.wear.compose.foundation.lazy.items
import androidx.wear.compose.foundation.lazy.rememberScalingLazyListState
import androidx.wear.compose.material.Button
import androidx.wear.compose.material.ButtonDefaults
import androidx.wear.compose.material.Chip
import androidx.wear.compose.material.ChipDefaults
import androidx.wear.compose.material.ListHeader
import androidx.wear.compose.material.MaterialTheme
import androidx.wear.compose.material.PositionIndicator
import androidx.wear.compose.material.Scaffold
import androidx.wear.compose.material.Text
import androidx.wear.compose.material.TimeText
import androidx.wear.compose.material.Colors as WearColors
import com.google.android.gms.location.LocationCallback
import com.google.android.gms.location.LocationRequest
import com.google.android.gms.location.LocationResult
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private val Ink = Color(0xFF0B1220)
private val Amber = Color(0xFFFFB020)
private val Mint = Color(0xFF2EE6A6)

private val TYPE_COLORS = mapOf(
    "construction" to Color(0xFFF59E0B),
    "metro_works" to Color(0xFFF97316),
    "closure" to Color(0xFFEF4444),
    "accident" to Color(0xFFE11D48),
    "jam" to Color(0xFFA855F7),
    "flood" to Color(0xFF0EA5E9),
    "hazard" to Color(0xFFEAB308),
    "police" to Color(0xFF3B82F6),
    "map_edit" to Color(0xFF14B8A6),
)

/** Photo-less types that are sensible to report with one tap from a watch. */
private val QUICK_TYPES = listOf("jam", "accident", "hazard", "police", "flood")

class WearViewModel(app: Application) : AndroidViewModel(app) {
    val api = TrackerApi(app)
    val alerts = mutableStateListOf<Alert>()
    var location by mutableStateOf<Location?>(null)
    var connected by mutableStateOf(false)
    var message by mutableStateOf<String?>(null)
    private var lastSent = 0L
    private val vibrator = ContextCompat.getSystemService(app, Vibrator::class.java)

    private val realtime = Realtime(
        url = api.baseUrl,
        deviceId = api.deviceId,
        onUpsert = { a ->
            viewModelScope.launch {
                val isNew = alerts.none { it.id == a.id }
                alerts.removeAll { it.id == a.id }
                if (a.status == "active") {
                    alerts.add(a)
                    sortByDistance()
                    // Haptic heads-up for a new alert within 500 m.
                    if (isNew && (distanceTo(a) ?: Float.MAX_VALUE) < 500f) {
                        vibrator?.vibrate(VibrationEffect.createWaveform(longArrayOf(0, 120, 80, 120), -1))
                    }
                }
            }
        },
        onRemove = { id -> viewModelScope.launch { alerts.removeAll { it.id == id } } },
        onConnection = { ok -> viewModelScope.launch { connected = ok } },
    ).also { it.connect() }

    init {
        // Safety-net refresh in case realtime events are missed while the watch sleeps.
        viewModelScope.launch {
            while (true) {
                refresh()
                delay(60_000)
            }
        }
    }

    fun onLocation(l: Location) {
        val first = location == null
        location = l
        realtime.setViewport(l.latitude, l.longitude)
        val now = System.currentTimeMillis()
        if (now - lastSent > 5_000) {
            lastSent = now
            realtime.sendLocation(l.latitude, l.longitude, if (l.hasSpeed()) l.speed else 0f)
        }
        sortByDistance()
        if (first) viewModelScope.launch { refresh() }
    }

    suspend fun refresh() {
        val l = location ?: return
        runCatching { api.nearby(l.latitude, l.longitude) }
            .onSuccess {
                alerts.clear()
                alerts.addAll(it)
                sortByDistance()
            }
    }

    fun distanceTo(a: Alert): Float? {
        val l = location ?: return null
        val out = FloatArray(1)
        Location.distanceBetween(l.latitude, l.longitude, a.lat, a.lng, out)
        return out[0]
    }

    private fun sortByDistance() {
        val sorted = alerts.sortedBy { distanceTo(it) ?: Float.MAX_VALUE }
        alerts.clear()
        alerts.addAll(sorted)
    }

    fun report(type: String, sent: String) {
        val l = location ?: return
        viewModelScope.launch {
            message = runCatching { api.report(type, l.latitude, l.longitude) }.fold({ sent }, { it.message })
        }
    }

    fun vote(a: Alert, value: Int, thanks: String) {
        viewModelScope.launch {
            message = runCatching { api.vote(a.id, value, location?.latitude, location?.longitude) }.fold({ thanks }, { it.message })
        }
    }

    override fun onCleared() {
        realtime.close()
    }
}

class MainActivity : ComponentActivity() {
    private val locationClient by lazy { LocationServices.getFusedLocationProviderClient(this) }
    private var callback: LocationCallback? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { WearApp(onPermissionGranted = ::startLocation) }
    }

    private lateinit var vmRef: WearViewModel

    @SuppressLint("MissingPermission")
    fun startLocation(vm: WearViewModel) {
        vmRef = vm
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED
        ) return
        if (callback != null) return
        val cb = object : LocationCallback() {
            override fun onLocationResult(result: LocationResult) {
                result.lastLocation?.let { vmRef.onLocation(it) }
            }
        }
        callback = cb
        // Balanced power: watch batteries are small; 10 s cadence is enough for nearby alerts.
        val req = LocationRequest.Builder(Priority.PRIORITY_BALANCED_POWER_ACCURACY, 10_000).setMinUpdateDistanceMeters(15f).build()
        locationClient.requestLocationUpdates(req, cb, Looper.getMainLooper())
        locationClient.lastLocation.addOnSuccessListener { it?.let(vm::onLocation) }
    }

    override fun onDestroy() {
        callback?.let { locationClient.removeLocationUpdates(it) }
        super.onDestroy()
    }
}

@Composable
fun WearApp(onPermissionGranted: (WearViewModel) -> Unit) {
    val vm: WearViewModel = viewModel()
    var screen by remember { mutableStateOf("list") }
    var selected by remember { mutableStateOf<Alert?>(null) }
    var granted by remember { mutableStateOf(false) }
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { res ->
        granted = res.values.any { it }
        if (granted) onPermissionGranted(vm)
    }
    LaunchedEffect(Unit) {
        launcher.launch(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION))
    }
    LaunchedEffect(vm.message) {
        if (vm.message != null) {
            delay(2500)
            vm.message = null
        }
    }

    MaterialTheme(colors = WearColors(primary = Amber, onPrimary = Ink, secondary = Mint, background = Color.Black)) {
        val listState = rememberScalingLazyListState()
        Scaffold(
            timeText = { TimeText() },
            positionIndicator = { PositionIndicator(scalingLazyListState = listState) },
        ) {
            when {
                vm.message != null -> Centered(vm.message!!)
                screen == "report" -> ReportScreen(vm) { screen = "list" }
                screen == "detail" && selected != null -> DetailScreen(vm, selected!!) { screen = "list" }
                else -> ScalingLazyColumn(state = listState, modifier = Modifier.fillMaxSize()) {
                    item {
                        ListHeader {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Box(Modifier.size(8.dp).clip(CircleShape).background(if (vm.connected) Mint else Amber))
                                Text("  " + stringResource(R.string.nearby), fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                    item {
                        Chip(
                            modifier = Modifier.fillMaxWidth(),
                            onClick = { screen = "report" },
                            label = { Text(stringResource(R.string.report), fontWeight = FontWeight.Bold) },
                            colors = ChipDefaults.chipColors(backgroundColor = Amber, contentColor = Ink),
                        )
                    }
                    if (vm.location == null && !granted) {
                        item {
                            Button(onClick = {
                                launcher.launch(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION))
                            }) { Text(stringResource(R.string.grant)) }
                        }
                        item { Text(stringResource(R.string.need_location), textAlign = TextAlign.Center, fontSize = 12.sp) }
                    }
                    if (vm.alerts.isEmpty() && vm.location != null) {
                        item { Text(stringResource(R.string.none), textAlign = TextAlign.Center, modifier = Modifier.padding(12.dp)) }
                    }
                    items(vm.alerts, key = { it.id }) { a ->
                        val d = vm.distanceTo(a)
                        Chip(
                            modifier = Modifier.fillMaxWidth(),
                            onClick = {
                                selected = a
                                screen = "detail"
                            },
                            icon = { Box(Modifier.size(14.dp).clip(CircleShape).background(TYPE_COLORS[a.type] ?: Color.Gray)) },
                            label = { Text(a.title, maxLines = 1, overflow = TextOverflow.Ellipsis) },
                            secondaryLabel = { if (d != null) Text(stringResource(R.string.away, formatDistance(d))) },
                            colors = ChipDefaults.secondaryChipColors(),
                        )
                    }
                    if (!vm.connected) item { Text(stringResource(R.string.offline), fontSize = 11.sp, color = Amber) }
                }
            }
        }
    }
}

@Composable
private fun ReportScreen(vm: WearViewModel, onDone: () -> Unit) {
    val sent = stringResource(R.string.sent)
    ScalingLazyColumn(modifier = Modifier.fillMaxSize()) {
        item { ListHeader { Text(stringResource(R.string.report), fontWeight = FontWeight.Bold) } }
        items(QUICK_TYPES) { t ->
            Chip(
                modifier = Modifier.fillMaxWidth(),
                onClick = {
                    vm.report(t, sent)
                    onDone()
                },
                icon = { Box(Modifier.size(14.dp).clip(CircleShape).background(TYPE_COLORS[t] ?: Color.Gray)) },
                label = { Text(typeLabel(t)) },
                colors = ChipDefaults.secondaryChipColors(),
            )
        }
    }
}

@Composable
private fun DetailScreen(vm: WearViewModel, a: Alert, onDone: () -> Unit) {
    val thanks = stringResource(R.string.thanks)
    ScalingLazyColumn(modifier = Modifier.fillMaxSize(), horizontalAlignment = Alignment.CenterHorizontally) {
        item { Text(typeLabel(a.type).uppercase(), color = TYPE_COLORS[a.type] ?: Color.Gray, fontSize = 11.sp, fontWeight = FontWeight.Bold) }
        item { Text(a.title, textAlign = TextAlign.Center, fontWeight = FontWeight.Bold) }
        item { Text("▲ ${a.upvotes} · ▼ ${a.downvotes}", fontSize = 12.sp) }
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(
                    onClick = { vm.vote(a, 1, thanks); onDone() },
                    colors = ButtonDefaults.buttonColors(backgroundColor = Mint, contentColor = Ink),
                ) { Text("✓") }
                Button(
                    onClick = { vm.vote(a, -1, thanks); onDone() },
                    colors = ButtonDefaults.secondaryButtonColors(),
                ) { Text("✕") }
            }
        }
        item { Text(stringResource(R.string.still_there) + " / " + stringResource(R.string.not_there), fontSize = 11.sp) }
    }
}

@Composable
private fun Centered(text: String) {
    Box(Modifier.fillMaxSize().padding(16.dp), contentAlignment = Alignment.Center) {
        Text(text, textAlign = TextAlign.Center, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun typeLabel(t: String): String = when (t) {
    "jam" -> stringResource(R.string.type_jam)
    "accident" -> stringResource(R.string.type_accident)
    "hazard" -> stringResource(R.string.type_hazard)
    "police" -> stringResource(R.string.type_police)
    "flood" -> stringResource(R.string.type_flood)
    "construction" -> stringResource(R.string.type_construction)
    "metro_works" -> stringResource(R.string.type_metro_works)
    "closure" -> stringResource(R.string.type_closure)
    else -> stringResource(R.string.type_map_edit)
}

private fun formatDistance(m: Float): String = if (m < 950) "${(m / 10).toInt() * 10} m" else String.format(java.util.Locale.US, "%.1f km", m / 1000)
