package com.partyarcade.mascote // TODO: change to your package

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
enum class MascoteAnim(
    @DrawableRes val res: Int,
    val frames: Int,
    val fps: Int,
    val loop: Boolean,
    val cell: Int,
    val poster: Int,
) {
    FELIZ(R.drawable.mascote_feliz, 12, 10, true, 128, 0),
    EMPOLGADO(R.drawable.mascote_empolgado, 8, 10, true, 128, 0),
    SURPRESO(R.drawable.mascote_surpreso, 8, 10, true, 128, 0),
    PENSATIVO(R.drawable.mascote_pensativo, 8, 10, true, 128, 0),
    CONFUSO(R.drawable.mascote_confuso, 8, 10, true, 128, 0),
    TRISTE(R.drawable.mascote_triste, 10, 9, true, 128, 0),
    BRAVO(R.drawable.mascote_bravo, 8, 10, true, 128, 0),
    PISCANDO(R.drawable.mascote_piscando, 10, 10, true, 128, 4),
    APAIXONADO(R.drawable.mascote_apaixonado, 10, 10, true, 128, 0),
    COM_SONO(R.drawable.mascote_com_sono, 12, 7, true, 128, 0),
    PARADO(R.drawable.mascote_parado, 12, 10, true, 160, 0),
    JOINHA(R.drawable.mascote_joinha, 12, 12, true, 160, 0),
    APONTANDO(R.drawable.mascote_apontando, 8, 10, true, 160, 0),
    ACENANDO(R.drawable.mascote_acenando, 8, 12, true, 160, 0),
    PENSANDO(R.drawable.mascote_pensando, 12, 8, true, 160, 0),
    COMEMORANDO(R.drawable.mascote_comemorando, 8, 12, true, 160, 0),
    DANCANDO(R.drawable.mascote_dancando, 8, 10, true, 160, 0),
    DESAFIANDO(R.drawable.mascote_desafiando, 10, 8, true, 160, 0),
    SORRINDO(R.drawable.mascote_sorrindo, 10, 8, true, 160, 0),
    ANDANDO(R.drawable.mascote_andando, 8, 12, true, 160, 0),
    CORRENDO(R.drawable.mascote_correndo, 8, 16, true, 160, 0),
    PULANDO(R.drawable.mascote_pulando, 12, 14, false, 160, 6),
    CAINDO(R.drawable.mascote_caindo, 10, 12, false, 160, 9),
    LEVANTANDO(R.drawable.mascote_levantando, 10, 11, false, 160, 9),
    DANDO_UM_TAPA(R.drawable.mascote_dando_um_tapa, 10, 16, false, 160, 5),
    DANCANDO_FESTA(R.drawable.mascote_dancando_festa, 12, 12, true, 160, 0),
    COMEMORANDO_VITORIA(R.drawable.mascote_comemorando_vitoria, 12, 12, true, 160, 0),
    APONTANDO_FALA(R.drawable.mascote_apontando_fala, 10, 12, true, 160, 0),
    ENTRADA(R.drawable.mascote_entrada, 14, 16, false, 160, 13),
    SAIDA(R.drawable.mascote_saida, 14, 16, false, 160, 1),
    APRESENTANDO(R.drawable.mascote_apresentando, 12, 10, true, 160, 0),
    EXPLICANDO(R.drawable.mascote_explicando, 12, 10, true, 160, 0),
    SURPRESA(R.drawable.mascote_surpresa, 10, 14, false, 160, 9),
    UHUL(R.drawable.mascote_uhul, 10, 14, false, 160, 9),
    OPS(R.drawable.mascote_ops, 10, 10, false, 160, 9),
    QUE(R.drawable.mascote_que, 10, 12, false, 160, 9),
    HAHAHA(R.drawable.mascote_hahaha, 8, 14, true, 160, 0),
    SEGURANDO_PLACA(R.drawable.mascote_segurando_placa, 10, 10, true, 160, 0),
    SEGURANDO_TROFEU(R.drawable.mascote_segurando_trofeu, 12, 10, true, 160, 0),
    SEGURANDO_CORACAO(R.drawable.mascote_segurando_coracao, 10, 10, true, 160, 0),
    SEGURANDO_DADO(R.drawable.mascote_segurando_dado, 12, 12, true, 160, 0),
    FX_ESTRELAS(R.drawable.mascote_fx_estrelas, 8, 12, true, 64, 0),
    FX_CORACOES(R.drawable.mascote_fx_coracoes, 8, 12, true, 64, 0),
    FX_CONFETES(R.drawable.mascote_fx_confetes, 12, 12, true, 64, 0),
    FX_FAISCAS(R.drawable.mascote_fx_faiscas, 8, 12, true, 64, 0),
    FX_FUMACA(R.drawable.mascote_fx_fumaca, 10, 14, false, 64, 5),
    ;

    val durationMillis: Long get() = frames * 1000L / fps
}

/** Drives the mascot. Hoist it, then call [play] from game events. Call on the main thread. */
@Stable
class MascoteState(initial: MascoteAnim = MascoteAnim.PARADO) {
    var anim by mutableStateOf(initial)
        private set
    var frame by mutableIntStateOf(0)
        internal set
    internal var playId by mutableIntStateOf(0)
        private set
    internal var repeats: Int = if (initial.loop) 0 else 1
        private set
    private var next: MascoteAnim? = if (initial.loop) null else MascoteAnim.PARADO
    private var onEnd: (() -> Unit)? = null

    /**
     * Starts [anim] now, replacing whatever is playing.
     *
     * One-shots play once, then go to [then]; pass `then = null` to hold the last frame.
     * Loops run until the next call, unless [times] is above 0.
     */
    fun play(
        anim: MascoteAnim,
        times: Int = if (anim.loop) 0 else 1,
        then: MascoteAnim? = MascoteAnim.PARADO,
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
fun rememberMascoteState(initial: MascoteAnim = MascoteAnim.PARADO): MascoteState =
    remember { MascoteState(initial) }

/**
 * Draws the mascot at the largest whole-number scale that fits, standing on the bottom edge.
 * [flip] mirrors him: every side-on state faces right.
 */
@Composable
fun Mascote(
    state: MascoteState,
    modifier: Modifier = Modifier,
    flip: Boolean = false,
    contentDescription: String? = null,
) {
    val context = LocalContext.current
    val strips = remember(context) { HashMap<MascoteAnim, ImageBitmap>() }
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
fun Mascote(
    anim: MascoteAnim,
    modifier: Modifier = Modifier,
    flip: Boolean = false,
    contentDescription: String? = null,
) {
    val state = rememberMascoteState(anim)
    LaunchedEffect(anim) { if (state.anim != anim) state.play(anim, then = null) }
    Mascote(state, modifier, flip, contentDescription)
}
