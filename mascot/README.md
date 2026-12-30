# TV Party Games mascot pack

- `android/res/drawable-nodpi/` – 46 strips, ready to copy into `app/src/main/res/`. Keep them in `nodpi`, or Android will rescale and blur them.
- `android/java/Mascot.kt` – Compose player. Change the package name and import your app's `R`.
- `sprites/strips/`, `sprites/frames/`, `sprites/manifest.json` – the same art for any other engine.
- `generator/` – the Python source that draws every frame. Edit a pose, then run `python3 anims.py` (needs numpy, scipy, Pillow).

## Use in Compose

```kotlin
val mascot = rememberMascotState(MascotAnim.ENTRANCE)

Mascot(state = mascot, modifier = Modifier.size(320.dp))

// from game events
mascot.play(MascotAnim.WOOHOO)                                  // once, then IDLE
mascot.play(MascotAnim.FALLING, then = MascotAnim.GETTING_UP) // chain
mascot.play(MascotAnim.VICTORY, times = 3)        // loop 3x, then IDLE
mascot.play(MascotAnim.EXIT, then = null) { navController.popBackStack() }

// head-only avatar and effects
Mascot(MascotAnim.HAPPY, Modifier.size(64.dp))
Mascot(MascotAnim.FX_CONFETTI, Modifier.size(96.dp))
```

He is drawn at the largest whole-number scale that fits the given size, standing on its bottom edge. Walking, running, `ENTRANCE` and `EXIT` are animated in place: move the composable with `Modifier.offset`. For `ENTRANCE`, slide him in over the first 500 ms (8 of 14 frames); the rest is the skid and wave. For `EXIT`, start moving after 375 ms.
