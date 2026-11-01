package vn.trackerrt.wear

import android.Manifest
import android.annotation.SuppressLint
import android.app.Application
import android.app.RemoteInput
import android.content.Context
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Bundle
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import android.util.Log
import android.view.inputmethod.EditorInfo
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.core.content.ContextCompat
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.wear.compose.foundation.lazy.ScalingLazyColumn
import androidx.wear.compose.foundation.lazy.ScalingLazyListState
import androidx.wear.compose.foundation.lazy.items
import androidx.wear.compose.foundation.lazy.rememberScalingLazyListState
import androidx.wear.compose.material.Button
import androidx.wear.compose.material.ButtonDefaults
import androidx.wear.compose.material.Chip
import androidx.wear.compose.material.ChipDefaults
import androidx.wear.compose.material.CompactChip
import androidx.wear.compose.material.ListHeader
import androidx.wear.compose.material.MaterialTheme
import androidx.wear.compose.material.PositionIndicator
import androidx.wear.compose.material.Scaffold
import androidx.wear.compose.material.Text
import androidx.wear.compose.material.TimeText
import androidx.wear.compose.material.TimeTextDefaults
import androidx.wear.compose.material.ToggleChip
import androidx.wear.compose.material.ToggleChipDefaults
import androidx.wear.compose.material.Vignette
import androidx.wear.compose.material.VignettePosition
import androidx.wear.compose.material.Colors as WearColors
import androidx.wear.input.RemoteInputIntentHelper
import androidx.wear.input.wearableExtender
import com.google.android.gms.location.LocationCallback
import com.google.android.gms.location.LocationRequest
import com.google.android.gms.location.LocationResult
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.util.Locale

private val Ink = Color(0xFF0B1220)
private val Amber = Color(0xFFFFB020)
private val Mint = Color(0xFF2EE6A6)
private val Blue = Color(0xFF4F8BFF)
private val FLOW = listOf(Color(0xFF22C55E), Color(0xFFF5B400), Color(0xFFEF4444))

private val TYPE_COLORS = mapOf(
    "construction" to Color(0xFFF59E0B),
    "metro_works" to Color(0xFFF97316),
    "closure" to Color(0xFFEF4444),
    "accident" to Color(0xFFE11D48),
    "jam" to Color(0xFFA855F7),
    "flood" to Color(0xFF0EA5E9),
    "hazard" to Color(0xFFEAB308),
    "police" to Color(0xFF3B82F6),
    "speed_camera" to Color(0xFFBE123C),
    "map_edit" to Color(0xFF14B8A6),
)

/** Photo-less types that are sensible to report with one tap from a watch. */
private val QUICK_TYPES = listOf("jam", "accident", "hazard", "police", "flood")

private val vi get() = Locale.getDefault().language == "vi"

class WearViewModel(app: Application) : AndroidViewModel(app) {
    val api = TrackerApi(app)
    val recent = RecentPlaces(app)
    val alerts = mutableStateListOf<Alert>()
    var location by mutableStateOf<Location?>(null)
    var message by mutableStateOf<String?>(null)
    val here: LatLng? get() = location?.let { LatLng(it.latitude, it.longitude) }

    /** Maintenance mode switched on by a moderator (null text = default message). */
    var maintenance by mutableStateOf(false)
    var maintenanceText by mutableStateOf<String?>(null)

    /** Last refresh failed (no network / server unreachable). */
    var unreachable by mutableStateOf(false)

    // ---- map ----
    var traffic by mutableStateOf<List<TrafficLine>>(emptyList())
    private var trafficAt: LatLng? = null
    private var trafficTime = 0L

    // ---- directions ----
    var busy by mutableStateOf(false)
    var places by mutableStateOf<List<Place>>(emptyList())
    var destination by mutableStateOf<Place?>(null)
    var profile by mutableStateOf("motorbike")
    var routes by mutableStateOf<List<PlannedRoute>>(emptyList())
    var navigator by mutableStateOf<Navigator?>(null)
    var progress by mutableStateOf<NavProgress?>(null)
    private var lastReroute = 0L
    private var announcedFor: Step? = null
    private var navRefresh: Job? = null

    /** Light (white) or dark (black) background, remembered on the watch. */
    private val prefs = app.getSharedPreferences("trackerrt", android.content.Context.MODE_PRIVATE)
    var lightTheme by mutableStateOf(prefs.getBoolean("light", false))
        private set

    fun toggleTheme() {
        lightTheme = !lightTheme
        prefs.edit().putBoolean("light", lightTheme).apply()
    }

