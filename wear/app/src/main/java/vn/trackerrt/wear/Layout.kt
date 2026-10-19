package vn.trackerrt.wear

import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlin.math.min

/**
 * Screen metrics for any watch: round or square, small (≈ 190 dp) to large (≈ 240 dp+), any density.
 * Layout is expressed as fractions of the screen so it fits every face without clipping into the bezel.
 */
data class WatchScreen(val round: Boolean, val widthDp: Int, val heightDp: Int) {
    private val side = min(widthDp, heightDp).coerceAtLeast(150)

    /** 1.0 on a typical 225 dp watch; smaller / larger faces scale text and controls a little. */
    val scale: Float = (side / 225f).coerceIn(0.82f, 1.18f)
    val small: Boolean = side < 205

    /** Side margin for list content (round faces need more: the corners are cut off). */
    val sidePadding: Dp = (side * if (round) 0.052f else 0.035f).dp

    /** Inset of the square that fits inside a round face (for blocks of free text). */
    val textInset: Dp = (side * if (round) 0.146f else 0.06f).dp

    /** Space at the top for the clock, at the bottom so the last item can scroll to the centre. */
    val listPadding: PaddingValues =
        PaddingValues(
            start = sidePadding,
            end = sidePadding,
            top = (side * if (round) 0.16f else 0.12f).dp,
            bottom = (side * if (round) 0.24f else 0.08f).dp,
        )

    fun sp(base: Float): TextUnit = (base * scale).sp
    fun dp(base: Float): Dp = (base * scale).dp
}

@Composable
fun rememberWatchScreen(): WatchScreen {
    val cfg = LocalConfiguration.current
    return remember(cfg.isScreenRound, cfg.screenWidthDp, cfg.screenHeightDp) {
        WatchScreen(cfg.isScreenRound, cfg.screenWidthDp, cfg.screenHeightDp)
    }
}
