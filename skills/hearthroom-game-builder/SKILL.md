---
name: hearthroom-game-builder
description: Use when a card's rules should run in code, as a game card with a game core, Phaser or Three.js, components, asset hosting, game genres or promotion images, from an empty folder to review. A text RPG the model runs alone goes to hearthroom-play-engineer.
---

# Hearthroom Game Builder

Build a game card: a sandbox card where the game core owns the rules and the
state, the player and the model act through the same commands, and the screen
draws from that state. The output is a card folder that passes
`hearthroom game check` and plays on the trial card.

## Required references

Read `../../references/game-cards.md` first, and the platform facts under
"Game cards", "Card tools" and "Card contexts" in
`../../references/platform-facts.md`. Read
`../../references/engine-phaser.md` or `../../references/engine-three.md`
for the engine you choose. The CLI guide for the commands is
`https://cli.hearthroom.club/guides/games/`, and for components and sources
`https://cli.hearthroom.club/guides/sources/`. Each installed component's own
agent guide, named in its `component.json`, is the authority on its interface.

## Workflow

1. Settle with the author what the player decides, what changes because of
   it, how a round ends, and which moves the model makes. If none of that needs
   exact rules, stop and route to `hearthroom-play-engineer`.
2. Choose the engine (`dom`, `phaser`, `three`) and the hosting (media library
   or a public GitHub repository), then run `hearthroom game init <dir>`.
3. Write the state, commands and fallbacks in the game definition; give model
   moves to a context with a card tool that matches the command's schema. Add
   components with `hearthroom component search` and `add`: use `official/*` by
   default for the five stable core components (`game-core`, `engine-phaser`,
   `engine-three`, `engine-godot`, `multi-context-table`), `community/*` for
   all other functional components, and `community/<core>` only when a card
   needs core changes not yet promoted to `official`.
4. Draw the screen from state, with every control in the game's own HUD; a
   model step runs when the player acts, with no cost prompt. Set the card's
   model order with `model.prefer`.
5. Fill in the declaration: `engine`, `game.tags`, topic tags, promotion
   images; the character definition and opening still follow
   `hearthroom-card-author` and `hearthroom-opening-director`.
6. Run `hearthroom media manifest`, `hearthroom game check`, `hearthroom game test`,
   and `hearthroom game preview` (local 390×844 phone + 1440×900 desktop shots and
   console errors at zero credits; `--serve` for a URL) until clean, then push to the
   trial card and hand off to the author for spending, submitting and publishing.

## Checks

A move the player makes changes what happens next; the same command log
replays to the same hash; a reload in the middle of a turn neither loses nor
repeats a model step; the game loads from manifest keys only; draft, private and
public cards behave the same; nothing private sits in a public repository or a
command argument.

## Do not

- Do not let the model write the game state; it proposes commands.
- Do not edit files under `assets/components/`; update the component or wrap it
  in the card's own code.
- Do not lock both `official/<name>` and `community/<name>` for the same
  component in one card.
- Do not spend credits, push a public version or submit without the author.