    /** Faster, more precise GPS while navigating (set by the activity). */
    var onNavMode: (Boolean) -> Unit = {}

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
                    if (isNew && (distanceTo(a) ?: Float.MAX_VALUE) < 500f) buzz(longArrayOf(0, 120, 80, 120))
                }
            }
        },
        onRemove = { id -> viewModelScope.launch { alerts.removeAll { it.id == id } } },
        onMaintenance = { on, text ->
            viewModelScope.launch {
                maintenance = on
                maintenanceText = text
                if (!on) refresh()
            }
        },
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

    private fun buzz(pattern: LongArray) {
        try {
            vibrator?.vibrate(VibrationEffect.createWaveform(pattern, -1))
        } catch (e: Exception) {
            Log.w("TrackerRT", "vibrate failed: ${e.message}")
        }
    }

    fun onLocation(l: Location) {
        val first = location == null
        location = l
        realtime.setViewport(l.latitude, l.longitude)
        val now = System.currentTimeMillis()
        // Speeds feed the shared live-traffic colours: never send simulated / fake-GPS positions.
        val mock = if (android.os.Build.VERSION.SDK_INT >= 31) l.isMock else @Suppress("DEPRECATION") l.isFromMockProvider
        if (!mock && now - lastSent > 5_000) {
            lastSent = now
            realtime.sendLocation(l.latitude, l.longitude, if (l.hasSpeed()) l.speed else 0f)
        }
        sortByDistance()
        if (first) viewModelScope.launch { refresh() }
        navigator?.let { updateNav(it, LatLng(l.latitude, l.longitude)) }
    }

    suspend fun refresh() {
        val l = location ?: return
        try {
            val list = api.nearby(l.latitude, l.longitude)
            alerts.clear()
            alerts.addAll(list)
            sortByDistance()
            unreachable = false
            maintenance = false
        } catch (e: ApiException) {
            if (e.maintenance) {
                maintenance = true
                maintenanceText = null
            } else unreachable = true
        } catch (e: Exception) {
            unreachable = true
        }
    }

    private var trafficSpan = 0.0
    private var trafficJob: Job? = null

    /**
     * Traffic colours for everything on screen: [dLat] / [dLng] are half the visible height / width in degrees
     * (a little margin is added so short pans need no reload). Reused while the view stays inside it for a minute.
     */
    fun loadTraffic(c: LatLng, dLat: Double, dLng: Double, force: Boolean = false) {
        val prev = trafficAt
        val fresh = System.currentTimeMillis() - trafficTime < 60_000
        val inside = prev != null && kotlin.math.abs(prev.lat - c.lat) < dLat * 0.4 && kotlin.math.abs(prev.lng - c.lng) < dLng * 0.4
        if (!force && fresh && inside && kotlin.math.abs(trafficSpan - dLat) < dLat * 0.1) return
        trafficAt = c
        trafficSpan = dLat
        trafficTime = System.currentTimeMillis()
        trafficJob?.cancel()
        trafficJob = viewModelScope.launch { runCatching { api.traffic(c, dLat * 1.4, dLng * 1.4) }.onSuccess { traffic = it } }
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

    private var job: Job? = null

    private fun run(block: suspend () -> Unit) {
        job?.cancel()
        job = viewModelScope.launch {
            busy = true
            try {
                block()
            } catch (e: ApiException) {
                if (e.maintenance) maintenance = true else message = e.message
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: Exception) {
                message = if (vi) "Không kết nối được máy chủ" else "Cannot reach the server"
            } finally {
                busy = false
            }
        }
    }

    fun search(q: String) = run {
        places = emptyList()
        places = api.geocode(q, here)
        if (places.isEmpty()) message = if (vi) "Không tìm thấy “$q”" else "Nothing found for “$q”"
    }

    /** Route options from here to [p] for the current [profile]. */
    fun plan(p: Place) {
        val from = here
        if (from == null) {
            message = if (vi) "Chưa có vị trí của bạn" else "Your location is not available yet"
            return
        }
        destination = p
        recent.add(p)
        run {
            routes = emptyList()
            routes = api.route(from, LatLng(p.lat, p.lng), profile)
            if (routes.isEmpty()) message = if (vi) "Không tìm được đường" else "No route found"
        }
    }

    fun start(r: PlannedRoute) {
        val nav = Navigator(r)
        val first = navigator == null
        navigator = nav
        announcedFor = null
        onNavMode(true)
        if (first) {
            // traffic colours, time and cameras of the route stay current while driving
            navRefresh?.cancel()
            navRefresh = viewModelScope.launch {
                while (true) {
                    delay(120_000)
                    val from = here ?: continue
                    val dest = destination ?: break
                    runCatching { api.route(from, LatLng(dest.lat, dest.lng), profile) }.onSuccess { list ->
                        if (navigator != null) list.firstOrNull()?.let {
                            routes = list
                            start(it)
                        }
                    }
                }
            }
        }
        here?.let { updateNav(nav, it) }
    }

    fun stop() {
        navRefresh?.cancel()
        navRefresh = null
        navigator = null
        progress = null
        onNavMode(false)
    }

    private fun updateNav(nav: Navigator, p: LatLng) {
        val pr = nav.update(p)
        progress = pr
        if (pr.arrived) {
            buzz(longArrayOf(0, 200, 120, 200, 120, 200))
            message = if (vi) "Đã đến nơi" else "You have arrived"
            stop()
            return
        }
        // a short buzz ~150 m before each turn
        val next = pr.next
        if (next != null && next != announcedFor && pr.toNext < 150) {
            announcedFor = next
            buzz(longArrayOf(0, 90, 70, 90))
        }
        val dest = destination
        val now = System.currentTimeMillis()
        if (pr.offRoute && dest != null && now - lastReroute > 15_000) {
            lastReroute = now
            nav.resetOffRoute()
            viewModelScope.launch {
                runCatching { api.route(p, LatLng(dest.lat, dest.lng), profile) }.onSuccess { list ->
                    list.firstOrNull()?.let {
                        routes = list
                        start(it)
                        message = if (vi) "Đã tính lại đường" else "Route updated"
                    }
                }
            }
        }
    }

    fun report(type: String, sent: String) {
        val l = location ?: return
        viewModelScope.launch {
            message = try {
                api.report(type, l.latitude, l.longitude)
                sent
            } catch (e: Exception) {
                e.message
            }
        }
    }

    fun vote(a: Alert, value: Int, thanks: String) {
        viewModelScope.launch {
            message = try {
                api.vote(a.id, value, location?.latitude, location?.longitude)
                thanks
            } catch (e: Exception) {
                e.message
            }
        }
    }

    override fun onCleared() {
        realtime.close()
    }
}

