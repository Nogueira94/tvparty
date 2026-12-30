package com.partyarcade.mascot // TODO: change to your package

import android.provider.Settings
import androidx.annotation.DrawableRes
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.FilterQuality
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.imageResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import kotlinx.coroutines.delay

/**
 * One horizontal strip per state, in res/drawable-nodpi.
 * [cell] is the square frame size in pixels; [poster] is the frame shown when animations are off.
 */
enum class MascotAnim(
    @DrawableRes val res: Int,
    val frames: Int,
    val fps: Int,
    val loop: Boolean,
    val cell: Int,
    val poster: Int,
) {
    HAPPY(R.drawable.mascot_happy, 12, 10, true, 128, 0),
    EXCITED(R.drawable.mascot_excited, 8, 10, true, 128, 0),
    SURPRISED(R.drawable.mascot_surprised, 8, 10, true, 128, 0),
    THOUGHTFUL(R.drawable.mascot_thoughtful, 8, 10, true, 128, 0),
    CONFUSED(R.drawable.mascot_confused, 8, 10, true, 128, 0),
    SAD(R.drawable.mascot_sad, 10, 9, true, 128, 0),
    ANGRY(R.drawable.mascot_angry, 8, 10, true, 128, 0),
    WINKING(R.drawable.mascot_winking, 10, 10, true, 128, 4),
    IN_LOVE(R.drawable.mascot_in_love, 10, 10, true, 128, 0),
    SLEEPY(R.drawable.mascot_sleepy, 12, 7, true, 128, 0),
    IDLE(R.drawable.mascot_idle, 12, 10, true, 160, 0),
    THUMBS_UP(R.drawable.mascot_thumbs_up, 12, 12, true, 160, 0),
    POINTING(R.drawable.mascot_pointing, 8, 10, true, 160, 0),
    WAVING(R.drawable.mascot_waving, 8, 12, true, 160, 0),
    THINKING(R.drawable.mascot_thinking, 12, 8, true, 160, 0),
    CELEBRATING(R.drawable.mascot_celebrating, 8, 12, true, 160, 0),
    DANCING(R.drawable.mascot_dancing, 8, 10, true, 160, 0),
    CHALLENGING(R.drawable.mascot_challenging, 10, 8, true, 160, 0),
    SMILING(R.drawable.mascot_smiling, 10, 8, true, 160, 0),
    WALKING(R.drawable.mascot_walking, 8, 12, true, 160, 0),
    RUNNING(R.drawable.mascot_running, 8, 16, true, 160, 0),
    JUMPING(R.drawable.mascot_jumping, 12, 14, false, 160, 6),
    FALLING(R.drawable.mascot_falling, 10, 12, false, 160, 9),
    GETTING_UP(R.drawable.mascot_getting_up, 10, 11, false, 160, 9),
    SLAPPING(R.drawable.mascot_slapping, 10, 16, false, 160, 5),
    PARTY_DANCING(R.drawable.mascot_party_dancing, 12, 12, true, 160, 0),
    VICTORY(R.drawable.mascot_victory, 12, 12, true, 160, 0),
    POINTING_TALKING(R.drawable.mascot_pointing_talking, 10, 12, true, 160, 0),
    ENTRANCE(R.drawable.mascot_entrance, 14, 16, false, 160, 13),
    EXIT(R.drawable.mascot_exit, 14, 16, false, 160, 1),
    PRESENTING(R.drawable.mascot_presenting, 12, 10, true, 160, 0),
    EXPLAINING(R.drawable.mascot_explaining, 12, 10, true, 160, 0),
    SURPRISE(R.drawable.mascot_surprise, 10, 14, false, 160, 9),
    WOOHOO(R.drawable.mascot_woohoo, 10, 14, false, 160, 9),
    OOPS(R.drawable.mascot_oops, 10, 10, false, 160, 9),
    WHAT(R.drawable.mascot_what, 10, 12, false, 160, 9),
    LAUGHING(R.drawable.mascot_laughing, 8, 14, true, 160, 0),
    HOLDING_SIGN(R.drawable.mascot_holding_sign, 10, 10, true, 160, 0),
    HOLDING_TROPHY(R.drawable.mascot_holding_trophy, 12, 10, true, 160, 0),
    HOLDING_HEART(R.drawable.mascot_holding_heart, 10, 10, true, 160, 0),
    HOLDING_DIE(R.drawable.mascot_holding_die, 12, 12, true, 160, 0),
    FX_STARS(R.drawable.mascot_fx_stars, 8, 12, true, 64, 0),
    FX_HEARTS(R.drawable.mascot_fx_hearts, 8, 12, true, 64, 0),
    FX_CONFETTI(R.drawable.mascot_fx_confetti, 12, 12, true, 64, 0),
    FX_SPARKS(R.drawable.mascot_fx_sparks, 8, 12, true, 64, 0),
    FX_SMOKE(R.drawable.mascot_fx_smoke, 10, 14, false, 64, 5),
    ;

    val durationMillis: Long get() = frames * 1000L / fps
}

