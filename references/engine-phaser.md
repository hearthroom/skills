# Phaser for game cards

Read this when a game card draws a 2D scene with the Phaser adapter
(`official/engine-phaser`, Phaser 4.3, the stable core default; `community/engine-phaser`
tracks the same SemVer line for faster iteration—never lock both in one card).
The adapter's agent guide has the interface and a playable template; this page
is what to keep in mind around it. Submit adapter fixes or enhancements as pull
requests to `hearthroom/components-community`. `game-cards.md` owns the game
card itself.

## When Phaser fits

Sprites, tile maps, tweens, particles and pointer play on a 2D board. A board
of buttons, cards or text reads better as plain web page elements (`--engine
dom`), which also costs the player no engine download.

## What the adapter already settles

It mounts on the full stage, resizes with the stage (`Scale.RESIZE`), turns off
the banner and gamepad input, loads images through image elements with
`crossOrigin = "anonymous"`, pauses on a hidden page, unlocks audio on the
first tap and unmounts on `stage:close` and `dispose`. Leave those settings in
place: image elements are what lets image requests go straight to GitHub under
GitHub hosting, and anonymous cross-origin loading keeps the canvas usable.
After `stage:close` nothing is left to tap: show a way back in, for example with `community/game-barrier`.

## Writing the scene

- Create objects from `game.state` and treat `onEvents` as animation only; the
  next `rebuild` redraws everything from state, so nothing the player can see
  may live only in the scene.
- A tap or collision becomes `ctx.dispatch(name, args)`. A rejected command is
  feedback for the player, not a state change to patch in the scene.
- Queue every file with `ctx.load(key)` using asset-manifest keys. Phaser loads
  audio, JSON and atlases with XHR, which is proxied under GitHub hosting, so an
  atlas description must not point at its image by a relative path; load the
  image by its own key.
- Lay the HUD out from the space the stage gives, not fixed pixels, so it
  does not cover the board on a narrow phone.
- Keep cosmetic motion out of the game state, and keep the core's command log
  free of frame-by-frame input: dispatch the decision, not every pointer move.

## Checking

Play it on the trial card at phone and desktop width, hide and show the tab
mid-animation, reload in the middle of a turn, and switch conversations and come
back. `hearthroom game test` replays the same commands without the scene; the
final hash must match what the browser reached.