class MainActivity : ComponentActivity() {
    private var fused: LocationCallback? = null
    private var platform: LocationListener? = null
    private var vm: WearViewModel? = null
    private var navMode = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            WearApp(onPermissionGranted = { model ->
                vm = model
                model.onNavMode = { on ->
                    if (on != navMode) {
                        navMode = on
                        stopLocation()
                        startLocation(model)
                    }
                }
                startLocation(model)
            })
        }
    }

    private fun hasPermission() =
        ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED ||
            ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED

    /** Google fused location when available; the plain Android location service on watches without Play services. */
    @SuppressLint("MissingPermission")
    fun startLocation(vm: WearViewModel) {
        if (!hasPermission() || fused != null || platform != null) return
        try {
            val client = LocationServices.getFusedLocationProviderClient(this)
            val cb = object : LocationCallback() {
                override fun onLocationResult(result: LocationResult) {
                    result.lastLocation?.let(vm::onLocation)
                }
            }
            // Watch batteries are small: 10 s balanced normally, 2 s precise while navigating.
            val req =
                if (navMode) LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, 2_000).setMinUpdateDistanceMeters(3f).build()
                else LocationRequest.Builder(Priority.PRIORITY_BALANCED_POWER_ACCURACY, 10_000).setMinUpdateDistanceMeters(15f).build()
            client.requestLocationUpdates(req, cb, Looper.getMainLooper())
                .addOnFailureListener {
                    fused = null
                    startPlatformLocation(vm)
                }
            client.lastLocation.addOnSuccessListener { it?.let(vm::onLocation) }
            fused = cb
        } catch (e: Exception) {
            Log.w("TrackerRT", "fused location unavailable: ${e.message}")
            fused = null
            startPlatformLocation(vm)
        }
    }

    @SuppressLint("MissingPermission")
    private fun startPlatformLocation(vm: WearViewModel) {
        if (platform != null || !hasPermission()) return
        try {
            val lm = getSystemService(Context.LOCATION_SERVICE) as? LocationManager ?: return
            val listener = LocationListener { vm.onLocation(it) }
            val providers = lm.getProviders(true).filter { it == LocationManager.NETWORK_PROVIDER || it == LocationManager.GPS_PROVIDER }
            for (p in providers) {
                lm.requestLocationUpdates(p, if (navMode) 2_000L else 10_000L, if (navMode) 3f else 15f, listener, Looper.getMainLooper())
                lm.getLastKnownLocation(p)?.let(vm::onLocation)
            }
            platform = listener
        } catch (e: Exception) {
            Log.w("TrackerRT", "location unavailable: ${e.message}")
        }
    }

    private fun stopLocation() {
        try {
            fused?.let { LocationServices.getFusedLocationProviderClient(this).removeLocationUpdates(it) }
            platform?.let { (getSystemService(Context.LOCATION_SERVICE) as? LocationManager)?.removeUpdates(it) }
        } catch (e: Exception) {
            Log.w("TrackerRT", "stop location: ${e.message}")
        }
        fused = null
        platform = null
    }

    override fun onDestroy() {
        stopLocation()
        super.onDestroy()
    }
}

private enum class Page { Home, Map, Search, Routes, Nav, Report, Detail, Credits, Ranks }

@Composable
fun WearApp(onPermissionGranted: (WearViewModel) -> Unit) {
    val vm: WearViewModel = viewModel()
    val screen = rememberWatchScreen()
    var page by rememberSaveable { mutableStateOf(Page.Home) }
    var selected by remember { mutableStateOf<Alert?>(null) }
    var granted by remember { mutableStateOf(false) }
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { res ->
        granted = res.values.any { it }
        if (granted) onPermissionGranted(vm)
    }
    val askLocation = {
        launcher.launch(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION))
    }
    // Asks once; when already answered it returns at once and (re)starts location, e.g. after a recreation.
    LaunchedEffect(Unit) { askLocation() }
    LaunchedEffect(vm.message) {
        if (vm.message != null) {
            delay(2500)
            vm.message = null
        }
    }
    // Navigating: keep the screen on and stay on the navigation page.
    val view = LocalView.current
    val navigating = vm.navigator != null
    DisposableEffect(navigating) {
        view.keepScreenOn = navigating
        onDispose { view.keepScreenOn = false }
    }
    LaunchedEffect(navigating) {
        if (navigating) page = Page.Nav else if (page == Page.Nav) page = Page.Home
    }
    if (page == Page.Detail && selected == null) page = Page.Home

    // Swipe-to-dismiss / back button: one step back instead of closing the app.
    BackHandler(enabled = page != Page.Home || vm.message != null) {
        when {
            vm.message != null -> vm.message = null
            page == Page.Nav -> vm.stop()
            page == Page.Routes -> page = Page.Search
            else -> page = Page.Home
        }
    }

    val colors =
        if (vm.lightTheme)
            WearColors(
                primary = Color(0xFFB45309), onPrimary = Color.White, secondary = Color(0xFF047857), background = Color.White,
                surface = Color(0xFFE8EAED), onSurface = Color(0xFF111827), onSurfaceVariant = Color(0xFF4B5563), onBackground = Color(0xFF111827),
            )
        else WearColors(primary = Amber, onPrimary = Ink, secondary = Mint, background = Color.Black)
    MaterialTheme(colors = colors) {
        val listState = rememberScalingLazyListState()
        val fullScreenMap = page == Page.Map || page == Page.Nav
        Scaffold(
            // Wear's Scaffold does not paint a background: the chosen white / black one is drawn here
            modifier = Modifier.fillMaxSize().background(MaterialTheme.colors.background),
            timeText = { if (!fullScreenMap) TimeText(timeTextStyle = TimeTextDefaults.timeTextStyle(color = MaterialTheme.colors.onBackground)) },
            vignette = { if (screen.round && !fullScreenMap && !vm.lightTheme) Vignette(vignettePosition = VignettePosition.TopAndBottom) },
            positionIndicator = { if (page == Page.Home) PositionIndicator(scalingLazyListState = listState) },
        ) {
            when {
                vm.maintenance -> Centered(screen, vm.maintenanceText ?: stringResource(R.string.maintenance), title = stringResource(R.string.maintenance_title))
                vm.message != null && !(page == Page.Nav && navigating) -> Centered(screen, vm.message!!)
                page == Page.Map -> MapScreen(vm, screen)
                page == Page.Search -> SearchScreen(vm, screen) { page = Page.Routes }
                page == Page.Routes -> RoutesScreen(vm, screen) { vm.start(it) }
                page == Page.Nav && navigating -> NavScreen(vm, screen)
                page == Page.Report -> ReportScreen(vm, screen) { page = Page.Home }
                page == Page.Credits -> CreditsScreen(screen)
                page == Page.Ranks -> RanksScreen(vm, screen)
                page == Page.Detail -> DetailScreen(vm, selected!!, screen) { page = Page.Home }
                else ->
                    HomeScreen(
                        vm, screen, listState,
                        showGrant = vm.location == null && !granted,
                        onGrant = askLocation,
                        onMap = { page = Page.Map },
                        onDirections = { page = Page.Search },
                        onReport = { page = Page.Report },
                        onCredits = { page = Page.Credits },
                        onRanks = { page = Page.Ranks },
                    ) {
                        selected = it
                        page = Page.Detail
                    }
            }
        }
    }
}