/** Drives the mascot. Hoist it, then call [play] from game events. Call on the main thread. */
@Stable
class MascotState(initial: MascotAnim = MascotAnim.IDLE) {
    var anim by mutableStateOf(initial)
        private set
    var frame by mutableIntStateOf(0)
        internal set
    internal var playId by mutableIntStateOf(0)
        private set
    internal var repeats: Int = if (initial.loop) 0 else 1
        private set
    private var next: MascotAnim? = if (initial.loop) null else MascotAnim.IDLE
    private var onEnd: (() -> Unit)? = null

    /**
     * Starts [anim] now, replacing whatever is playing.
     *
     * One-shots play once, then go to [then]; pass `then = null` to hold the last frame.
     * Loops run until the next call, unless [times] is above 0.
     */
    fun play(
        anim: MascotAnim,
        times: Int = if (anim.loop) 0 else 1,
        then: MascotAnim? = MascotAnim.IDLE,
        onEnd: (() -> Unit)? = null,
    ) {
        this.anim = anim
        this.frame = 0
        this.repeats = times
        this.next = then
        this.onEnd = onEnd
        playId++
    }

    internal fun finish() {
        val callback = onEnd
        val following = next
        onEnd = null
        if (following != null) play(following)
        callback?.invoke()
    }
}

@Composable
fun rememberMascotState(initial: MascotAnim = MascotAnim.IDLE): MascotState =
    remember { MascotState(initial) }

/**
 * Draws the mascot at the largest whole-number scale that fits, standing on the bottom edge.
 * [flip] mirrors him: every side-on state faces right.
 */
@Composable
fun Mascot(
    state: MascotState,
    modifier: Modifier = Modifier,
    flip: Boolean = false,
    contentDescription: String? = null,
) {
    val context = LocalContext.current
    val strips = remember(context) { HashMap<MascotAnim, ImageBitmap>() }
    val animationsOff = remember(context) {
        Settings.Global.getFloat(
            context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f,
        ) == 0f
    }

    LaunchedEffect(state, state.playId, animationsOff) {
        val anim = state.anim
        val total = state.repeats * anim.frames
        if (animationsOff) {
            state.frame = anim.poster
            if (total > 0) {
                delay(anim.durationMillis * state.repeats)
                state.finish()
            }
            return@LaunchedEffect
        }
        val start = withFrameNanos { it }
        while (true) {
            val index = withFrameNanos { ((it - start) * anim.fps / 1_000_000_000L).toInt() }
            if (total in 1..index) break
            state.frame = index % anim.frames
        }
        state.frame = anim.frames - 1
        state.finish()
    }

    val described =
        if (contentDescription == null) modifier
        else modifier.semantics { this.contentDescription = contentDescription }

    Canvas(described.aspectRatio(1f, matchHeightConstraintsFirst = false)) {
        val anim = state.anim
        val strip = strips.getOrPut(anim) { ImageBitmap.imageResource(context.resources, anim.res) }
        val zoom = (size.minDimension / anim.cell).toInt().coerceAtLeast(1)
        val side = anim.cell * zoom
        scale(scaleX = if (flip) -1f else 1f, scaleY = 1f) {
            drawImage(
                image = strip,
                srcOffset = IntOffset(state.frame.coerceIn(0, anim.frames - 1) * anim.cell, 0),
                srcSize = IntSize(anim.cell, anim.cell),
                dstOffset = IntOffset(((size.width - side) / 2f).toInt(), (size.height - side).toInt()),
                dstSize = IntSize(side, side),
                filterQuality = FilterQuality.None,
            )
        }
    }
}

/** Convenience for a fixed state: HUD avatars, effects, menus. */
@Composable
fun Mascot(
    anim: MascotAnim,
    modifier: Modifier = Modifier,
    flip: Boolean = false,
    contentDescription: String? = null,
) {
    val state = rememberMascotState(anim)
    LaunchedEffect(anim) { if (state.anim != anim) state.play(anim, then = null) }
    Mascot(state, modifier, flip, contentDescription)
}
