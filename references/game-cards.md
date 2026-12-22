# Game cards

This reference owns game cards: cards whose rules run in code, with a game core
holding the state and the model taking part through commands. A text RPG the
model runs alone in its replies belongs to `play-engine-design.md` instead.
Numbers and platform behaviour are under "Game cards" in `platform-facts.md`;
the commands are in `https://cli.hearthroom.club/guides/games/`.

## When code should own the game

Choose a game card when the player needs rules that hold exactly: a board, a
map, cards in a hand, a timer, a score that must not drift on rewind. The model
cannot keep those straight across a long conversation, and a rewind or a
regenerated reply would change them. If the fun is in the prose and a few
numbers, a play-engine card with card variables is lighter and costs nothing
extra per turn.

Any card, classic or sandbox, can be submitted as a game, and the reviewer
decides by ordinary judgment whether it is one; there is no written definition
to design against. This reference covers the sandbox card whose rules run in code.

## Who owns what

- The game core owns the state. It is plain JSON, changed only by commands
  through `game.dispatch`; the screen reads `game.state` and events.
- A player's tap and a model's move are the same command, checked against the
  same schema. The model proposes through a card tool whose schema is the
  command's schema; a proposal that fails validation is repaired or replaced by
  the command's rule-based fallback, never applied as is.
- Commands are deterministic: no clock, no `Math.random`, only `ctx.rng`. The
  same seed and command log must give the same state, which is what replay,
  restore and `hearthroom game test` rely on.
- Keep values the model must not see out of command arguments: the replay record
  travels in every context call's `vars`, which the model reads and pays for.

## One step, one tool

Give each decision the model makes its own card tool, holding only the fields
that decision needs, all of them in `required`, with
`additionalProperties: false` on every object. One tool that covers every phase
leaves the model to work out which fields apply now, and a tool call whose
arguments fail the schema is still charged. Where the model may pass or stay
silent, make that a value it writes, not a field it leaves out:

```json
{
  "name": "cast_vote",
  "description": "Vote for one seat, or abstain, and say one line to the table.",
  "schema": {
    "type": "object",
    "properties": {
      "target": {"type": "string", "enum": ["seat_1", "seat_2", "seat_3", "abstain"]},
      "speech": {"type": "string", "description": "Said aloud to every seat. Empty string to say nothing."}
    },
    "required": ["target", "speech"],
    "additionalProperties": false
  }
}
```

Keep one text field per audience in a step: with two of similar meaning, such
as `say` and `speech`, the model puts the line in the wrong one. A private line
belongs only in a step where that seat can really speak in private.

Models tend to fill fields in the order they read them, and the platform does
not keep yours: storing a card sorts the keys of every object, nested ones too,
by name length and then alphabetically. Array order, such as `required`, stays.
Give what should be decided or said first a short name and private notes a
longer one: `speech` before `privateNote`, not `note` before `speech`. With the
note first, a model sometimes writes the whole speech into it. A folder from
`card pull` does not show the stored order, so judge it by the names.

This narrows the format, not the play: rules and situation stay in the prompt.
Schemas are fixed when the card is pushed, so the core still checks what
changes during a game, such as whether that seat is still in play. List every
step tool in the context's `tools` and choose one per `run` with `tool`; what
that does to the cached prefix on each line is under "Card contexts" in
`platform-facts.md`. When an update replaces a tool, keep accepting the old
one's answer, because a call sent before the update can finish after it.

## Where the model sits

A context step is the default for model moves: it has an idempotency key and a
result the core reconciles after a dropped connection. A main-chat step puts the
move in the visible chat without a key, so the core only confirms it afterwards
and never resends it; with a card tool it is refused while Agent mode is on and
always on a world card (give world cards context steps only). `narrate` is for
text that changes nothing. Sub-contexts default to `voice: "dialogue"` for
spoken lines without altering JSON/tool args (`"narrative"` prose, `"none"` raw).

## Cost

A model step runs when the player acts: call `game.turn.run(steps)` directly,
with no estimate, cap or confirmation before it. The platform charges what the
calls actually use, checks the balance itself and shows settled charges in the
card's operation history. During play, show no credit numbers and label
nothing free; when the balance is short, say so in the game's own screen. An
unknown charge is unknown, not zero. The game core's agent guide has the exact
events for each outcome; draw them in the game's own screen, in the card's
language.

## Which model plays

`model.prefer` in `card.json` lists 1–5 model IDs or series names, taken from
`hearthroom models --author`, in order; the first available one is the default
for the chat and for every context without its own `model.prefer`. Name models
or series only, never a provider or lane. Pick the order for what the game
needs: a short rules game often plays well on a cheap model. The player can
switch from the game's control bar without leaving it, and that choice wins
over the card's order. A tool is required only for a call that sends one, so
give a step a card tool only when it needs one and models without tool support
stay playable.

## Saves and restoring

The game core uses most of the card's `sdk.save` keys, so keep the author's own
saved values small. A restore uses a snapshot whose conversation position still
matches, then a replay from context history, and otherwise reports that no save
was found; then ask the player whether to start over rather than guessing.
After a conversation switch the stage has been closed and the adapter unmounted,
so the launch rule needs a way back into the game that reopens the stage and
mounts again from the restored state.

## The screen

`dom` suits boards, cards and menus; `engine-phaser.md` covers 2D scenes and
`engine-three.md` 3D. Build the scene from `game.state` and redraw it whole on
`rebuild`; turn input into commands. Test at phone width first: the full stage
covers the chat page's own controls, so the game's HUD carries every control
the player needs. With `cardFormat: "tavern"` a rule's `<style>` is scoped to
the message layer, so create the game's styles from its script.

## Files, components and hosting

Every asset is reached through its manifest key (`game.assets.url(key)`), never
a hard-coded address, so the same code works under both hostings. Run
`hearthroom media manifest` after adding or changing a file. Keep your own code
outside `assets/components/`: installed components are verified against the
lock, and edits there fail `component verify` and are lost on `component update`.
Read each component's agent guide (named in its `component.json`) before using
its interface.

Pick `official/*` by default for the five stable core components (`game-core`,
`engine-phaser`, `engine-three`, `engine-godot`, `multi-context-table`) and
`community/*` for all other components (UI kits, input, HUD, judges, narrators,
audio, templates). The five core components share one SemVer line across both
sources: switch a core component to `community/<core>` only when you need
changes not yet promoted to `official`, and never lock both `official/<name>`
and `community/<name>` in the same card. When a component is missing or needs a
fix, submit a pull request to `hearthroom/components-community` following its
`AGENTS.md` and `CONTRIBUTING.md`.

Choose the hosting with the author. The media library keeps everything with the
card and counts toward the library's storage. GitHub hosting costs no library
space, but the repository is public, so the Lorebook, display rules and
prompts stay out of it, and the game's files disappear with the repository.
Bundle each script entry into one file under GitHub hosting. Start Web Workers
from a `blob:` URL under library hosting, and load images used as textures with
`crossOrigin = "anonymous"`.

## Before review

- `hearthroom game check`, `hearthroom game test` (same hash twice) and `hearthroom game preview`
  (local 390×844 phone & 1440×900 desktop shots, zero console/asset errors, synthetic SDK, 0 credits) pass.
- The game was played on the trial card in a real browser, at phone and desktop
  width, including a model step, a reload in the middle of a turn and a
  conversation switch. Draft, private and public cards load the same way; a
  difference among them is a bug.
- `game.tags` names what the game is, most important first; topic tags still
  apply. Promotion images show play, not the cover again.
- Spending credits, pushing, submitting and publishing are the author's call.