@Composable
private fun HomeScreen(
    vm: WearViewModel,
    screen: WatchScreen,
    state: ScalingLazyListState,
    showGrant: Boolean,
    onGrant: () -> Unit,
    onMap: () -> Unit,
    onDirections: () -> Unit,
    onReport: () -> Unit,
    onCredits: () -> Unit,
    onRanks: () -> Unit,
    onOpen: (Alert) -> Unit,
) {
    ScalingLazyColumn(state = state, modifier = Modifier.fillMaxSize(), contentPadding = screen.listPadding) {
        item { ListHeader { Text("HLSG", fontWeight = FontWeight.Bold, fontSize = screen.sp(15f), color = Amber) } }
        item { ActionChip(screen, "🗺", stringResource(R.string.map), onClick = onMap) }
        item { ActionChip(screen, "➤", stringResource(R.string.directions), onClick = onDirections) }
        item { ActionChip(screen, "＋", stringResource(R.string.report), primary = true, onClick = onReport) }
        if (showGrant) {
            item {
                Chip(
                    modifier = Modifier.fillMaxWidth(),
                    onClick = onGrant,
                    label = { Text(stringResource(R.string.grant), maxLines = 1) },
                    secondaryLabel = { Text(stringResource(R.string.need_location), maxLines = 3, fontSize = screen.sp(11f)) },
                    colors = ChipDefaults.secondaryChipColors(),
                )
            }
        } else if (vm.location == null) {
            item { Hint(screen, stringResource(R.string.locating)) }
        }
        item { ListHeader { Text(stringResource(R.string.nearby), fontWeight = FontWeight.Bold, fontSize = screen.sp(13f), textAlign = TextAlign.Center, maxLines = 2) } }
        if (vm.unreachable) item { Hint(screen, stringResource(R.string.unreachable), Amber) }
        if (vm.alerts.isEmpty() && vm.location != null && !vm.unreachable) item { Hint(screen, stringResource(R.string.none)) }
        items(vm.alerts, key = { it.id }) { a ->
            val d = vm.distanceTo(a)
            Chip(
                modifier = Modifier.fillMaxWidth(),
                onClick = { onOpen(a) },
                icon = { Dot(TYPE_COLORS[a.type] ?: Color.Gray, screen.dp(12f)) },
                label = { Text(a.title, maxLines = if (screen.small) 1 else 2, overflow = TextOverflow.Ellipsis, fontSize = screen.sp(14f)) },
                secondaryLabel = d?.let { { Text(stringResource(R.string.away, formatDistance(it.toDouble())), maxLines = 1, fontSize = screen.sp(12f)) } },
                colors = ChipDefaults.secondaryChipColors(),
            )
        }
        item {
            CompactChip(
                onClick = { vm.toggleTheme() },
                label = { Text(if (vm.lightTheme) "🌙  " + stringResource(R.string.theme_dark) else "☀  " + stringResource(R.string.theme_light), fontSize = screen.sp(12f)) },
                colors = ChipDefaults.secondaryChipColors(),
                modifier = Modifier.padding(top = screen.dp(6f)),
            )
        }
        item { ActionChip(screen, "★", stringResource(R.string.ranks), onClick = onRanks) }
        item {
            CompactChip(
                onClick = onCredits,
                label = { Text("ⓘ  " + stringResource(R.string.credits), fontSize = screen.sp(12f)) },
                colors = ChipDefaults.secondaryChipColors(),
            )
        }
    }
}

