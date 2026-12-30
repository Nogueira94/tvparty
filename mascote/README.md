# Party Arcade mascot pack

- `android/res/drawable-nodpi/` – 46 strips, ready to copy into `app/src/main/res/`. Keep them in `nodpi`, or Android will rescale and blur them.
- `android/java/Mascote.kt` – Compose player. Change the package name and import your app's `R`.
- `sprites/strips/`, `sprites/frames/`, `sprites/manifest.json` – the same art for any other engine.
- `gerador/` – the Python source that draws every frame. Edit a pose, then run `python3 anims.py` (needs numpy, scipy, Pillow).

## Use in Compose

```kotlin
val mascote = rememberMascoteState(MascoteAnim.ENTRADA)

Mascote(state = mascote, modifier = Modifier.size(320.dp))

// from game events
mascote.play(MascoteAnim.UHUL)                                  // once, then PARADO
mascote.play(MascoteAnim.CAINDO, then = MascoteAnim.LEVANTANDO) // chain
mascote.play(MascoteAnim.COMEMORANDO_VITORIA, times = 3)        // loop 3x, then PARADO
mascote.play(MascoteAnim.SAIDA, then = null) { navController.popBackStack() }

// head-only avatar and effects
Mascote(MascoteAnim.FELIZ, Modifier.size(64.dp))
Mascote(MascoteAnim.FX_CONFETES, Modifier.size(96.dp))
```

He is drawn at the largest whole-number scale that fits the given size, standing on its bottom edge. Walking, running, `ENTRADA` and `SAIDA` are animated in place: move the composable with `Modifier.offset`. For `ENTRADA`, slide him in over the first 500 ms (8 of 14 frames); the rest is the skid and wave. For `SAIDA`, start moving after 375 ms.
