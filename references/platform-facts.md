# Hearthroom platform facts

Every platform claim in this toolkit comes from this page, the Stage API
([Chat pages](#chat-pages)) or a contract they link to. If a fact is absent from those references, say "not documented".
See also [author recall details](cli-workflow.md#author-lorebook-recall-details). The community
site's card authoring guide (`https://sukisuki.ai/en/guide.md`, the Markdown of
`/guide`; `/guide.md` and `/<locale>/guide.md` for other languages) and the CLI manual
(`https://cli.hearthroom.club/llms-full.txt`) are the primary sources.

## Where these facts come from

The [public Hearthroom sandbox contract](https://github.com/hearthroom/hearthroom/blob/main/web/public/contracts/sandbox-contract.json)
describes the pinned Stage version. This toolkit keeps a copy in
`scripts/sandbox-contract.json`. Names in its `unreleased` list, such as
multiplayer rooms (`sdk.room`), are not open yet: do not build a card on them or
promise them to players. For author-facing details, use the contract,
the card authoring guide and the CLI manual. Report uncovered behavior as
undocumented. Use `hearthroom card check` and `hearthroom card preview` to
confirm a specific card. Host replies and shell previews follow different
rendering paths. The deployed preview is the evidence for what players see
today, and authors should use the documented nodes and classes.

## What Hearthroom is

Hearthroom is an open community for AI character cards. A card's content is
stored and played by a connected card provider; the community site lists,
reviews and plays cards. Authors and AI agents work on a card as a folder of
plain files with the `hearthroom` command-line client. There is no tool-protocol
server: everything an agent needs is a shell command with `--json` output.

## Chat presets

[Hearthroom chat presets](preset-authoring.md) covers the document format,
platform slots, SillyTavern import, CLI editing and Preset Library sharing.

## Card tools

A card tool makes the AI answer with checked arguments the card's script can act
on. How to declare one, ask for it and read the result: Stage API topic `tools`
([where to read it](#chat-pages)). What the CLI and the model add:

- `card.json` declares `tools:[{name,description,schema}]`. Omit the field to keep
  the stored declaration; `[]` clears it. Push, pull and local checks keep it for
  owned and trial cards. Definitions are readable only by the author.
- `unknown` in the model's `capabilities` means nobody measured the selected line
  and thinking setting; it does not mean unsupported. The server never switches
  model or supplier silently.
- There is no execution loop and no tool result sent back to the model. The card
  carries out its own decision and puts the outcome into the next message.
- A reply that holds only a tool call counts as one AI message. The page folds its
  empty bubble and keeps the menu of the row.
- `hearthroom play ./my-card -m "Choose a move." --tool report_turn --agent off --allow-spend --json`
  tries one turn. An invalid result is charged like any other: the tokens were used.

## Card contexts

A context is a separate model conversation a card declares next to the chat itself
(`main`), for a part of the card that must reason only from what it is given or must
answer in its own format. Stage API topics ([where to read them](#chat-pages)):
`contexts` for declaring and running them, `context-models` for the model, estimates
and batches, `channel` for one event stream that several seats read. Only sandbox
pages have `sdk.context`.

This section holds what those topics leave out.

**Declaring.** `contexts/<id>.json` plus a preset file beside it; the CLI sends the preset document, never a path, and pushes it with the card version. `id` is 1–64 ASCII letters, digits, `_` or `-` and not `main`; `name` is the tab title the player sees (1–100 characters, best under 16); a card declares at most 32 contexts. The card folder guide (`https://cli.hearthroom.club/llms-full.txt`, "contexts/ and named Lorebooks") has the field table. In short: `preset` (required), `tools`, `worldbooks`, `playerLore` (`deny`/`allow`), `history`, `assembly`, `include`, `stream`, `model.family`, `model.prefer` (1–5 `modelId` or series names from `hearthroom models --author`, never provider lanes; card-level `card.json` `model.prefer` sets the card default for main chat and inheriting contexts, while context-level `model.prefer` overrides only that context; a player's host-panel choice overrides all following contexts while preserving explicit per-context `sdk.context.setModel` choices; tool capability is enforced only when a call actually carries tools), `playerPersona`, `input` (a JSON Schema in the card tools subset, up to 64 KiB, with cost caps: at most 1,024 regular-expression instructions in total, 32 non-string `enum`/`const` values, 1,024 string `enum` values, and schema nodes plus `required` keys within min(256, 768 ÷ `maxBytes` in KiB), so 48 at 16 KiB and 12 at 64 KiB; anything over is rejected at push), `contextBudget`, `maxOutputTokens`, `maxChargePerCall`, `thinking`, `voice`, `visible`. `thinking: "off"` runs without thinking on models that can turn it off (faster, the whole `maxOutputTokens` goes to the reply); a model that decides for itself keeps thinking and gets room on top of `maxOutputTokens`, and a context with tools keeps the default unless forced tool calls were measured with thinking off; `default` or omitted keeps the model's setting. `voice` picks the platform-owned voice guide injected into the cache-stable pre-history prefix (counted in preflight/quotes, never stored in presets or pulled files; put `{{voiceSlot}}` in the preset to choose placement, or omit it for the default pre-history slot; expands empty for `"none"` or when the preset declares `{{writingStyleSlot}}`): `"dialogue"` (default when omitted) for natural spoken lines/quips/verdicts without altering JSON or tool parameters, `"narrative"` to reuse `main`'s default writing guide, or `"none"` for pure compute/JSON with zero voice tokens. The preset is a complete copy of the custom preset feature, the same document with the same node placement (insertion by depth inside the history is not supported, as in a custom preset): the history marker is where the context's history goes and the new input sits at the latest-message position after it. Segments with per-call macros and `include` text are placed after the history, so keep what repeats at the top; the platform keeps a context's prefix cache stable only when it assembles the history. The platform adds its language rules and safety text, which cannot be removed, and by default restores the player's persona. `playerPersona: "omit"` leaves the persona out and keeps only the player's name; the safety text cannot be turned off. What the player's own settings add to `main` (response preferences, standing instructions, notebook, card values, custom system prompt) never enters a context; pass what a context needs as `vars`. Push rejects fixed material plus `maxOutputTokens` above the declared `contextBudget`, using `64000` for that check when the field is omitted. A declared `contextBudget` sets the seat budget when the player has no tier and caps any tier they select. Omit it to allow the full selected tier or the main-chat default when the player has no tier. Explicit `contextBudget: 0` is invalid. An omitted field stays omitted on save and readback. Previously saved values stay in effect until the author saves a new declaration. Push first runs the author-only `POST /open/v1/role/context-preflight` (`role.write`), which returns each context's compiled fixed-prefix size and provider-estimated credits before anything is written; the CLI never prices locally.

**Limits of what a context hides.** `visible: false` hides the tab's content and its
export; it is not secrecy. The card's own script reads the recorded outputs, and a
player with browser developer tools can too. Declarations, presets and Lorebook
entries cannot be read from the player's page, but prompt injection can try to draw
private material out of any model. Keep high-value private material out of a context
with `playerLore: "allow"`.

**Billing.** A context call is priced and settled like a main turn on the same model,
and an off-peak price fixed at admission applies to it. A forced tool call that writes text, picks the wrong tool or makes multiple calls ends `failed` (`forced_tool_missing`) and is charged for what the model used; an empty reply shares the player's daily free blank replies (`blankReply`); other outcomes follow `charged`. A call that is silent for
2 minutes is stopped. Compaction a context triggers is charged at the standard rate.

**Pacing.** A burst from many seats may wait its turn and still succeed. A steady,
abnormal rate pauses the conversation that caused it. Keep the last `seq` and read
with `afterSeq` when a call ends or the player acts instead of rereading on a timer.

**Workshop.** An author's DLC may declare contexts bound to its own Lorebook entries
and card tools; a player extension may not. A DLC context runs only while that DLC is
enabled in the conversation.

## Vocabulary

Use the community's words. Keep the wire names only when telling an agent what
to read in `--json` output.

| Say | Wire name | Meaning |
|---|---|---|
| card | role, `roleId` | one character card |
| definition | `roleDetailDesc` | who the character is, how they speak, the world's rules; private. The site's guide calls it the "Persona" |
| summary | `roleDesc` | one-line public description on the board tile, the search results and under the title on the card page (clamped to three lines there) |
| introduction | `roleReadme` | Markdown shown on the public card page before a chat starts: the card's store page: story, system, characters and contents with screenshots and art (how to write it: `profile-packaging.md`, Introduction). The page renders Markdown only (inline HTML shows as text), loads only `https` images, and shifts headings down so `#` sits under the card name. Never sent to the model. Without one, a summary over about 120 characters is shown in its place |
| opening | `roleWelcome` | the first message of a conversation. Display rules apply to it like any AI message, so it can be anything from text to a full first screen. The author asset's `openingMode` (also in `rules.json`) picks how a chat opens: `greeting` (this message; a tapped suggested first line fills the input) or `page` (the opening page and the choices; a tapped choice is sent as the first line, and this may be empty). Omitted keeps the stored value; new cards default to `greeting`, AI Fengyue and RiliAI imports to `page`. Older cards with suggested first lines or an opening page may also leave it empty |
| alternate openings | `welcomeAlternates` | other first messages the player can pick; no fixed item-count limit; blank entries are omitted |
| suggested first lines | `prologue` | player-side first lines offered as choices; never the character's first message. Tapping one fills the input or sends it, per `openingMode` (see opening) |
| opening page | author asset `openingPage`, `opening.html` | HTML (styles, scripts, handlers) shown at the top of every new chat, above the opening, in its own sandboxed frame on a light background; visible to the player, never sent to the model. Its buttons call `hearthroom.fill(text)` or `hearthroom.send(text)` (sent only right after the player clicks; otherwise filled); text it copies to the clipboard is filled too. At most 100,000,000 UTF-8 bytes (100 MB) for cards and trial cards, or 524,288 bytes (512 KiB) for Workshop extensions, measured after `assets/` paths become URLs and separate from `card.css`'s limit: the site editor will not save a bigger page and a push is refused with reason `openingPage`. Keep the page itself small by putting images and scripts in the media library and loading them by URL |
| example conversations | `talkExample` | `{roleType: user|ai, content}` pairs |
| custom instructions | `customInstructions` | the site editor's 額外指示 ("a reminder attached at the end of every turn"). Per the provider's prompt code it is a system message after the history, followed only by the platform's short format guard (cache-stable policy) and the `[Response preferences]` block (which carries any `responseDefaults` notes), then, under the ordinary policy only, the output contract, prefixed `[Content scope]` / `[內容範圍]`; a non-empty value replaces the platform's default content-scope block (which, in Chinese, frames the story as mature literary writing with romance and physical intimacy). A player's own text in their persona's Advanced field replaces the card's. The entire content-scope block (both the card's `customInstructions` and the player's persona custom instructions) is omitted when a custom preset is bound (including in Agent mode and world mode, where the preset owns content scope; see `preset-authoring.md`), and even without a custom preset it is omitted at the strictest safety level, on review requests, and on models whose behavior skips content scope |
| output contract | `roleOutputContract` | format the reply must follow. Per the provider's prompt code it is sent under a `[Role Reply Format Template]` header saying platform format rules win over it; with the ordinary history policy it sits after the history (near generation, and before a custom preset's post-history entries), but with the cache-stable policy it moves into the stable prefix before the history, far from generation, which the provider uses once the history holds a recalled entry or a summary (Lorebook). Without a custom preset, `customInstructions` stays after the history (`instruction-guardrails.md`). A near-generation guard also tells the model to keep the latest reply's visible shape, so a format change takes hold in new conversations (they copy the opening and example conversations, which must use the new format) and is pulled back toward the old shape in existing ones |
| Lorebook, entry | worldbook, entries | keyword-triggered background knowledge |
| card styles and display rules | author asset, `card.css`, `rules.json` | base stylesheet and find/replace rules that turn reply text into layout, status bars, buttons |
| function bar | `mountTrigger` | content pinned above the message list; visible to the player, never sent to the model. It is rendered once when the page loads from its own text (rules run over that text, never over a reply). A `<script>` written in the bar's text is dropped when the shell renders the bar itself (previews, the offline harness) and run once after mount when the play page's host renders it; an `<img onerror>` boot in it runs on both; put scripts in a rule, not in the bar. Anything in it that must change with the conversation is changed by a rule script |
| chat page | `pageMode` | `sandbox` (default for new cards) or `classic`; `immersive` exists as a legacy value |
| trial card | trial card | private, auto-expiring copy the CLI pushes to by default |
| player | user | the person chatting |

## The card folder (formatVersion 1)

```
my-card/
  card.json          manifest: name, summary, tags, type, sex, playerName, nickname,
                     language, outputContract, customInstructions, talkExample,
                     prologue, cardMeta, responseDefaults, tools, coverSensitive, coverAlternate, media.portrait,
                     media.background, media.backgroundLandscape, media.share,
                     media.folder
  definition.md      the definition
  intro.md           the introduction (CLI 0.8.4 and later); missing = left as is,
                     empty = cleared. Not README.md, which stays private
  opening.html       the opening page; its `assets/` paths upload like a rule's
  welcome.md         the opening
  openings/alt-NN.md alternate openings, file-name order
  lorebook.json      { name, entries: [ … ] }
  rules.json         { rules: [{id,name,find,replace,enabled,targets?,cssDialect?}], mountTrigger, mountLayer, pageMode, cardFormat, cardCssDialect?, sharedState }
  card.css           raw CSS for the whole card; no <style> wrapper
  variables.json     card variables: { convention, data }; see Card variables
  variables.md       what the variables mean and what usually changes them, for the model
  panel.hbs          the variables panel skin
  assets/            media referenced by relative path; uploaded on push
  README.md          notes; never sent to the provider
  .hearthroom/state.json   sync state written by the CLI
```

On push, `rules.json`, `card.css` and `opening.html` follow one rule, and any one of them is
enough (CLI 0.13.46 and later). A file the folder never had stays as it is on the site; an
empty file, or one removed after this folder pushed or pulled it, is cleared there. Clearing
`rules.json` also resets `mountTrigger`, `mountLayer`, `pageMode` and `cardFormat`. The push
says what it kept and cleared, `card push --dry-run` lists what would be cleared, and
`card check` lists what it can tell from the folder alone; restore the file to keep it. When
the site's rules must be kept and cannot be read, the push stops before saving; push again
later. With an older CLI, always keep `rules.json` next to the other two: without it, a push
of `card.css` clears the site's rules, and `opening.html` is not sent.

`type` is one of `companion`, `story`, `game`, `generator`. `playerName` is what
the card calls the player; placeholder values such as 你 / user / you / player
are ignored and the player's own name or a language default is used instead.
`nickname` is what `{{char}}` expands to when it differs from `name`. For an owned card tagged R18G or Hardcore, `card.json` can enable `coverSensitive` (blur) or `coverAlternate`. An omitted setting stays as saved. Removing the qualifying tag turns both off and keeps the image in the draft. Reviewer marks are independent.
For `media.alternateCover`, use a portrait JPG, PNG or WebP up to 5 MiB without sensitive imagery under `cover-alternate/`. The CLI uploads it privately and `card pull --download` retrieves it. Once approved, rankings, search and home show it with a reveal action where space permits. Link previews use its landscape rendering. Until approval, these listings blur the cover and link previews use the site default.

- Public publication (`card submit`, updating a published card, or restoring `public` visibility) requires at least one platform preset category or play-style tag in `card.json` `tags`; custom free-form tags remain optional and do not count toward this requirement. Draft saves, trial cards, `private` cards, and `unlisted` link sharing do not require a preset tag. Run `hearthroom tags --preset --lang <language>` (or `GET /v1/tags/catalog` on the community site) and add a preset tag's display name from `names`—preferring the card's `language`, not the URL `key`—before pushing and submitting. Submitting also stores a compressed review copy of the card. It must stay under 1.5 MB (`card_too_large_for_review`). The opening HTML is stored separately and does not count toward that limit.

`responseDefaults` (CLI 0.6.0) sets the card's defaults for the player's
Response preferences; an axis left out starts the player on the platform
default.

| Key | Values (platform default first) |
|---|---|
| `agency` | `protect` never writes the player's part; `coauthor` may write the player character's words, actions and decisions. The older `assist` and `lines` are read as `protect` and `coauthor` |
| `style` | `default` platform writing guide (dialogue carries the scene, narration does only its own job); `guided` a lighter guide that defers to the card's material; `card` no platform guide; `custom` with `customStyle` (at most 1000 characters). Older `vivid` values use `default` during play. |
| `perspective` | `card` follow the material, `first_user` narrate as the player character, `second_user`, `third_limited`, `third_omniscient`. Older `first_character` values use `card`. |
| `length` | `auto`; `recommended` 2 to 5 paragraphs, about 2500 characters; `target` with `lengthTarget`, one of 200, 300, 400, 500, 600, 800, 1000, 1200, 1500, 2000, 2500, 3000, 4000, 5000, 7000, 10000 characters |
| `pace` | `natural`; `linger`; `advance` |
| `agencyNote`, `styleNote`, `perspectiveNote`, `lengthNote`, `paceNote` | one line, at most 200 characters, refining that axis; it wins where it differs from the option |

How the player's choices combine with the card's:

- An axis the player has not touched uses the card's value.
- A player who picks a different option keeps their choice, and the card's
  note, custom style and length target for that axis stop applying.
- Picking the card's own option (or the platform default where the card
  set none) keeps all of them. A player's own note replaces only the card's
  note on that axis.
- A push reaches existing conversations from their next reply, on every
  axis the player has not moved off the card's option.
- `"responseDefaults": {}` clears the server copy; deleting the key from
  `card.json` leaves the server copy in place.

The notes are the latest text the card controls: they sit in the
`[Response preferences]` block after the history, after `customInstructions`.

Per the provider's prompt code, every conversation on this provider gets a
`[Roleplay]` preamble before the card ("keep the response inside the story;
follow the response preferences after the history"), and `style` decides
the writing guide after it: `default` and `guided` add one whose last word
is that everything written stays inside the story; `card` and `custom` add
none. Out-of-story blocks the card asks for (`[status]`, `[choices]`, side
channels) compete with that line: in a small test a weak model dropped them
in two of three turns with `guided` and kept them with `card` and with
`default`.

One portrait, three crops: `media.portrait` (9:16) is the board cover
(cropped to about 3:4), the chat avatar (cropped to a 1:1 circle) and, when
no background is set, the chat background (cropped to cover). Per the site's
source every cover slot (board tile, card page, own cards, review list) crops
3:4 from the centre, and the board and own-cards tiles zoom 4% on hover; with
the avatar's circle, the area every crop keeps is about the centre square of
the portrait. Keep the head inside the central circle and the silhouette
inside the middle 3:4 band.
Backgrounds are optional: `media.background` (9:16) and
`media.backgroundLandscape` (16:9, preferred on wide screens, falling back to
the portrait one). All are cropped to cover the screen, so keep important
elements inside the central 75% of each image. `media.share` (1200 × 630,
optional; pushed by CLI 0.7.0 and later) is the link-preview image; without it the site uses the landscape
background, then the portrait (`visual-identity.md`, The share image). On push they become `roleAvatar`, `roleBackground`,
`roleBackgroundLandscape` and `roleShareImage`. The card page shows
`media.backgroundLandscape` as a full-width banner above the title, cropped
toward the top and fading into the page from about its middle, so keep faces
in the upper half; without it the page tints itself with a blur of the
portrait. Per the site's source, the board
tile and the card page show the portrait, but the author's own "my cards"
tile shows the background first and falls back to the portrait. The chat
stage draws the background on `.chat-scope-box` (`--lt-bg-portrait`, and
`--lt-bg-landscape` in landscape), and a card's CSS may override that node, so
a card can point `media.background` at its cover and set its real chat
background in its own stylesheet. `card pull` leaves `media.background` out
when it equals the portrait.

## Card images and media library

`media.portrait`, `media.background`, `media.backgroundLandscape` and `media.share` use card-bound storage; avatar aliases the portrait/background slot, with explicit background taking precedence.
Push first obtains a private card/trial identity. Uploads use immutable keys: equal filenames cannot overwrite another card. New card images are outside personal-library controls and quota; ownership and card review still apply.
An owned library or other-card image is copied independently. Download new external images locally before upload; existing external URLs may remain unchanged or be cleared.
Use `hearthroom media upload <file>` without `--role` for reusable art and URLs embedded in display rules (regex), card text, Lorebook entries, CSS, or opening pages. These files go into the personal media library.
Reserve `hearthroom media upload --role <role-id> <image>` for card-only portrait/background, landscape background, or share images. The upload does not attach the image. On providers that clean up unattached card images, save it in one of those fields within 24 hours of upload completion. Saved card-image references and retained versions keep their bytes.
Legacy library-backed card images still occupy quota until separately authorized migration. Their references block overwrite and moves even with confirmation; upload replacements through the card workflow, never delete/move old files as a migration shortcut.

Body/display files under `assets/` still use the personal library. A file also used as a card image has separate card and library copies.
Library URLs mirror paths: `assets/art/expr/happy.webp` → `<libraryPrefix>/<folder>/art/expr/happy.webp`.
`media.folder` defaults to the card name and is recorded on first push; renaming a card does not move files. A series may share a folder for body/display art, without sharing card-image storage.

- Moving library files/folders changes their URLs; old URLs stop working. `hearthroom media mv <old> <new>` lists affected cards and why each still needs the files; a public card stops loading them at once. Update their references or warn the author, confirm with `--yes`, then update `media.folder`. Legacy card-image references still block the move.
- Push follows website renames and reuploads files deleted there.
- Group readable names by job: `art/bg/night.webp`, `art/expr/shy.webp`, `art/npc/elder.webp`, `ui/frame.webp`. No hash, card ID, date or version, except content-hashed external scripts described below. Paths are case-sensitive; code-built names use lowercase ASCII with hyphens.
- Upload final sizes/formats. Same-path library replacement updates body/display references; card uploads remain independent immutable copies.
- If a folder already contains files this card did not upload, choose another `media.folder`, unless sharing that folder is intentional.

## Generating images

CLI releases whose `hearthroom media --help` lists `generate` can make images
with the author's sign-in:

```
hearthroom media models --json                   # image models: id, name, lane, lane_name, pricing.credits per image (by price tier), capabilities.sizes, max_images, max_reference_images, content_policy
hearthroom media generate --model <id> --prompt "…" --size <one of sizes> -n 1 --allow-spend --json \
  [--image <library path or URL> ...] [--out assets/art/portrait.png] [--dir <library path> | --folder <name or id>] [--idempotency-key K]
```

- Several models can share a `name` and differ by `lane` (`lane_name` in the
  terminal's language, the LANE column): each has its own `id`, price and
  `max_images` (the most images one request may ask for with `-n`).
- `--image` (if `media generate --help` lists it): reference images owned by the author, using a library path or an owned library/card-image URL, up to `max_reference_images` (REFS; 0 = none). Paths are resolved through the library; arbitrary external images are refused uncharged. References have no extra cost.
- The model sets the per-image price. Signed-in generation uses general-purpose credits and eligible month-pass purchase credits. Month-pass daily credits and first-purchase bonuses are for chat.
  `hearthroom wallet --json` reports `imageCreditsAvailable` when supported. An insufficient-balance 402 reports the value at admission in `error.imageCreditsAvailable`. Zero is a known balance.
  Refused prompts, failures and an unavailable model provider are not charged. Resume a stopped wait with the same `--idempotency-key` to avoid another charge.
- A generation takes from under a minute to a few; the CLI waits (`--timeout`,
  default 10 minutes) and prints `images[]`: `resultUrl` (deleted after 7
  days), `file` with `--out`, and with `--dir`/`--folder` the saved library
  item's `assetId` and `url`. `--dir` creates the path; `--folder` must exist.
  A saved file is named `<model>-<task id prefix>-<n>` by the provider, counts
  toward the author's storage and is never deleted automatically.
- For a card image, use `--out assets/art/portrait.png`, then put that relative
  path in the card's media field and push. A saved owned library URL is also
  accepted there, but the card receives an independent copy. Markdown uses
  library URLs. Saving with `--dir`/`--folder` remains an explicit library copy
  and consumes quota; it is unnecessary merely to keep a card image.
- In the web editor, choose one generated result to copy from the seven-day
  generation cache directly into the card. The optional personal-library copy
  is off by default and independent: its failure does not discard the card
  image. Retrying the selection does not generate or charge again. Generation
  itself remains paid even when the resulting card storage is quota-free.
- Content rules are enforced before the request reaches the model provider:
  `content_policy.nsfw` is `none` (no adult content), `suggestive` (adult but
  not explicit) or `explicit`; sexual content involving minors is refused on
  every model; `real_person` reports whether the model was found to draw
  real people. A refused prompt returns `content_policy_violation` and costs nothing.
- Sign-ins from CLI releases before this feature lack the `media.generate`
  permission (saving also needs `role.write`); the command then says to run
  `hearthroom auth login` again.

## Field limits (characters)

The provider enforces these on push and reports them under
`tokenBudget.limits` in `card validate --json`. The English column applies only
when the card's language is exactly `en`; every other language, including
zh-Hant, zh-Hans, ja and ko, uses the first column. Read limits from the
validation report rather than hard-coding them.

| Field | Not English | English |
|---|---|---|
| summary (`roleDesc`) | 500 | 2500 |
| introduction (`roleReadme`) | 20000 | 40000 |
| definition (`roleDetailDesc`) | 10000 | 50000 |
| opening (`roleWelcome`) | 8000 | 10000 |
| custom instructions | 2000 | 4000 |
| output contract | 4000 | 8000 |

## Lorebook

An entry has `name`, `content`, `keywords`, `secondaryKeywords`, `constant`, `disabled`, `semanticRecall` (on by default for new entries), `triggerRegion` (stored and exported, not used by recall) and `matchOptions`: `selective` (whether secondary keywords apply), `selectiveLogic` 0–3 (any secondary present, not all present, none present, all present), `caseSensitive`, `matchWholeWords`, `scanDepth` (0–100), `order` (stable author order among newly admitted entries), `groupId` / `groupOrder` (pieces of one long entry) and `extensions` (kept from imports, never executed). Lorebook keywords and secondary keywords need `/pattern/flags` syntax for regular expressions (for example, `/chapter[4-6]/`, with flags optional); without the `/…/` delimiters, they are matched as plain text. Lookaround and backreferences work but run under a timeout; an invalid pattern is not treated as literal text. Whether a plain keyword matches both Chinese scripts is not documented (display-rule `find` does): for Chinese cards list both forms of a noun the player might type. Entry upload limits are 4,000 Unicode characters for Chinese, 6,000 for Japanese/Korean and 12,000 for English (`language` in `card.json`). Read `/open/v1/worldbook/limits` and a bound book's `entryContentMax` from its detail response; multiple bound cards use the widest limit.

How entries reach the model in a normal conversation:

- Author keywords are matched first against the player's input and the recent
  messages (`scanDepth` 0 or omitted: this turn plus the latest reply; 1–100:
  that many real messages). Secondary keywords can veto a primary hit.
- Constant entries are always included, in priority order, as long as they fit.
  A card whose constant entries do not fit the context tier is refused with
  advice; the player can choose a smaller "trimmed" set. Keep constant entries
  few and short.
- Entries that did not match keywords may still be admitted by semantic search plus a reranker, within a token budget. Do not rely on it for facts that must appear: give those entries keywords or make them constant.
- Each turn, newly triggered entries can take up to about one-eighth of the model's context; entries matching the current message come first, and an entry too long to fit is skipped for the next one. The allowance follows the selected context tier, measured in tokens, and includes the entry's formatting. Always-on entries and entries retained from earlier turns do not use this new-entry allowance. Among new entries, current-message keyword matches come before matches from recent messages, followed by semantic candidates; competing entries are ordered by reranker score when available. Selected entries are sent in author order. Keep each entry to roughly 500 characters where possible, and keep always-on entries concise; this is writing advice, not an upload limit.
- Turn off semantic recall on an entry when it must only appear once its keywords match, for example to keep a story reveal in order. Set `semanticRecall: false`; constant entries and already retained content stay available. Agent semantic lookup excludes it, while explicit list/read and text search stay available. For split groups, any piece set to off makes the whole group keyword-only.
- Constant entries sit in the cached prefix before the history; a recalled
  entry is a system row inserted into the history right before the triggering
  player message and stays there on later turns until the source is edited,
  deleted or reclaimed, so recalls and turns interleave and an early recall
  sinks far from generation (a later hit does not move it). The player's
  message is scanned too, so words a card script writes there recall entries.
  Once the history holds a recall or a summary, the provider switches to its
  cache-stable policy: the output contract moves before the history, so
  without a custom preset `customInstructions` is the copy near generation.
- Long entries are split into ordered groups internally; admission keeps a
  group whole. The API still exposes the stored pieces.
- Not supported from other platforms: insertion depth, prompt role, outlets,
  sticky/cooldown, probability, recursion, group scoring, macros and scripts.
  Imports report them as unsupported.

In agent mode (the player's per-conversation setting, also `play --agent on`),
the character can list, search and read Lorebook entries by name and content
before replying. An entry named "Location 3" is invisible there: name entries
by what they contain.

## Workshop: author DLC, player extensions, and private universal extensions

Only the original author can open the workshop. It starts closed and must be open to create or publish. The provider derives `kind` from ownership.

| Layer | `kind` | What it can add |
|---|---|---|
| Original author's DLC | `dlc` | Openings, display rules and Lorebook entries |
| Another player's extension | `lorebook` | Lorebook entries for one agent configuration, private until the player grants review consent |

Each author DLC allows 5,000 enabled, always-included Lorebook characters (Unicode code points). Each player extension, including private and universal extensions, allows 1,500. Triggered entries are excluded from this limit. An author DLC's single-entry limit follows the source card's language: 15,000 Unicode code points for Chinese, 22,500 for Japanese or Korean, and 45,000 for English. Read the applicable limit from `card.entryContentMax` in the author's draft. Save and publish reject oversized entries with `entry_content_limit` and `detail.max`. An entry longer than 5,000 characters fits only as a triggered entry when enabled.
Entries join the card's recall pool. Enabled DLC openings join the picker in player order. A private universal extension can be manually added to individual cards from the play window.
A player's own extension for a card is listed in that card's play window even before the player grants review consent; until then only that player can see it. It starts off, and switching it on applies from the next message in that chat. Trying a player extension also loads the author's default DLC, as a real chat does.

Original authors publish or unpublish their own DLC. Ask before either action. Publish with `defaultAttach: true` to include the DLC in eligible new chats and from the next message in existing saves. A one-time notice lets players turn off the additions to an existing save. Each conversation keeps the player's off choices. Higher ratings require Hearthroom adult confirmation. Always-included content can increase per-turn credits. Authors can test published defaults on a private card or saved source draft. Trials from the DLC editor use its saved draft, with on/off choices scoped to that conversation.
Default DLC per agent configuration can total 3,000 Lorebook entries and 1 MiB of sealed JSON. Above either limit, publication returns `default_attach_limit`. Publish with `defaultAttach: false` to stop adding this DLC by default. Omission keeps the saved draft value.
A player can grant or withdraw review consent on the site. Only the original author can showcase the extension. The original card's private instructions, Lorebook and display rules remain protected.

CLI reads need `role.read`, writes `role.write`. These commands use already-hosted media URLs.

| Action | Command |
|---|---|
| List your items | `hearthroom workshop list` |
| Create a draft | `hearthroom workshop create <roleId> --operation-id <intent-token>` |
| Read your draft | `hearthroom workshop get <workshopId> --json` |
| Save the complete draft | `hearthroom workshop update <workshopId> --file <draft.json> --expected-revision N --operation-id <intent-token>` |
| Publish or unpublish author DLC | `hearthroom workshop publish\|unpublish <workshopId> --expected-revision N --operation-id <intent-token>` |
| Read the workshop switch | `hearthroom workshop policy <roleId>` |
| Set the switch as the original author | `hearthroom workshop policy-set <roleId> --allow-new=true\|false --expected-revision N` |

Edit `get --json` output. `update` replaces editable fields: `name`, `summary`,
`readme`, `coverUrl`, `rating`, `ratingAnswers`, `worldbook`, `rules`, `opening`,
`updateNote` and the author DLC package fields below. Player extensions omit
`rules` and `opening`. `worldbook` is an array; `rules` and `opening` are objects.
Use entry flags `isConstant` and `isEnabled`. Folder flags `constant` and
`disabled` are ignored; verify your readback. Use the draft's `revision` as
`--expected-revision`. On a stale revision, read again and reconcile. Keep the same
operation ID (1–100 UTF-8 bytes), revision and content for a retry. A changed
request needs a new ID. Publication receipts identify the stable `workshopId` and
immutable published `version`. A 422 `rating_required` means answer the rating
questionnaire and save `rating` and `ratingAnswers` before publishing. Saving an
opening over 8,000 characters does not verify that it can publish.

A card's script can read which extensions are active, switch its author's DLC and
switch Lorebook packages: Stage API topic `workshop` ([where to read it](#chat-pages)).

### Author DLC Lorebook packages

An author DLC accepts up to 10,000 `lorePacks`. `scriptCanSwitchPacks` controls
script writes. Each pack has a stable UUID `id`, unique `name` (up to 12 characters),
optional `description` (up to 24) and `defaultEnabled`. Assign a
Lorebook entry with `worldbook[].packId`; an unassigned entry follows the DLC
switch. Keep IDs when renaming. When deleting a pack, clear its entry bindings in the same draft update.

Scripts read and switch packages with `sdk.workshop.packs` (Stage API topic `workshop`).
Both methods also work in the author's own DLC draft trial, where the draft supplies
the packages and the permission. Read again after edits or `CONFLICT`.

## Card styles and display rules

Stage API topics ([where to read them](#chat-pages)): `styles` for `card.css` and the
variables, `rules` for display rules, their limits and the HTML that survives,
`card-formats` for `cardFormat` and imported cards. The facts below are about files,
pushes and `card render`.

- `card.css` holds at most 512 KiB after asset URLs are rewritten; an empty file
  clears the stored CSS. `opening.html` has a separate 100 MB limit.
- MMD variables (`--background-color`, `--primary-font-color`,
  `--input-background-color`) remain supported.
- One rule holds at most 512 KiB and the whole set at most 32 MiB, in UTF-8 bytes: a
  Chinese character costs three. The server measures after each `assets/…` path became
  a full URL (about 70 bytes more each), so `card check` reads low. Keep a margin.
- Large-replacement warning: a replacement larger than 256 KiB and no larger
  than 512 KiB may slow down play. The website lists the affected rules during
  import preview and saving; this warning does not block either action.
  `hearthroom card check`, `scripts/check-card.mjs` and the sandbox kit build
  also show this warning, which does not cause them to fail. Consider splitting each
  affected rule into smaller rules. A replacement larger than 512 KiB remains
  an error. These sizes are measured in UTF-8 bytes and include disabled rules.
- To keep a display rule or opening page small, put scripts under `assets/` and load them
  with `<script src="assets/…">`. The CLI uploads each file and rewrites the reference on push.
  Upload files up to 100 MB via the media library or `hearthroom media upload` and use their URLs.
  Naming the file with its content hash gives each update a fresh URL. Use a small inline
  stub to accept calls made before the external script finishes loading.
- `media rm` never deletes a file that a public card or a card in review uses, or one set as a card image.
  Push a version that no longer uses it, wait for the review, then delete. Files that only drafts, older versions or
  already played cards use, and scripts, data files and fonts no card names, are listed first; `--yes` deletes them.
  The check reads your cards' text, rules, CSS, Lorebook and opening page. It misses URLs a script assembles, uses
  outside your own cards, and all Workshop extensions, even yours. An unlisted file may still be in use: look first.
- `assets/` paths written in a rule are uploaded on push and rewritten to
  their served URL. A directory reference uploads every file in that
  directory and rewrites the directory part, so the file name can come from
  the reply: `<img src="assets/art/expr/$1.webp">` for a find of
  `/<face>(\w+)<\/face>/`, or `"assets/art/expr/" + mood + ".webp"` and
  `` `assets/art/expr/${mood}.webp` `` in a script. Name those files exactly
  after the values the model emits, and list the allowed values in the
  output contract so a reply cannot ask for a file that does not exist.
- Markers the model emits: a rule that consumes an angle-bracket marker such
  as `<scene>…</scene>` works, because rules run before the sanitizer; a
  marker no rule matches is stripped silently. Some models drop the closing
  tag, so write `(?:</scene>)?` or stop at the next `<`. The page's Markdown
  pass can join the lines inside a marker into one line, so parse fields by
  key name (`hp=…`), not by line breaks.
- Preserve `cssDialect` and `cardCssDialect`; the latter overrides auto-mapping.
  New Fengyue imports use `card.css` with hidden `fengyue-v2` source-platform base styles; RiliAI imports use `card.css` with hidden `rili`; legacy hints keep their rendering. Reimport older Fengyue cards for latest compatibility; authors never select or edit hints.
- The platform does not decorate asides: `()`, `（）`, `$` and `_` show as written.
  Quoted dialogue is wrapped in `<font color="#DC8333">`. To style asides, wrap them
  with a display rule and style that element in card CSS.

`hearthroom card render` runs these rules on the provider with the same engine
the play page uses and returns `rendered`, `rules[]` with one `status` per
rule (`applied`, `unmatched`, `disabled`, `empty`, `rolled_back` + `reason`),
and `report`: a static scan (`chars`, `estimatedTokens`, `tags`, `components`,
`scripts`, `styles`, `inlineHandlers`, `externalUrls`, `crossLineRules`) plus
`report.unsupported[]`: author-API identifiers the card's chat page does not
provide, each with `api`, `count`, `where` and a `hint`. `warnings[]` repeats
the important ones in prose and `previewUrl` is the play page link. The
provider runs only the rule engine: it does not execute scripts, simulate
`sdk` events, or run the sanitizer or Markdown, so `applied` means the rule
matched, not that the screen is right. Markdown, layout and contrast are only
visible on the play page or in the offline preview below.

## Card variables

Numbers and lists a story must keep exact (affection, money, items, quests)
live in `variables.json`, not in the definition. `convention` says how `data`
is written:

- `mvu` (MagVarUpdate style): each value is `[value, "rule"]`; an object with
  `"$meta": {"extensible": true}` (or `recursiveExtensible`) may gain keys,
  `"$meta": {"required": ["key"]}` keeps a key from being removed.
- `plain`: bare values; an empty object `{}` may gain keys.

Lists always take and lose items; every other key is fixed, and a value keeps
its type. `variables.md` holds general rules, written as guidance about the
story ("affection moves only on a meaningful exchange, at most ±10"), not
output commands.

Each turn the model sees the rules and the current values and ends its reply
with a block the reader never sees:

```
<UpdateVariable>
_.set('mood', 'calm', 'happy');//she got the gift
_.add('money', -30);//bought a potion
_.assign('bag', 'dagger');
_.remove('bag', 'torch');
</UpdateVariable>
```

`<JSONPatch>` (replace, add, remove, delta) is read too. In Agent mode the
model records changes with a tool instead. A reply without a block leaves the
values as they were; rewriting a reply recomputes from the turn before;
rolling back rewinds them; editing a reply's text keeps them. A block in the
opening sets the opening values and is not shown. Refused changes (unknown
path, wrong type, locked object) are listed only to the author, in the
author's own conversations.

`panel.hbs` draws the values in a panel the player opens from the chat page,
in both page modes. It is a Handlebars subset: `{{path}}`, `{{{raw}}}`,
`#if`/`else`/`#unless`/`#each`/`#with`, the helpers `eq ne gt gte lt lte and
or not lookup`, `@index @key @first @last @root`, and `@changes` (this turn's
changes, with `old` and `new`). It runs no scripts: `<script>` and `on*`
attributes are removed, `<style>` stays scoped to the panel. An element with
`data-panel-copy` copies an element's value or text when tapped. Scripts read and
change the values with `sdk.state`: Stage API topic `state` ([where to read it](#chat-pages)).
After `sdk.state.set`, `sdk.state.get()` still returns the old values and no
`state:change` follows: calculate the next change from the `data` that `set` returns,
one change at a time, and read again on `conversation:switch`. During a reply `set`
gives `BUSY`; tell the player to try again. The offline preview does send `state:change`.

Limits: values at most 16 KiB as JSON, depth 8, 400 keys, 2 KiB per text
value; `variables.md` and the per-value rules 8 KiB each; `panel.hbs` 32 KiB.
The current values go into every request, so keep them small. Not supported:
expressions, `_.move`, EJS, script hooks, `$meta.template`, world cards.

## Chat pages

The **Stage API** is the reference for what a card's rules, styles and scripts can use
on the chat page: every function, event, error code, limit and guaranteed element
name, with a runnable example for each. It is generated from the page players use.
Read the topics a card needs before you write rules, CSS or scripts for it. Where
this toolkit says something else, the Stage API is right.

- Offline, for the version of the CLI: `hearthroom docs stage` lists the topics,
  `hearthroom docs stage <topic>` prints one. An older CLI does not have the command.
- On the web: `https://sukisuki.ai/en/developers/stage.md` lists the topics,
  `https://sukisuki.ai/en/developers/stage/<topic>.md` is one topic, and
  `https://sukisuki.ai/en/developers/stage-full.md` is all of them in one file.

| Topic | Read it for |
|---|---|
| `start` | a first card, and which kind of chat page a card uses |
| `lifecycle` | the order in which a page starts, events, feature detection |
| `card-formats` | what `cardFormat` changes; cards from SillyTavern, MMD and AI Fengyue |
| `opening` | the page before the first message, opening choices |
| `messages` | send, follow, extend and change messages |
| `input` | the input box, or a box of your own |
| `saves` | progress that survives a reload and a change of device |
| `contexts` | several AIs in one card |
| `context-models` | the model and the credits of a context, batches |
| `channel` | one event stream for several AIs |
| `state` | card values from `variables.json` |
| `tools` | answers in fixed fields |
| `layout` | parts of the page with guaranteed names, places for controls, the stage for a screen of your own |
| `styles` | card styles and their variables, light and dark |
| `rules` | display rules, function bar, `[status]` and `[choices]` |
| `scripts` | when a script runs, what it can reach, how to debug it |
| `player` | names, pictures, Traditional and Simplified Chinese |
| `generation` | what the AI is doing, why a reply failed |
| `archives` | the conversation saves of the player |
| `history` | every message of the conversation, also those not on the page |
| `share` | share links that carry a code, QR codes, answers of friends |
| `shared` | votes, counters and rankings of all players |
| `workshop` | extensions, DLC and Lorebook packages |
| `errors` | every `error.code` and which ones are worth another try |
| `limits` | all sizes and numbers |

A name that neither the Stage API nor this page lists is not available, even when it
exists on the page: other class names and the nesting of elements change without notice.

### Beyond the Stage API

- **Sandbox** (default for new cards) runs the card in an isolated page and has `sdk`.
  **Classic** applies rules directly onto the site's chat page. It has no `sdk`, no
  `[data-chat]` nodes and no `--chat-*` variables; a card that uses them must set
  `pageMode` to `sandbox`. `<img onerror>` boot scripts work on both pages, while
  `<script>` in classic runs only from the function bar and matched message bodies.
  Classic moves card-owned `position: fixed` nodes from
  `document.body` into the canvas mount container, where they stay connected.
  Remount only when `!panel.isConnected`: checking `panel.parentNode !== document.body`
  would remount a live panel on every check and reset its scroll. `mountLayer: "under"`
  (`pageDepth` 1/0/`under` on MMD import, "Lower layer" in the editor) places the
  author mount in a stacking context below the composer, so full-screen overlays
  need `mountLayer: "over"`.
- MMD's old chat bubble is `white-space: pre-line`: each newline between HTML
  tags shows as a blank line. Neither page here keeps those newlines. A card
  that cancels MMD's blank lines with negative margins (`margin-top:-60px`)
  overlaps here; put `white-space: pre-line` on the card's own container, or
  drop the negative margins.
- MMD imports append an enabled `hearthroom-mmd-dock-off` rule that sets
  `--lt-dock: none`. Disable or remove it when the card has real buttons at the edge.
- `sdk.off` and `sdk.once` do not exist. A misspelled event name never fires and never
  gives an error.
- Not provided, unlike on MMD's page: `sdk.vars`, `vars:change` and `<abc_vars>` (use
  `variables.json` and `sdk.state`), the `message-extra` slot, `window.open()`, and
  switching one rule's `<style>` on and off by `id`. Scripts that read MMD's `?roleId=`
  or `#/pages/chat/chat` address fail. `card render` reports such names under
  `unsupported`.
- Sound: on the full **My Resources** page, filter by **Audio** and use **Copy URL**.
- `sharedState` in `rules.json` declares votes and counters. A push without the field
  keeps the server's copy, `{}` clears it. `hearthroom card state` shows, pauses and
  resets the numbers; author playtests and test accounts keep their own.
- **Multiplayer rooms (sandbox cards only):** several signed-in players in one
  room, each on their own device. Check `sdk.capabilities().rooms` first; when it
  is false every `sdk.room` call fails with `NOT_SUPPORTED`, so keep a
  single-player path. A page is in one room at a time, and nothing connects until
  the card calls `create` or `join`. The room knows members, messages, shared
  data and one lead; turns, seats and scores belong to your card.
  - *Entering:* `sdk.room.pending()` returns `'invite'`, `'rejoin'` or `null`;
    `sdk.room.create({capacity, spectators?, lead?, dataWriters?, graceSeconds?,
    leadSeconds?, presence?})`; `sdk.room.join({code?, spectator?})` (omit `code`
    to enter the pending room). Read current state synchronously with
    `sdk.room.info`, `sdk.room.connection`, `sdk.room.members`, `sdk.room.limits`,
    `sdk.room.link` and `sdk.room.now` (use `now()` for countdowns).
    `sdk.room.open('invite'|'members'|'member', memberId?)` opens the platform's
    own invite, roster, report, block and remove panels (must run inside a click
    handler or fails with `UNAUTHORIZED`). `sdk.room.spectate` and
    `sdk.room.leave`; host only: `sdk.room.update`, `sdk.room.remove`,
    `sdk.room.end`, `sdk.room.next` (except `update({presence})`, which is lead
    only; once `info().next` is set anyone may call `next()` to follow). Up to
    32 players and 32 spectators.
  - *Messages and shared data:* `sdk.room.send({text?, data?, to?, keep?, asLead?})`
    with `to` `'everyone'` (default), `'lead'` or member ids (spectators may write
    only to `'lead'`). Put player-typed text in `text` and card payloads in `data`:
    reports, blocks and text rules read `text` only (`keep: false` reaches only
    those online now; text ≤ 2,000 chars, message ≤ 16 KB). `sdk.room.messages`
    reads kept messages visible to this player; `sdk.room.forward(seq, to)` lets
    the lead forward a `'lead'` message unaltered under its author's name. Shared
    data uses `sdk.room.data.get`, `sdk.room.data.keys`, `sdk.room.data.version`,
    `sdk.room.data.set`, `sdk.room.data.remove` and atomic `sdk.room.data.write`
    with per-key `readers`/`writers` and `ifVersion` (`OUTDATED` on conflict;
    256 KB per key, 1 MB per room).
  - *Lead and hidden information:* `sdk.room.lead.get`, `sdk.room.lead.claim`,
    `sdk.room.lead.release` and `sdk.room.lead.pass`. One member's page drives the
    game; if it drops or stays backgrounded past `leadSeconds`, the next online
    member takes over from shared data alone, so write every step there and run
    lead-only work only while `lead.get().self` is true. If two new leads in a row
    stop within 30 seconds of taking over, handoff pauses (`info().leadPaused` is
    true, `info().leadSlipped` lists who stopped when presence is visible, and
    `claim`/`pass`/`next` fail with `NOT_ALLOWED`) until players pick who continues
    or the last lead returns. The server delivers messages and keys only to their
    addressed readers, so address secrets instead of hiding them in the DOM.
  - *Events and errors:* `room:change`, `room:message`, `room:data`, `room:lead`,
    `room:end` (none replayed to late subscribers: subscribe before reading
    state). While `connection()` is `'reconnecting'`, disable controls and keep
    the screen; `'replaced'` means another window took over (`join()` takes it
    back). Errors: `ROOM_UNAVAILABLE`, `ROOM_FULL`, `VERSION_MISMATCH`
    (`err.data.version`), `NOT_IN_ROOM`, `NOT_ALLOWED`, `CONFLICT`, `OUTDATED`,
    `LIMIT_REACHED`, `RATE_LIMITED` (20 actions/s, 60 for lead). After `NETWORK`,
    read current state before retrying.
  - *AI funding (`roomFunding` and `room.role`):* single play ignores both. In a
    room, a context runs only if its `contexts/<id>.json` declares `room`:
    `{"role": "shared", "allowTakeover"?: true}` (covered by the room's chosen
    funding mode) or `{"role": "personal", "optional": true}` (one member asks,
    covers credits, and alone reads the answer; requires `"history": "none"` and
    no `include`). In `card.json`, `roomFunding` declares `modes` (`"host"`,
    `"split"`, or both), `spendingShown` (`"after_room"` default to avoid timing
    leaks, or `"each_call"`), plus optional `seated` and `freeFallback`; omitting
    `roomFunding` preserves the saved setting and `{}` clears it. Cards enabling
    `host` or `split` funding need at least one `shared` context, and every
    `personal` (or reserved `triggered`) context must declare `"optional": true`.
  - *Local preview and current limits:* preview multi-player cards offline with
    `hearthroom game preview <dir> --players N` (`2..32`, optional `--open`, zero
    credits; cannot combine with `--check`). Current limits: (1) **no room
    saves** — room state stays in `sdk.room.data` while the room is open and is
    not persisted across closed rooms; (2) **no streaming in room AI** — room AI
    replies arrive on completion rather than streaming; (3) **trial cards cannot
    open rooms** — single-player previews, drafts and private trial cards report
    `sdk.capabilities().rooms === false`, so live rooms require an owned card
    (`card push --create`).
  - *Privacy (checked in review):* never forward the player's main conversation
    into a room without an explicit share action naming what is shared and with
    whom; keep `muted: true` members and messages folded without telling others;
    render all peer content as text, never HTML.
- Do not start a first-run animation on `ready` alone; hydrate from replayed
  messages and `state:change`, and do not animate historical replays as new turns.
- The page runs in a cross-origin iframe. Browser automation can take
  screenshots and accessibility snapshots of it but cannot script it, and
  device APIs such as viewport segments may report a single segment there.
- The iframe's `localStorage` and IndexedDB belong to the card (draft, review
  and every version share them; no other card can read them) and stay in that
  browser; older-version `localStorage` is copied in once before your script
  first runs, keys already set win (the platform's own `lt-sandbox-imported`
  key records it). Keep cross-device state in `sdk.save`. For progress that matters, use fixed slots the player picks (such as `slot-1`, `slot-2`) rather than keying by conversation id: a player can delete a conversation, and one with no saved content is left out of the archive list.
- Chinese script: the page shows replies in the script of the player's language, so the
  text a script reads back may be in the other one (topic `player`).
- A card script that matches reply text must accept both scripts: the model
  may write in the player's script, and DOM text read back is the player's.
  Do not rewrite text into the card's script with a character table: many
  one-to-many characters are also correct in the other script (面 制 干 后
  里 准 卷), so a per-character table corrupts correct text (斷面 becomes
  斷麵, 制服 becomes 製服). Match the way the platform matches display-rule
  `find`: widen each Han character of the pattern into a class of all its
  forms from OpenCC's character tables (STCharacters, TSCharacters,
  TWVariants; both directions, one level), match the original text, map the
  matched word back to the card's own spelling, and display the original.
  Text the script draws itself needs `sdk.text.convert` (same rules, a no-op
  when scripts match); CSS `content` strings need a variant per script.
- The media library takes SVG, JS/MJS, WASM and JSON too (not .mov: export MP4); assets are served with `Access-Control-Allow-Origin: *`, so
  WebGL and canvas can read them (`img.crossOrigin = 'anonymous'`). The
  offline preview's server does not send the header: canvas readback fails
  there, so test such effects on the play page or a same-origin test page.
- With the standard chrome the header carries stable `data-lt` hooks, kept
  across releases and checked by the site's tests (class names are not):
  `[data-lt="header"]`, `back`, `avatar`, `title`, `header-actions` and
  `fullscreen`. The fullscreen button exists only where the host document
  can go fullscreen (not on iPhone Safari) and has `aria-pressed="true"`
  while it is. Both buttons only post to the host and spend nothing, so a
  card script's `.click()` on them works: back navigates (or closes an open
  stage first), fullscreen toggles the host document. The browser grants
  fullscreen only after a player's gesture, so a forwarded click works
  inside a tap and does nothing on load.
- Per the site's source, the model sheet and the response-settings sheet are
  drawn by the host page, outside the card's frame. While one is open the
  host copies every `<style>` from the card's rules into its own page and
  mirrors the classes and `data-*` the card's script set on `html` and
  `body`, so a rule scoped to such a class (`html.my-card .u-popup__content`)
  restyles them. Site popups open in the browser's top layer and take their
  look from `--lt-canvas-*` tokens on `.u-popup__content` (`accent`,
  `sheet-bg`, `sheet-fg`, `sheet-item-bg`, `sheet-line`, `radius`,
  `sheet-radius`, `pill-*`, `font`, …); the model sheet's own hooks are
  `.model-setting-scope`, `.mp-top`, `.mp-title`, `.mp-close`, `.mp-info-bar`,
  `.mp-model-name`, `.mp-energy-pill`, `.mp-setting-body` and `.bottom .btn`.
  The copied stylesheet is the card's whole one, so keep its other selectors
  scoped to the card's own nodes.
- The Hearthroom App's WebView adds `HearthroomApp/<version>` to the user
  agent, and the card's frame reads the same string. The site treats that,
  or `display-mode: standalone` / `fullscreen` (and iOS's
  `navigator.standalone`), as an installed app; a card opened from its own
  home-screen icon then has no back button in the header.
- The host colours the phone's status bar from the header's `.topTabbar`
  background and measures it again when the page's `html` or `body` classes
  change; a card that hides the header can still set that background.

## HTML in openings and replies

Openings and replies may contain HTML; the chat page renders it, and display
rules add `<style>` and `<script>` around it. Write ordinary HTML and CSS.

The `hc-*` custom elements and classes (`hc-btn`, `hc-bar`, `hc-stat`,
`hc-tag`, `hc-collapse`, `hc-form` and the `hc-bg-*` / `hc-glow` classes) are
a legacy of the classic chat page: only the classic page registers them and
loads their stylesheet. The sandbox page, which new cards use by default,
does not, so there an `<hc-btn>` renders as an unknown empty element. Do not
write `hc-*` markup for new cards. For a button that sends a player line on
the sandbox page, use a display rule with a plain `<button>` and
`sdk.message.send(text)`; for bars, facts and panels, use plain HTML and CSS
in the rule's replacement, or the toolkit's sandbox kit
(`assets/sandbox-kit`, see `sandbox-kit.md`). `card render --json` still lists `hc-*` classes it
finds under `report.components` so imported classic-page cards can be spotted.

## Offline preview

`hearthroom card preview <dir>` fetches the real sandbox shell from the site
(`c<roleId>.<site>/sandbox/`), caches it, and runs it against the card folder with
a stand-in for the site. It loads `rules.json`, `welcome.md` and
`preview/replies.md` (sample replies separated by `## ` headings), streams a
sample, switches conversation, re-runs scripts, and offers phone, landscape,
unfolded, tablet and desktop sizes and both themes; assets resolve to the
folder. `--check` drives it headless with the system Chrome and writes
screenshots per size and `findings.json`. Saves (`sdk.archive`) are kept in memory and
`start(n)` opens `openings/alt-NN.md` (CLI 0.8.1 on), so save screens work
offline. It is the real `sdk`, sanitizer, Markdown and event order; it is not
the host's rendering path, the real model or a device. From CLI 0.12.22 a rule's
`<script src="assets/…">` runs inline after the inline scripts (the play page loads it
later, so a fallback for a late script is untested here), rule `targets` are kept, and
an unreachable site falls back to the newest cached shell, printing its date.
A line the card sends (`sdk.message.send`) never becomes a player message in the preview (only the
generating phase shows), so state rebuilt from player lines sees none: paste it, "add player line", then
stream a sample. A send from a script's own `element.click()` is no gesture and the shell asks to allow
it first; drive taps with real input events (CDP `Input.dispatchMouseEvent`).
The preview's host offers no editing (`capabilities.edit` is false), so `sdk.message.edit` rejects with
`HOST_DENIED` there: anything that rewrites a bubble, such as appending the next opening to the last reply,
is tested on the play link.
`hearthroom card preview --check --sizes A,B,…` names the first size's shots
`phone-*`, the last size's `desktop-*` and the rest `WxH`; `findings.json`
gives each size. Its `freeInputVisible` looks only for the site's composer,
so a card that hides it and draws its own input reads `false`; check that
input on the screenshot. The check does not tap inside the page: a card with
its own controls needs an interactive pass, in a browser with `--open` or
headless through the DevTools protocol (`Input.dispatchMouseEvent` gives
trusted clicks; Chrome started with site isolation disabled lets the harness
page read the frame's document).
Without Chrome, the render report's `previewUrl` in a browser is the check.

## Local checks

`hearthroom card check <dir>` (or the toolkit's `node <toolkit>/scripts/check-card.mjs <dir>`,
the same checks; the CLI reports lookaround and backreferences as unverified
locally) reads `rules.json`, `card.css`,
`definition.md`, `card.json`, `lorebook.json` and the openings and reports,
against `scripts/sandbox-contract.json`: invalid patterns and flags, patterns
that match the empty string, replacements over 512 KiB (UTF-8 bytes) and rule
sets over 32 MiB, card CSS over 512 KiB, blank `find`, duplicate ids, unknown `sdk` capabilities and
event names, `sdk.off`/`once`, `sdk.vars`, module syntax outside `type="module"`, `await` before a
send, invalid save keys, `data-*`/`aria-*`/`role` on author elements, `on*`
inside `<svg>`, CJK angle-bracket tags, `hc-*` components, `{{random}}` with
the wrong separator, concatenated asset paths and missing asset files, the
sandbox API on a classic-page card, and a marker a rule consumes that the
definition, output contract, a constant Lorebook entry or an opening never
mentions (the panel would show once and never update). Errors fail the run;
warnings do not.

## The CLI loop

The complete manual is `https://cli.hearthroom.club/llms-full.txt`; every
command accepts `--json`, and an error is one JSON object `{ "error", "detail" }`
with a non-zero exit code (no other error identifiers are documented: read
`detail` for the section, field or limit it names).

```
hearthroom auth login --no-wait --json            # one-time code; then auth login --resume; HEARTHROOM_TOKEN for unattended runs
hearthroom card init <dir> --language L | card import <file…> --language L   # L: zh-Hant zh-Hans en ja ko; ST PNG/JSON/CHARX, Fengyue/RiliAI JSON, MMD set; both write AGENTS.md
hearthroom card check <dir> [--replay f…] --json   # local, free: rules, markers, sdk use, protocol health per marker (same numbers as the toolkit's check-card.mjs)
hearthroom card preview --check <dir> [--from-history f…] [--json]   # local, free, needs Chrome: screenshots of every state, contact.png, findings.json under preview/shots/
hearthroom card preview <dir> [--open]             # offline preview with the real chat shell (fetched from the site and cached; same CLI release; shows the deployed shell's behaviour)
hearthroom lorebook build <dir> | lorebook check <dir>   # worldbook/*.md sources → lorebook.json; drift, keyword collisions (same CLI release)
# one entry per file ("_" files skipped); a source's `order` sets the entry's place in lorebook.json and is not stored;
# from CLI 0.12.22 subfolders are read, "_" folders skipped, and a second frontmatter block in a file is an error
hearthroom lorebook entry list|get|add|update|delete <dir> …  # CLI 0.12.33+: read or edit one remote Lorebook entry on an owned card without touching other entries or book metadata
hearthroom card status <dir> --json                # what the folder is linked to, which sections changed (before CLI 0.8.2, rules that build asset paths at runtime showed authorAsset changed right after a push; submit warned the same)
hearthroom card push <dir> --dry-run --json        # what would be sent, without sending
hearthroom card push <dir> --validate --json       # private trial card + validation report
hearthroom card validate <dir> --push --strict --json   # re-push and fail on warnings too
hearthroom card render <dir> --push --opening N --json  # one opening after display rules; --html f writes the raw string
hearthroom play <dir> --new-session --greeting N -m "…" --allow-spend --json   # one real turn; spends credits
hearthroom play <dir> --history --limit 20          # read the conversation and latest operation back (free)
hearthroom play <dir> --continue --allow-spend --json  # CLI 0.12.8+: continue saved Agent preparation; charges new usage
hearthroom wallet --json                           # balance before a cost stance
hearthroom card pull <roleId> [dir] --force        # bring the provider's copy back; --force overwrites local files
hearthroom card push <dir> --create                # only when asked: keep it as an owned card, unlisted by default
hearthroom card push <dir> --prune                 # delete CLI-managed Lorebook entries removed from the local file
hearthroom media models | media generate … --allow-spend   # image models and paid generation (Generating images)
hearthroom models | tags --preset [--lang <loc>] | tags --zone zh | search | media ls|upload|mv|rm | upgrade --check
```

- CLI 0.10.1 and later batch Lorebook writes and save card/book IDs and progress in
  `.hearthroom/state.json`; keep it and rerun the same command to resume. Unknown
  outcomes are read back first; ambiguous results stop for inspection. From CLI 0.12.32,
  `state.json` also tracks the bound Lorebook `version`, book `name` and per-entry digests:
  `push` targets the card's latest bound Lorebook, sends only modified entries, omits book
  metadata unless `name` changed (preserving online `description` and `tags`), and stops on
  `409 version_conflict`, a deleted tracked entry or a bound-book change instead of overwriting online edits. Pass `--force` only when the author wants local Lorebook files to overwrite online changes; even with `--force`, `push` writes to the current online bound book rather than rebinding a detached one.
- From CLI 0.12.33, `hearthroom lorebook entry list|get|add|update|delete` operates on one remote entry of an owned card's bound Lorebook (`<entry>` matches `id` or unique `name`; `--file` accepts a Markdown source or entry JSON, and field flags patch individual fields). Writes send `expectedVersion` from `.hearthroom/state.json` (or `--expected-version <n>` after inspecting live entries on a `409` conflict), never send book `metadata`, and update that entry's content, digest and `version` in local `lorebook.json` and `.hearthroom/state.json` so a subsequent `card push` treats it as already synced (`worldbook/*.md` is not rewritten automatically). Use these commands when multiple people or an agent edit the same Lorebook concurrently.
- Long entries without author groups split for upload; push reports the entry, limit and part count.
  The first part updates the existing entry; later parts reuse IDs from `.hearthroom/state.json`. Source files and IDs stay unchanged. Obsolete split parts are removed; other known removals need `--prune`, while unknown remote entries need explicit author cleanup.
  Existing `groupId` / `groupOrder` values are preserved. Parts count toward the trial limit (currently 1000). `card push --create`
  saves a larger owned card, unlisted by default; anyone with the link can play its latest saved content before review.
- Pushing, validating, rendering, importing, pulling and browsing are free.
  `play -m` and `play --continue` generate and need `--allow-spend`; so does
  `media generate`, which spends eligible credits per image.
- A trial card expires three days after its last push; an account holds at
  most five (`--evict` frees the oldest). The site's inventory does not list
  trial cards, but their play link works for the author.
- Consecutive `play` calls on the same folder continue one conversation: the
  first call opens it, later calls resume it, and the folder's sync state
  remembers it. `--new-session` starts fresh and archives the previous conversation
  if it has a user message; otherwise it discards it. To preserve an empty failed
  session for troubleshooting, do not follow it with `--new-session`.
  `--greeting N` (0 = main, 1.. = alternates) applies only to new conversations:
  use `--new-session --greeting N` for an alternate. Independent probes and retests
  start fresh after evidence collection; Continue probes retain the interrupted conversation and preparation.
- CLI 0.12.8+ `play --continue` uses only the latest operation when its state
  is `failed_retryable` or `stopped`, it is an Agent turn, and `allowedActions`
  includes `continue`. It carries the original user message and saved preparation
  into a new operation; it does not add another user message. Missing status,
  progress or source text fails closed. Use `--history --json` to inspect the
  operation first. Do not combine Continue with `-m`, `--new-session`, `--history`,
  `--stop`, `--agent` or `--greeting`. Omit `--model` to keep the interrupted model,
  or pass another supported model. New usage is charged even if continuation
  fails; earlier charges remain. Do not loop Continue against unchanged failures.
- Turns carry the card's `language` from `card.json`; without one the
  provider replies in English. `--language` overrides it for the turn,
  `--model` picks a model from `hearthroom models`, `--thinking` sets a
  thinking depth where the model supports it, `--show-thinking` prints
  reasoning deltas, `--stop` cancels a reply. With `--json`, every server
  event is printed as one JSON object per line. Model usage is charged even
  if a reply is safety-blocked, refused for its content, reaches the output
  limit, or is stopped, including when no reply text is shown. Platform errors
  (including deployment interruptions) are not charged, nor is a reply whose
  model service fails or drops before any thinking or text; read the final
  `settled` and `chargeCredits`, not the reply state. A reply left incomplete keeps the conversation busy:
  further sends and `--new-session` return `409 chat_operation_conflict` until
  the server lets go (about two to three minutes in CLI 0.5.0; `--stop` did
  not release it sooner), so poll `--history` before retrying. Turns sent with `play` do not pass
  through the play page, so display rules and scripts are not exercised by
  them; use the offline preview or the play link for the screen.
- `card validate --json` returns `status` (`pass` | `warning` | `blocker`),
  `blockers`, `warnings`, `suggestedFixes` and `tokenBudget` with
  `roleDescChars`, `roleDetailDescChars`, `roleWelcomeChars`,
  `customInstructionsChars`, `roleOutputContractChars`, `totalChars`,
  `estimatedTokens`, `welcomeToDetailRatio` and `limits`. `roleReadmeChars`
  (CLI 0.8.4 prints it as `intro`) is reported but left out of `totalChars`
  and `estimatedTokens`, since the introduction never reaches the model. There is no count
  or limit for `talkExample` in the report.
- `card pull <roleId> [dir] --force` replaces local authoring files with the remote copy; it does not merge edits. When optional reads succeed, pull removes absent Lorebook/rules files and obsolete immediate alternate-opening Markdown files; older CLI releases can leave these behind. When `worldbook/*.md` sources exist, pull updates `lorebook.json` only and warns to sync `worldbook/*.md` before running `lorebook build`. For comparison, pull each remote card into a fresh folder and apply wanted changes to one complete, versioned source. Resolve pull warnings before pushing.
- A folder remembers one default target. After `--create`, `--to` or pulling an owned card, plain `push` updates that owned card. Switching to another owned card requires `--to <id> --force` and sends the source's current content, including earlier edits still in its files. It does not merge remote versions. Keep a separate trial folder with its own sync state; there is no `--trial` switch. A pulled trial lacks the original trial key, so its next plain push creates a new trial slot.
- `push --create` makes an owned card, unlisted by default. Anyone with the link can play its latest saved content, including changes that have not passed review. On a folder already linked to an owned card, `--create` makes an additional card. `card status` shows the link.
- `card.json` `language` is required (CLI 0.7.5+: `push` and `check` refuse a missing value or bare `zh`); a Chinese card can switch `zh-Hant` ↔ `zh-Hans` after creation (CLI 0.7.7+ pushes it). It also selects the Lorebook
  entry length limit (the value is not documented; read validation warnings).
- CLI 0.5.0 mishandled `push --create` after a trial push (an empty private
  card), `play --greeting N` and `card check --replay`; 0.5.1 fixed all
  three. A card created with 0.5.0 whose `tokenBudget` counts are 0 needs a
  push with `--force`.
- An MMD rules file marked `chatVersion: 1` imports as `pageMode: sandbox`, and
  one without it as `classic`; trial cards keep `pageMode` and `cardFormat`.
  Its `pageDepth` 1/0/under becomes `mountLayer: under`, otherwise `over`;
  `statusbar` becomes `mountTrigger`; `beginning` becomes the opening. On the
  website, partial sets merge only supplied parts into the open draft and
  `personality` in a six-key file is ignored; in the CLI, `personality` fills
  `definition.md` when no separate text file is given. Both keep `markdownOnly`
  rules, skip `promptOnly` rules with a note, append `hearthroom-mmd-dock-off`
  when under 1,000 rules, and drop remaining SillyTavern-only regex fields
  (`trimStrings`, `runOnEdit`, `substituteRegex`, depth limits; noted in the
  CLI).
- A RiliAI (`talkaicc.com`) card, chat-settings or `rili-mod` export imports as
  `pageMode: sandbox` and `openingMode: page`, writes `injectStyles` to
  `card.css` (`cardCssDialect: "rili"`), converts `memorySchema` into `plain`
  card variables plus `pathRules`, and rewrites `renderTemplate` into
  `panel.hbs`; standalone `lorebook.json` imports as a Lorebook part. Source-only
  fields (`cover`/`background` keys, `cardsVoices`, `options.items`,
  `suggestionsPrompt`, `assistantPrefill`, `modelSettings`, `enableSafeguard`,
  Lorebook non-chat `triggerRange`/`impactRange`/`probability`/weighted entries)
  are listed in the import report.

## Game cards

A game card is any card, classic or sandbox, whose `card.json` carries a `game`
declaration.
The CLI guides are `https://cli.hearthroom.club/guides/games/` and
`/guides/sources/`; `hearthroom game init|check|test`, `hearthroom component …`
and `hearthroom media manifest` are in the manual.

**Declaration.** `game: {engine, tags, promoImages?}`. `engine` is `phaser`,
`three`, `dom` or `none` and is never shown to players. `tags` is 1–20 distinct
Steam tag IDs (Steam's `tagid`) from the catalog the CLI pins, in the author's
order; required. `promoImages` is 1–8 card-relative PNG, JPEG or WebP files,
2 MiB each (16:9, long side ≥ 1280 px recommended), uploaded to the media
library under either hosting and reviewed with the card. Public cards still
need a platform preset tag in `tags`. A classic card is checked only for the
declaration, genres and promotion images; no component, card tool, context or
variable is required. Omitting `promoImages` keeps the saved images;
`"game": null` withdraws the submission and keeps them, so a later submission
without `promoImages` reuses them in order and a new list replaces them.

**Game label and board.** A reviewer plays the card and decides by ordinary
judgment whether the card is a game; no definition or technical
requirement applies. The label is separate from card approval and bound to the reviewed
version; a new version waits for its own confirmation while the public version
keeps its label. Confirmed cards appear on the Games board (same heat and
ranking as the main board, no prizes) and show their promotion images on the
card page. Players who have played a card vote on up to 5 genres; the card page
shows the author's genres and any with 3 or more voters, top 5 first. Sexual
Content, Nudity and Hentai are hidden while adult content is off.

**Components.** `hearthroom.lock.json` at the card root records each
component's id, version, source repository, commit, manifest SHA-256, folder
(`assets/components/<source>/<name>@<version>`) and file hashes; `component
add` writes it after verifying every file. Components are copied in at build
time and run with the card's own script permissions; nothing loads from a
source during play. `official/…` and `community/…` ids resolve through the
platform catalog: `official` (`hearthroom/components`, MIT) holds the five
stable core components (`game-core`, `engine-phaser`, `engine-three`,
`engine-godot`, `multi-context-table`), while `community`
(`hearthroom/components-community`, MIT / Apache-2.0 / BSD-2-Clause /
BSD-3-Clause) is the primary iteration channel for all other components and
also carries the five core components on the same SemVer line. Community
maintainers review pull requests; merges auto-tag and auto-index into the
platform catalog, and verified core releases are manually promoted to
`official`. A card cannot lock both `official/<name>` and `community/<name>`
for the same component. Any other source name resolves only through the
signed-in account's source list (up to 20; `official`, `community` and `gh` are
reserved) and its Git tag `<name>@<version>`. A component's entry file is at
most 2 MiB, its files 20 MiB in all, its cover and up to 4 screenshots 512 KiB
each. Source and component `README.md` (and `README.<language>.md`) are shown
up to 64 KiB; the source index `hearthroom-index.json` is at most 512 KiB.

**Stage as canvas.** The play stage and sandbox host act only as a canvas
providing SDK capabilities; they do not render game-specific UI or change
shared behaviour across other cards. Build gameplay UI and wrappers (such as
an in-game model picker) inside components on top of existing SDK capabilities.
When a component needs a foundational capability the stage does not yet expose,
request that base capability instead of adding UI to the stage.

**Launching.** Display rules turn relative media sources into `data:,` and take
only `https:` for an external `<script src>`, so a game starts from an inline
`<script type="module">` rule that resolves asset-manifest paths against
`location.origin` and `import()`s them; `game init` writes that rule.
`assets/manifest.json` (from `hearthroom media manifest`) lists every asset's
path, size and SHA-256; push writes the hosted URL of each entry into the
launch rule.

**Library hosting** (`hosting: {"assets": "library"}`, the default). Library
files answer the card's sandbox origin with `Access-Control-Allow-Origin: *`,
so `fetch` (JSON, WASM), `import()` and WebGL textures loaded with
`crossOrigin = "anonymous"` work. `new Worker(libraryUrl)` does not: workers
may start only from the page's own origin or `blob:`; start a blob worker and
`importScripts`, `import()` or `fetch` the library file inside it. Card
avatar and background URLs do not answer the card's origin and cannot be
fetched or used as textures.

**GitHub hosting** (`hosting: {"assets": "github", "github": {"repo",
"ref", "root"}}`). Push pins `ref` to a commit, checks each manifest entry's
size and SHA-256 there and has each file signed; nothing is uploaded and the
platform keeps no copy. Files are served at `<card sandbox
origin>/gh/<owner>/<repo>/<commit>/<path>?h=…&n=…&s=…`. Images and audio
requested by elements may be redirected to GitHub where the player's region
allows; `fetch`/XHR, scripts, workers, styles and fonts are always proxied
(`&relay=1` forces the proxy). `fetch` straight to GitHub is blocked by the
sandbox. JavaScript entries must be single bundled files: relative imports and
relative references inside files (atlases, `url()`) do not resolve. Public
repositories and Git-tracked files only, up to 100 MiB each, the media
library's formats; no LFS, release attachments or private repositories. Errors
are JSON `{"error": {"code", "retryAfter"?}}` with `X-HR-Relay-Error`:
`bad_request` 400, `not_registered` 403, `blocked` 451, `type_not_allowed` 415,
`hash_mismatch` 409, `source_missing` 404, `source_rate_limited` 503,
`too_large` 413, `source_unavailable` 502.

**The official game core** (`official/game-core`) keeps its saves in
`sdk.save` keys `hg-meta`, `hg-pending` and `hg-0`…`hg-5` (one snapshot up to
three 64 KiB chunks), leaving 2 of the card's 10 keys to the author, and
carries an 8 KiB replay record in each context call's `vars`, which the model
reads and which counts as input.

## Publishing

### Community visibility

For a folder linked to an owned card, `hearthroom card visibility get <dir>
--json` reads the server's current `workVisibility`. Change it with `hearthroom
card visibility set private <dir>`, `set unlisted <dir>` or `set public <dir>`:

| Value | Who can use it |
|---|---|
| `private` | The author and players who have already played this card can continue conversations or start new ones, with normal charges. People who have never played it cannot open it; it stays out of public listings. |
| `unlisted` | Anyone with the link can play and comment; the card stays out of Discover, rankings and search. Sharing exposes the latest saved content, including changes that have not passed review |
| `public` | Players use the approved version. An unchanged, still-approved version can be restored; changed or unprovable content requires review |

Previous players retain play access to versions they have played and approved versions of the same work. If they played the source version while it was unlisted, they keep access to that source version. Other drafts or versions awaiting review that they have not played remain private. Play access does not grant access to the author's private instructions or permission to export the configuration.
Changing access preserves the card, heat, comments and favorites and does not
repeat first-publication rewards. Ordinary `card push` updates content without
changing access or submitting for review. A `review_required` response from
`visibility set public` keeps the current access; only an explicit author request
allows `card rate` and `card submit` to continue the review workflow.

The CLI saves the operation key and original intent before sending. A 202,
timeout or 503 leaves the result unconfirmed. Keep `.hearthroom/state.json`, run
`card visibility get <dir> --json` to read back the saved operation, and repeat
the same `set` only to resume with that key. Do not replace an unresolved intent
with another target. Unconfirmed results have a nonzero exit code and structured
`visibility_unconfirmed` plus a hint; they are not confirmed failures.
 A Creator Season reward can require the card to stay public for a configured period. The owner's `workVisibility.rewardRetention` reports `publicUntil`, `days` and actual `recoveryCredits`. During that period, private and unlisted changes return `card_reward_public_locked` with the deadline. Read the returned date rather than calculating it from a campaign's current settings. Deleting through the website or API requires explicit confirmation of the actual reward recovery; insufficient eligible available credits prevent deletion. Platform moderation follows its separate rules. Do not promise a visibility change or reward-free deletion before the server's deadline.
Arkolink Console manages agent configurations through its own workflow. Use the
community website or CLI to set community visibility. The provider
has no tool-protocol transport for these controls; use the CLI from a shell.

### Public card statistics

`hearthroom search --json` and `hearthroom card view <id> --json` can return `qualitySignal` for an approved card. `lengthCharacters` is the rounded effective character count of its settings, instructions, example turns, openings and enabled bound Lorebook text. Identical text counts once. Opening pages, rules, panel templates and styles are outside the count. Zero means under 1,000 characters. Null means no snapshot is available.

`deepPlay.rate` is the percentage of qualified players who completed at least 5 player-sent turns, rounded down to a whole number from 0 to 100. The public signal omits cohort counts and is null until the sample meets the publication threshold. It excludes authors and sanctioned accounts, requires play across authors, and deduplicates active links between accounts sharing a device. It accrues going forward.

`GET /v1/cards/{id}/quality` returns detailed counts and presentation flags under the card's visibility and adult-content rules. The author's private settings, Lorebooks, rules and opening page remain private.

### Review and publication

`card push --create` makes an owned card that appears in the author's inventory, unlisted by default. Anyone with the link can play its latest saved content, including changes that have not passed review; it stays out of public listings. Trial cards remain private. Later plain pushes preserve the owned card's visibility. Creating a card does not submit it for review. The community service
freezes a version when you submit it for review through the website or `card submit`:
review applies to one frozen version of the card, submitted together with a
content-rating questionnaire; changing content makes a new version that needs
its own review. The questionnaire follows Taiwan's game software rating (All
ages, 6+, 12+, 15+, Adults only): the site computes the rating from the
answers, shows it on the card page, and hides only Adults-only cards from
viewers who have not turned adult content on. `GET /v1/rating/questionnaire`
on the site lists each question and the rating every answer leads to; answer
for the strongest content the card is built to produce, counting the
definition, openings, Lorebook, images and what it steers the AI to write. A
card that lets the player date or marry a character is at least 12+.
Reviewers reject a rating lower than the content. From CLI 0.8.0, `card rate`
writes the answers to `rating.json` and `card submit` sends the card.
`card review-status <dir> --json` (or `--role <id>` without a folder) reads only your own card: `publicVersionId` and `latestSubmission` are separate; the latter has its `id`, `versionId`, `submittedAt` (Unix milliseconds), `kind` (`first` or `re`), `status`, `rejectionReason`, `updateKind` and `silentUpdate`. No history is `null`; legacy version/update metadata can be `null`, and superseded reviews keep that status. `card submit --json` returns `submissionId` and `submissionStatus`, initially `pending`; a retry of the same operation returns its current status. The listing `status` can remain `approved` while an update waits for review. `card withdraw <card-id|dir>` (or `--role <id>`) calls `POST /v1/me/cards/{id}/submissions/withdraw` to withdraw your current pending author submission from the reviewer queue while leaving any approved public version and the card's current visibility unchanged; already decided submissions and reviewer-initiated re-reviews cannot be withdrawn (`409 no_pending_submission`). These fields require a community service with the author review-status and submission withdrawal APIs.
For public cards, players get the approved copy (text, display rules and
Lorebook) until an update is submitted and approved. Pushes update the author's
draft without changing the public version. For unlisted cards, anyone with the
link can play the latest saved content, including changes that have not passed
review. Private cards remain playable by the author and previous players, under the version boundaries described in Community visibility above.
The author can play the draft at `/play/<id>?mode=source` (printed by `card push`
from CLI 0.7.2, "Play draft" on the card page). The plain `/play/<id>` and the
card page's Play follow the card's current community visibility; a `?share=<code>`
on either reaches the card's scripts (see share links under Chat pages), so the
author can test a context on the draft with `?mode=source&share=<code>`. The card page
and My Cards
flag unsubmitted edits, including edits to only display rules or the
Lorebook. Before CLI 0.8.5, `card submit` could resend an unconfirmed
submission's operation id after a new push, and the site answers a known id
with the version it made then (the old version id, edits still flagged).
From 0.8.5 a push in between starts a new submission.

Each new review submission must contain more than 3,000 counted characters, meaning a minimum of 3,001, across the
character definition and the content of enabled always-on Lorebook entries. The two parts contribute to one combined
total; neither has a separate minimum.

The count is based on Unicode letters and numbers after NFC normalization. English is counted by character, not by word.
Spaces, punctuation, symbols and emoji do not count. HTML tags, comments, script and style contents, template variables,
Markdown link destinations and images are excluded; readable link text counts. Markdown code blocks are not excluded as
a whole: their letters and numbers still count. Entry names and keywords, opening messages, example conversations,
custom instructions, disabled entries and entries that are not always on do not contribute to the minimum.

The service checks the actual version submitted for review. With the CLI, push local changes before submitting; unpushed
edits do not count. This rule applies to new review submissions and does not retroactively remove cards that are already
public. Meeting the character minimum does not guarantee review approval.

### Silent updates and changelogs

Updates submitted for review are silent by default; saving a draft or running
`card push` does not notify readers. Use `card submit <dir> --notify
--update-note "Added two side endings and revised the opening choices."` only
when the author explicitly chooses to notify readers. A request to fix a typo
or bug does not imply permission to notify followers.

`--notify` requires a public changelog: at least 10 non-whitespace Unicode
code points and at most 500 code points in the complete normalized text.
CRLF/CR become LF and surrounding Unicode White_Space is trimmed; internal
spaces and line breaks count toward the maximum. A note without `--notify`
is rejected. The text is not translated or rendered as HTML or Markdown.

Notifications are created after the approved version actually becomes public,
for the deduplicated union of people saving the card and people following its
author, respecting their settings. Each card can issue one update notification
per three days; a cooldown refusal still permits a silent submission. Never
silently change a notified submission into a silent one. Keep the saved
operation and its original intent when the result is unknown instead of
creating another submission. Rejected or withdrawn reviews do not notify.

The card introduction page retains each public version's date and type, with
the changelog on notified versions. A later silent update does not erase old
logs. Existing access and adult-content restrictions apply. Device push and
Discord delivery depend on subscriptions or opt-in; they are not guaranteed.

Reviewers see a similarity score for the definition against other submitted
and approved cards (reviewers only; the author's own other cards are
excluded). Originality of the definition text matters.

## Costs and boundaries

Generation spends the player's credits at the provider's model rates; the
`play` billing rules above apply to ordinary and agent mode turns.
Drafting, validating and rendering cost nothing beyond the agent's own
usage. Work on trial cards or cards the author has authorized you to edit. New owned
cards default to unlisted, so anyone with the link can play the latest saved
content before review. Follow the author's existing editing authorization;
run --create only when asked, and do not submit for review or change visibility
automatically.


## Authoritative message history

`sdk.history` (classic cards: `stage.history`) reads the whole conversation and reports
every change: Stage API topic `history` ([where to read it](#chat-pages)). An
unavailable, reset or failed read means the state is unknown, not that the history is
empty. Never forward what it returns into a share code, a QR code or a log.

## Godot 4 Web game cards

- Supported engine value in `card.json` `game.engine`: `godot` (alongside `phaser`, `three`, `dom`, and `none`).
- Supported exports: Godot 4.3+ **GDScript** projects exported for **Web with Thread Support disabled** (single-threaded, Compatibility Renderer). C# Web exports and multi-threaded (`SharedArrayBuffer` / COOP+COEP) exports are not supported.
- Hosting and formats: both `library` and `github` hosting accept `.js`, `.wasm`, and `.pck` up to **100 MiB** per file (`github` hosting is recommended for large `.wasm`/`.pck` files). Provider media library detects `.pck` from its `GDPC` binary header (`application/x-godot-pck`, `data` kind); the GitHub relay serves `.pck` as `application/octet-stream` with `nosniff`.
- AI turns and content boundaries: use `official/engine-godot` (`createGodotAdapter` + `addons/hearthroom/hearthroom_bridge.gd`) to connect GDScript to `official/game-core`. AI turns run directly via `Hearthroom.run_turn(steps)` without upfront quote barriers or canvas cost estimates; model selection belongs to the host stage control bar and `card.json` `model.prefer`. The bridge never exposes raw `sdk`, `window.parent`, `postMessage`, lorebooks, regex rules, or system prompts to Godot.