/** Contribution leaderboard (top 10) and this watch's own points once it is linked to a Google account. */
@Composable
private fun RanksScreen(vm: WearViewModel, screen: WatchScreen) {
    var data by remember { mutableStateOf<Pair<Contributor?, List<Contributor>>?>(null) }
    var failed by remember { mutableStateOf(false) }
    // signing in: the page opened on the phone; the board is re-read every 4 s (2 minutes) until the watch is linked
    var linking by remember { mutableStateOf(false) }
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    LaunchedEffect(Unit) {
        runCatching { vm.api.ranks() }.onSuccess { data = it }.onFailure { failed = true }
    }
    LaunchedEffect(linking) {
        if (!linking) return@LaunchedEffect
        repeat(30) {
            delay(4000)
            runCatching { vm.api.ranks() }.onSuccess { data = it }
            if (data?.first != null) {
                linking = false
                return@LaunchedEffect
            }
        }
        linking = false
    }
    val signIn: () -> Unit = {
        scope.launch {
            runCatching {
                val url = vm.api.linkUrl()
                val intent = android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse(url))
                    .addCategory(android.content.Intent.CATEGORY_BROWSABLE)
                androidx.wear.remote.interactions.RemoteActivityHelper(context).startRemoteActivity(intent)
            }.onSuccess { linking = true }.onFailure { failed = true }
        }
    }
    ScalingLazyColumn(modifier = Modifier.fillMaxSize(), contentPadding = screen.listPadding, horizontalAlignment = Alignment.CenterHorizontally) {
        item { ListHeader { Text("★ " + stringResource(R.string.ranks), fontWeight = FontWeight.Bold, fontSize = screen.sp(14f), color = Amber) } }
        val d = data
        when {
            failed -> item { Hint(screen, stringResource(R.string.unreachable), Amber) }
            d == null -> item { Hint(screen, stringResource(R.string.loading)) }
            else -> {
                val me = d.first
                item {
                    if (me != null)
                        Chip(
                            modifier = Modifier.fillMaxWidth(),
                            onClick = {},
                            label = { Text(me.name, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis, fontSize = screen.sp(14f)) },
                            secondaryLabel = { Text(stringResource(R.string.my_points, me.points, me.rank?.let { "#$it" } ?: "–"), maxLines = 1, fontSize = screen.sp(12f)) },
                            colors = ChipDefaults.chipColors(backgroundColor = Amber, contentColor = Ink),
                        )
                    else if (linking) Hint(screen, stringResource(R.string.ranks_on_phone))
                    else
                        Chip(
                            modifier = Modifier.fillMaxWidth(),
                            onClick = signIn,
                            label = { Text(stringResource(R.string.ranks_sign_in_button), fontWeight = FontWeight.Bold, maxLines = 1, fontSize = screen.sp(14f)) },
                            secondaryLabel = { Text(stringResource(R.string.ranks_sign_in), maxLines = 2, fontSize = screen.sp(11f)) },
                            colors = ChipDefaults.chipColors(backgroundColor = Amber, contentColor = Ink),
                        )
                }
                if (d.second.isEmpty()) item { Hint(screen, stringResource(R.string.none)) }
                items(d.second, key = { it.id }) { c ->
                    Chip(
                        modifier = Modifier.fillMaxWidth(),
                        onClick = {},
                        icon = { Text("${c.rank ?: ""}", fontWeight = FontWeight.Bold, fontSize = screen.sp(14f), color = Amber) },
                        label = { Text(c.name, maxLines = 1, overflow = TextOverflow.Ellipsis, fontSize = screen.sp(14f)) },
                        secondaryLabel = { Text(stringResource(R.string.points, c.points), maxLines = 1, fontSize = screen.sp(12f)) },
                        colors = ChipDefaults.secondaryChipColors(),
                    )
                }
            }
        }
    }
}

/** Project credits (same text as the website footer). */
@Composable
private fun CreditsScreen(screen: WatchScreen) {
    ScalingLazyColumn(modifier = Modifier.fillMaxSize(), contentPadding = screen.listPadding, horizontalAlignment = Alignment.CenterHorizontally) {
        item { ListHeader { Text("ⓘ " + stringResource(R.string.credits), fontWeight = FontWeight.Bold, fontSize = screen.sp(14f), color = Amber) } }
        item { Text("HLSG " + BuildConfig.VERSION_NAME, fontWeight = FontWeight.Bold, fontSize = screen.sp(14f), textAlign = TextAlign.Center) }
        item {
            Text(
                stringResource(R.string.credits_text),
                fontSize = screen.sp(12f),
                textAlign = TextAlign.Center,
                modifier = Modifier.padding(horizontal = screen.textInset - screen.sidePadding),
            )
        }
        items(listOf("Cao Trần Tiến Dũng", "Trần Lê Diễm Quỳnh", "Lâm Gia Phú", "Nguyễn Trần Triệu Lộc", "Nguyễn Công Phúc Thịnh")) {
            Text(it, fontSize = screen.sp(13f), fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
        }
        item { Text(stringResource(R.string.credits_data), fontSize = screen.sp(10f), color = MaterialTheme.colors.onSurfaceVariant, textAlign = TextAlign.Center, modifier = Modifier.padding(top = screen.dp(6f))) }
    }
}

@Composable
private fun ActionChip(screen: WatchScreen, glyph: String, label: String, primary: Boolean = false, onClick: () -> Unit) {
    Chip(
        modifier = Modifier.fillMaxWidth(),
        onClick = onClick,
        icon = { Text(glyph, fontSize = screen.sp(16f), color = if (primary) Ink else Amber) },
        label = { Text(label, fontWeight = FontWeight.Bold, fontSize = screen.sp(15f), maxLines = 1, overflow = TextOverflow.Ellipsis) },
        colors = if (primary) ChipDefaults.chipColors(backgroundColor = Amber, contentColor = Ink) else ChipDefaults.secondaryChipColors(),
    )
}

/** Map lines and dots shared by the map and the navigation screens. */
private fun mapLayers(vm: WearViewModel, density: Float, route: PlannedRoute?): Pair<List<MapLine>, List<MapDot>> {
    val lines = ArrayList<MapLine>()
    // measured now: solid; usual for this hour (predicted): thinner and fainter, like on the website
    if (route == null) vm.traffic.forEach {
        val c = FLOW[it.level.coerceIn(0, 2)]
        lines.add(if (it.predicted) MapLine(it.points, c.copy(alpha = 0.5f), 2f * density) else MapLine(it.points, c, 3f * density))
    }
    route?.let { r ->
        lines.add(MapLine(r.geometry, Blue, 6f * density, casing = Color(0xCC0B1220)))
        r.traffic.filter { it.level > 0 }.forEach { lines.add(MapLine(it.points, FLOW[it.level.coerceIn(0, 2)], 6f * density)) }
    }
    val dots = ArrayList<MapDot>()
    vm.alerts.forEach { dots.add(MapDot(LatLng(it.lat, it.lng), TYPE_COLORS[it.type] ?: Color.Gray, 5f * density, ring = Color.Black)) }
    vm.destination?.takeIf { route != null }?.let { dots.add(MapDot(LatLng(it.lat, it.lng), Mint, 6f * density, ring = Ink)) }
    vm.here?.let { dots.add(MapDot(it, Blue, 6f * density, ring = Color.White)) }
    return lines to dots
}

@Composable
private fun MapScreen(vm: WearViewModel, screen: WatchScreen) {
    val start = vm.here ?: LatLng(10.7769, 106.7009)
    val camera = remember { MapCamera(start.lat, start.lng, 15) }
    val density = androidx.compose.ui.platform.LocalDensity.current.density
    // Centre on the user once the first fix arrives (until the map is dragged).
    LaunchedEffect(vm.here) { if (camera.follow) vm.here?.let(camera::moveTo) }
    // Visible area in degrees, from the zoom level and the screen size (tiles are drawn at tileScale × 256 px).
    val cfg = androidx.compose.ui.platform.LocalConfiguration.current
    val tileScale = (density / 1.6f).coerceIn(1f, 1.6f)
    fun half(px: Float): Double = px / 2.0 / tileScale / (256.0 * (1 shl camera.zoom)) * 360.0
    val dLng = half(cfg.screenWidthDp * density)
    val dLat = half(cfg.screenHeightDp * density) * kotlin.math.cos(Math.toRadians(camera.lat))
    LaunchedEffect(camera.lat, camera.lng, camera.zoom) { vm.loadTraffic(LatLng(camera.lat, camera.lng), dLat, dLng) }
    // live colours keep updating while the map is open (the server re-measures every few seconds)
    val span by androidx.compose.runtime.rememberUpdatedState(dLat to dLng)
    LaunchedEffect(Unit) {
        while (true) {
            delay(30_000)
            vm.loadTraffic(LatLng(camera.lat, camera.lng), span.first, span.second, force = true)
        }
    }
    val (lines, dots) = mapLayers(vm, density, null)
    Box(Modifier.fillMaxSize()) {
        WatchMap(camera, lines, dots, Modifier.fillMaxSize(), dark = !vm.lightTheme)
        ZoomButtons(screen, camera)
        // re-centre on the user
        if (!camera.follow && vm.here != null) {
            CompactChip(
                onClick = {
                    camera.follow = true
                    vm.here?.let(camera::moveTo)
                },
                label = { Text("◎", fontSize = screen.sp(14f)) },
                modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = screen.textInset / 2),
                colors = ChipDefaults.secondaryChipColors(),
            )
        }
        Legend(screen, Modifier.align(Alignment.TopCenter).padding(top = screen.textInset / 2))
    }
}

