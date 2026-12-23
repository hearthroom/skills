# Three.js for game cards

Read this when a game card draws a 3D scene with the Three.js adapter
(`official/engine-three`, Three.js r187 bundled with the adapter into one
module, the stable core default; `community/engine-three` tracks the same SemVer
line for faster iteration—never lock both in one card). The adapter's agent
guide has the interface, budgets and a playable template; this page is what to
keep in mind around it. Submit adapter fixes or enhancements as pull requests
to `hearthroom/components-community`. `game-cards.md` owns the game card itself.

## When Three.js fits

A board, a map or a small scene seen in 3D, built from geometry and image
textures. Model files are out of reach for now: the media library does not
accept them, and loaders that unpack embedded textures fetch `blob:` URLs the
sandbox blocks. If the game needs characters or props as models, use 2D
sprites or textured planes instead.

## What the adapter already settles

`WebGLRenderer` only (the WebGPU renderer is still experimental), a device
pixel ratio of at most 2, the update loop, pointer picking turned into
commands, pausing on a hidden page and on a lost WebGL context with a rebuild
when it returns, and disposal of geometry, materials, textures and the renderer
on `stage:close` and `dispose`.
After `stage:close` nothing is left to tap: show a way back in, for example with `community/game-barrier`.

## Writing the scene

- Build meshes from `game.state` and redraw them whole on `rebuild`; events
  only animate.
- Load textures with `TextureLoader` from `game.assets.url(key)` and
  `crossOrigin = "anonymous"`; without it a texture from another origin
  cannot be used.
- Decode audio with the adapter's `ctx.audio(key)`, which reuses the bytes the
  core already preloaded; resume the audio context from the player's tap.
- Check `ctx.active()` after anything asynchronous: the stage may have closed
  while a texture loaded.
- Keep the draw-call and triangle counts within the adapter guide's budget and
  read `renderer.info.render` on a phone; merge static detail into one mesh.
- Offer keyboard and tap controls, keep north up unless turning the camera is
  part of play, and honour reduced motion.

## Checking

Play it on the trial card on a phone and a desktop, in both hostings if the
author may switch, with a slow network so texture groups fall back one by one.
Hide the tab, reload in the middle of a turn, switch conversations and come
back. `hearthroom game test` replays the same commands without a renderer and
must reach the same final hash.