@Composable
private fun Legend(screen: WatchScreen, modifier: Modifier) {
    Row(
        modifier.clip(RoundedCornerShape(50)).background(Color(0xCC0B1220)).padding(horizontal = screen.dp(8f), vertical = screen.dp(3f)),
        horizontalArrangement = Arrangement.spacedBy(screen.dp(5f)),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        FLOW.forEach { Box(Modifier.size(screen.dp(12f), screen.dp(4f)).clip(RoundedCornerShape(50)).background(it)) }
    }
}

@Composable
private fun ZoomButtons(screen: WatchScreen, camera: MapCamera) {
    // Inside the visible circle on round faces; near the edge on square ones.
    val inset = if (screen.round) screen.textInset / 3 else screen.dp(4f)
    Box(Modifier.fillMaxSize().padding(horizontal = inset)) {
        Button(
            onClick = { camera.zoomBy(-1) },
            modifier = Modifier.align(Alignment.CenterStart).size(ButtonDefaults.ExtraSmallButtonSize),
            colors = ButtonDefaults.secondaryButtonColors(),
        ) { Text("−", fontSize = screen.sp(16f), fontWeight = FontWeight.Bold) }
        Button(
            onClick = { camera.zoomBy(1) },
            modifier = Modifier.align(Alignment.CenterEnd).size(ButtonDefaults.ExtraSmallButtonSize),
            colors = ButtonDefaults.secondaryButtonColors(),
        ) { Text("+", fontSize = screen.sp(16f), fontWeight = FontWeight.Bold) }
    }
}

@Composable
private fun SearchScreen(vm: WearViewModel, screen: WatchScreen, onRoutes: () -> Unit) {
    val label = stringResource(R.string.where_to)
    val input = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
        val text = res.data?.let { RemoteInput.getResultsFromIntent(it)?.getCharSequence("q") }?.toString()?.trim()
        if (!text.isNullOrEmpty()) vm.search(text)
    }
    val askText = {
        try {
            val intent = RemoteInputIntentHelper.createActionRemoteInputIntent()
            RemoteInputIntentHelper.putRemoteInputsExtra(
                intent,
                listOf(RemoteInput.Builder("q").setLabel(label).wearableExtender { setEmojisAllowed(false); setInputActionType(EditorInfo.IME_ACTION_SEARCH) }.build()),
            )
            RemoteInputIntentHelper.putTitleExtra(intent, label)
            input.launch(intent)
        } catch (e: Exception) {
            vm.message = e.message
        }
    }
    ScalingLazyColumn(modifier = Modifier.fillMaxSize(), contentPadding = screen.listPadding) {
        item { ListHeader { Text(stringResource(R.string.directions), fontWeight = FontWeight.Bold, fontSize = screen.sp(14f)) } }
        item { ActionChip(screen, "🎙", label, primary = true, onClick = askText) }
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(screen.dp(6f))) {
                ProfileChip(screen, "🛵", vm.profile == "motorbike") { vm.profile = "motorbike" }
                ProfileChip(screen, "🚗", vm.profile == "car") { vm.profile = "car" }
                ProfileChip(screen, "🚶", vm.profile == "foot") { vm.profile = "foot" }
            }
        }
        if (vm.busy) item { Hint(screen, stringResource(R.string.loading)) }
        val list = vm.places.ifEmpty { vm.recent.list() }
        if (vm.places.isEmpty() && list.isNotEmpty()) item { Hint(screen, stringResource(R.string.recent)) }
        items(list) { p ->
            Chip(
                modifier = Modifier.fillMaxWidth(),
                onClick = {
                    vm.plan(p)
                    onRoutes()
                },
                label = { Text(p.name, maxLines = 2, overflow = TextOverflow.Ellipsis, fontSize = screen.sp(14f)) },
                secondaryLabel = p.address.takeIf { it.isNotBlank() }?.let { { Text(it, maxLines = 1, overflow = TextOverflow.Ellipsis, fontSize = screen.sp(11f)) } },
                colors = ChipDefaults.secondaryChipColors(),
            )
        }
    }
}

@Composable
private fun ProfileChip(screen: WatchScreen, glyph: String, on: Boolean, onClick: () -> Unit) {
    Button(
        onClick = onClick,
        modifier = Modifier.size(if (screen.small) ButtonDefaults.ExtraSmallButtonSize else ButtonDefaults.SmallButtonSize),
        colors = if (on) ButtonDefaults.buttonColors(backgroundColor = Amber, contentColor = Ink) else ButtonDefaults.secondaryButtonColors(),
    ) { Text(glyph, fontSize = screen.sp(15f)) }
}

@Composable
private fun RoutesScreen(vm: WearViewModel, screen: WatchScreen, onStart: (PlannedRoute) -> Unit) {
    ScalingLazyColumn(modifier = Modifier.fillMaxSize(), contentPadding = screen.listPadding) {
        item {
            ListHeader {
                Text(vm.destination?.name ?: "", fontWeight = FontWeight.Bold, fontSize = screen.sp(13f), maxLines = 2, overflow = TextOverflow.Ellipsis, textAlign = TextAlign.Center)
            }
        }
        if (vm.busy) item { Hint(screen, stringResource(R.string.loading)) }
        items(vm.routes) { r ->
            val busyShare = r.traffic.filter { it.level == 2 }.sumOf { lineLength(it.points) } / r.distance.coerceAtLeast(1.0)
            Chip(
                modifier = Modifier.fillMaxWidth(),
                onClick = { onStart(r) },
                icon = { Dot(if (busyShare > 0.15) FLOW[2] else if (r.traffic.any { it.level >= 1 }) FLOW[1] else FLOW[0], screen.dp(12f)) },
                label = { Text("${formatDuration(r.duration, vi)} · ${formatDistance(r.distance)}", fontWeight = FontWeight.Bold, maxLines = 1, fontSize = screen.sp(14f)) },
                secondaryLabel = { Text(kindLabel(r.kind), maxLines = 1, fontSize = screen.sp(11f)) },
                colors = ChipDefaults.secondaryChipColors(),
            )
        }
    }
}

@Composable
private fun kindLabel(k: String) = when (k) {
    "fastest" -> stringResource(R.string.kind_fastest)
    "least_traffic" -> stringResource(R.string.kind_least_traffic)
    "main_roads" -> stringResource(R.string.kind_main_roads)
    "shortest" -> stringResource(R.string.kind_shortest)
    else -> stringResource(R.string.kind_alternative)
}

@Composable
private fun NavScreen(vm: WearViewModel, screen: WatchScreen) {
    val nav = vm.navigator ?: return
    val pr = vm.progress
    val density = androidx.compose.ui.platform.LocalDensity.current.density
    val start = vm.here ?: nav.route.geometry.first()
    val camera = remember { MapCamera(start.lat, start.lng, 17) }
    LaunchedEffect(vm.here) { if (camera.follow) vm.here?.let(camera::moveTo) }
    val (lines, dots) = mapLayers(vm, density, nav.route)
    Box(Modifier.fillMaxSize()) {
        WatchMap(camera, lines, dots, Modifier.fillMaxSize(), dark = !vm.lightTheme)
        // next manoeuvre: top, inside the visible part of the face
        Row(
            Modifier
                .align(Alignment.TopCenter)
                .padding(top = screen.textInset / 2)
                .widthIn(max = screen.dp(170f))
                .clip(RoundedCornerShape(screen.dp(14f)))
                .background(Color(0xE60B1220))
                .padding(horizontal = screen.dp(10f), vertical = screen.dp(5f)),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(screen.dp(6f)),
        ) {
            Text(maneuverGlyph(pr?.next?.maneuver), fontSize = screen.sp(24f), color = Amber, fontWeight = FontWeight.Bold)
            Column {
                Text(pr?.let { formatDistance(it.toNext) } ?: "…", fontSize = screen.sp(16f), fontWeight = FontWeight.Bold)
                Text(
                    pr?.next?.instruction ?: stringResource(R.string.locating),
                    fontSize = screen.sp(11f),
                    maxLines = if (screen.small) 1 else 2,
                    overflow = TextOverflow.Ellipsis,
                    color = MaterialTheme.colors.onSurfaceVariant,
                )
            }
        }
        // remaining time / distance + stop: bottom
        Column(
            Modifier.align(Alignment.BottomCenter).padding(bottom = screen.textInset / 3),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            pr?.let {
                Text(
                    "${formatDuration(it.remainingSec, vi)} · ${formatDistance(it.remaining)}",
                    fontSize = screen.sp(12f),
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier.clip(RoundedCornerShape(50)).background(Color(0xE60B1220)).padding(horizontal = screen.dp(8f), vertical = screen.dp(2f)),
                )
            }
            CompactChip(
                onClick = { vm.stop() },
                label = { Text(stringResource(R.string.stop), fontSize = screen.sp(12f), fontWeight = FontWeight.Bold) },
                colors = ChipDefaults.chipColors(backgroundColor = Color(0xFFDC2626), contentColor = Color.White),
                modifier = Modifier.padding(top = screen.dp(2f)),
            )
        }
        // short notices ("route updated") over the map instead of hiding it while driving
        vm.message?.let {
            Text(
                it,
                modifier = Modifier.align(Alignment.Center).padding(horizontal = screen.textInset)
                    .clip(RoundedCornerShape(screen.dp(12f))).background(Color(0xF00B1220)).padding(horizontal = screen.dp(10f), vertical = screen.dp(6f)),
                fontSize = screen.sp(13f),
                fontWeight = FontWeight.Bold,
                textAlign = TextAlign.Center,
            )
        }
        if (!camera.follow) {
            CompactChip(
                onClick = {
                    camera.follow = true
                    vm.here?.let(camera::moveTo)
                },
                label = { Text("◎", fontSize = screen.sp(14f)) },
                modifier = Modifier.align(Alignment.CenterEnd).padding(end = screen.textInset / 3),
                colors = ChipDefaults.secondaryChipColors(),
            )
        }
    }
}

@Composable
private fun ReportScreen(vm: WearViewModel, screen: WatchScreen, onDone: () -> Unit) {
    val sent = stringResource(R.string.sent)
    ScalingLazyColumn(modifier = Modifier.fillMaxSize(), contentPadding = screen.listPadding) {
        item { ListHeader { Text(stringResource(R.string.report), fontWeight = FontWeight.Bold, fontSize = screen.sp(14f)) } }
        if (vm.location == null) item { Hint(screen, stringResource(R.string.need_location), Amber) }
        items(QUICK_TYPES) { t ->
            Chip(
                modifier = Modifier.fillMaxWidth(),
                enabled = vm.location != null,
                onClick = {
                    vm.report(t, sent)
                    onDone()
                },
                icon = { Dot(TYPE_COLORS[t] ?: Color.Gray, screen.dp(12f)) },
                label = { Text(typeLabel(t), maxLines = 1, overflow = TextOverflow.Ellipsis, fontSize = screen.sp(14f)) },
                colors = ChipDefaults.secondaryChipColors(),
            )
        }
    }
}

@Composable
private fun DetailScreen(vm: WearViewModel, a: Alert, screen: WatchScreen, onDone: () -> Unit) {
    val thanks = stringResource(R.string.thanks)
    val d = vm.distanceTo(a)
    val buttonSize = if (screen.small) ButtonDefaults.SmallButtonSize else ButtonDefaults.DefaultButtonSize
    ScalingLazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = screen.listPadding,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        item {
            Text(
                typeLabel(a.type).uppercase(),
                color = TYPE_COLORS[a.type] ?: Color.Gray,
                fontSize = screen.sp(11f),
                fontWeight = FontWeight.Bold,
                textAlign = TextAlign.Center,
                maxLines = 1,
            )
        }
        item {
            Text(
                a.title,
                modifier = Modifier.padding(horizontal = screen.textInset - screen.sidePadding),
                textAlign = TextAlign.Center,
                fontWeight = FontWeight.Bold,
                fontSize = screen.sp(15f),
                maxLines = 4,
                overflow = TextOverflow.Ellipsis,
            )
        }
        item {
            Text(
                listOfNotNull(d?.let { stringResource(R.string.away, formatDistance(it.toDouble())) }, "▲ ${a.upvotes} · ▼ ${a.downvotes}").joinToString(" · "),
                fontSize = screen.sp(12f),
                textAlign = TextAlign.Center,
                color = MaterialTheme.colors.onSurfaceVariant,
            )
        }
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(screen.dp(10f)), modifier = Modifier.padding(top = screen.dp(4f))) {
                VoteButton(stringResource(R.string.still_there), "✓", screen, buttonSize, Mint) { vm.vote(a, 1, thanks); onDone() }
                VoteButton(stringResource(R.string.not_there), "✕", screen, buttonSize, null) { vm.vote(a, -1, thanks); onDone() }
            }
        }
    }
}

@Composable
private fun VoteButton(label: String, glyph: String, screen: WatchScreen, size: Dp, color: Color?, onClick: () -> Unit) {
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Button(
            onClick = onClick,
            modifier = Modifier.size(size),
            colors = if (color != null) ButtonDefaults.buttonColors(backgroundColor = color, contentColor = Ink) else ButtonDefaults.secondaryButtonColors(),
        ) { Text(glyph, fontSize = screen.sp(18f), fontWeight = FontWeight.Bold) }
        Text(label, fontSize = screen.sp(10f), textAlign = TextAlign.Center, maxLines = 2, color = MaterialTheme.colors.onSurfaceVariant)
    }
}

@Composable
private fun Hint(screen: WatchScreen, text: String, color: Color = MaterialTheme.colors.onSurfaceVariant) {
    Text(
        text,
        modifier = Modifier.fillMaxWidth().padding(horizontal = screen.dp(6f), vertical = screen.dp(6f)),
        textAlign = TextAlign.Center,
        fontSize = screen.sp(12f),
        color = color,
    )
}

@Composable
private fun Dot(color: Color, size: Dp) {
    Box(Modifier.size(size).clip(CircleShape).background(color))
}

/** Free text centred inside the part of the face that is always visible (inscribed square on round watches). */
@Composable
private fun Centered(screen: WatchScreen, text: String, title: String? = null) {
    Box(Modifier.fillMaxSize().padding(screen.textInset), contentAlignment = Alignment.Center) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(screen.dp(6f))) {
            if (title != null) Text(title, textAlign = TextAlign.Center, fontWeight = FontWeight.Bold, fontSize = screen.sp(15f), color = Amber)
            Text(text, textAlign = TextAlign.Center, fontWeight = if (title == null) FontWeight.Bold else FontWeight.Normal, fontSize = screen.sp(if (title == null) 15f else 13f))
        }
    }
}

@Composable
private fun typeLabel(t: String): String = when (t) {
    "jam" -> stringResource(R.string.type_jam)
    "accident" -> stringResource(R.string.type_accident)
    "hazard" -> stringResource(R.string.type_hazard)
    "police" -> stringResource(R.string.type_police)
    "speed_camera" -> stringResource(R.string.type_speed_camera)
    "flood" -> stringResource(R.string.type_flood)
    "construction" -> stringResource(R.string.type_construction)
    "metro_works" -> stringResource(R.string.type_metro_works)
    "closure" -> stringResource(R.string.type_closure)
    else -> stringResource(R.string.type_map_edit)
}
