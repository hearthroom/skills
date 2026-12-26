# Hearthroom platform facts

Every platform claim in this toolkit comes from this page or a contract it
links to. If a fact is absent from those references, say "not documented".
See also [author recall details](cli-workflow.md#author-lorebook-recall-details). The community
site's card authoring guide (`https://sukisuki.ai/en/guide.md`, the Markdown of
`/guide`; `/guide.md` and `/<locale>/guide.md` for other languages) and the CLI manual
(`https://cli.hearthroom.club/llms-full.txt`) are the primary sources.

## Where these facts come from

The [public Hearthroom sandbox contract](https://github.com/hearthroom/hearthroom/blob/main/web/public/contracts/sandbox-contract.json)
describes the pinned Stage version. This toolkit keeps a copy in
`scripts/sandbox-contract.json`. For author-facing details, use the contract,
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

`card.json` may declare `tools:[{name,description,schema}]`. Omit to preserve a stored declaration; `[]` clears. Push/pull and local CLI checks retain it for owned and trial cards. Definitions remain author-private; neither `hello.card`, public card details nor presentation assets expose tool descriptions or schemas.

A new sandbox SDK exposes `sdk.message.capabilities()` → `{tools:boolean}`. Feature-detect it before `sdk.message.send(text,{tool:'report_turn'})`: old JavaScript SDKs may ignore extra arguments. The flag says the SDK supports tools, not that the current model does. Before sending, read `sdk.model.get().capabilities` and select a tool only when both `tools` and `forcedTools` are `supported`; re-read on `model:change`, including capability-only changes. `unknown` means no matching measurement for the selected lane and thinking setting. Treat missing fields, `unknown` and `unsupported` as a reason to offer ordinary text, without starting another paid call. Ordinary text still has its normal usage charge. No option means ordinary text; a turn selects one declared name and cannot overwrite its schema. Effective Agent/world mode plus a tool, or an unknown name, is refused before spending. If this lane has not been verified to support forced tool calls, the turn runs as ordinary text on the same model and returns `toolCall:null` with `reason:'unsupported'`. The server never switches model or supplier silently.

One model call may return prose and a tool call, or only a tool call. Prose follows the player's streaming preference; arguments arrive only at terminal completion. Terminal `message:new`/`message:mount`/`message:done` payloads and `sdk.history.list({content:true})` may include `toolCall:{name,args,valid,error?}`; valid args are an object, invalid args an inert raw string. Do not evaluate or render raw args as HTML. The send Promise resolves once the server accepts the turn, not at the model's terminal completion. A send the server refuses before the turn starts rejects with an error code instead (for example `INSUFFICIENT`, or `CONTEXT_UNAVAILABLE` when `from` names a context that is hidden or not created yet); nothing was sent or charged, so handle it rather than waiting for `message:done`. Missing calls, multiple calls and interruptions return null with a fixed reason. For an unavailable model lane on a main turn, read `message:done.reasonCode === "service_unavailable"`. That payload also has `toolCall: null` and `reason: "interrupted"` for existing cards. An ordinary interruption has `reason: "interrupted"` and no `reasonCode`. If a main tool reply hits the output limit, `message:done` and `sdk.history.list({content:true})` carry `reasonCode: "output_limit"`, `reason: "interrupted"`, `toolCall: null`, and any partial `content`. Apply game actions only from a valid tool call. The event can have empty `content`. If the unsupported tool’s text fallback encounters the outage, `reason` remains `"unsupported"`. There is no execution loop, tool-result feedback or automatic retry; the card executes its own decision and writes any outcome into next-turn text.

The root-object JSON Schema 2020-12 subset supports types, properties/required/additionalProperties/propertyNames, enum/const, bounds, anyOf/oneOf/allOf and local `$defs`/`$ref`; no remote/cyclic references, unknown keywords or duplicate keys. Limits: 16 tools, names `^[A-Za-z][A-Za-z0-9_]{0,63}$`, description 2 KiB, schema 32 KiB/depth32 each, declarations128 KiB, arguments64 KiB; a number in arguments or a schema is at most 64 characters with its exponent in float64 range. Platform names `submit_reply`, `write_draft`, `finish_preparation`, `record_format_notes` are reserved. Game legality, costs and turn settlement remain the card's work; dynamic per-turn schemas are unavailable.

A tool-only output counts as one AI message. `data-lt-reply="tool-only"` marks its retained row; the empty avatar/name/bubble is folded by the platform layer while each row keeps its menu and only the latest keeps regeneration. Invalid data is not displayed by the platform. Reload, late subscriptions and virtualization retain results; content=false history never returns arguments. Manual prose editing clears the result; regeneration replaces or restores it, forks preserve it and rollback/deletion/reset follow the message. Same-shell scripts already share message access; no script-level isolation is promised.

CLI: `hearthroom play ./my-card -m "Choose a move." --tool report_turn --agent off --allow-spend --json`. Fixed-turn price remains one price per turn, dynamic price uses full usage including arguments; invalid results do not erase real usage. Existing Stop/system-failure exemptions remain. Model-list API variant `capabilities` fields `tools`, `forcedTools`, `jsonSchema` and `imageInput` are measured supported/unsupported/unknown, with per-thinking-depth projections. Strict native response format and image input are separate end-to-end capabilities; Agent eligibility stays separate. An old Provider is rejected before the CLI sends a selected tool. External clients use the CLI plus skills.


## Card contexts

A context is a separate model conversation a card declares next to the chat itself (`main`): its own history, private preset, Lorebooks, tools and, optionally, model family. Use one when a part of the card must reason only from what it is given (one faction, one character, a rules referee) or must answer in its own format. The player's chat page shows each context the card has used as a tab beside `main` (the main tab's player-facing name is "主對話" in Traditional Chinese); a context's output never enters `main` unless the card's script sends it there. A provider enables the feature as a whole. Until it does, `hearthroom card push` refuses contexts and `sdk.capabilities().contexts` is false (negotiation and the `NOT_SUPPORTED` rule are under "Negotiated contexts" below). Only sandbox pages have `sdk.context`; classic pages do not. This feature has no tool-protocol server, because the provider offers no such transport: external agents use the CLI and these skills.

**Declaring.** `contexts/<id>.json` plus a preset file beside it; the CLI sends the preset document, never a path, and pushes it with the card version. `id` is 1–64 ASCII letters, digits, `_` or `-` and not `main`; `name` is the tab title the player sees (1–100 characters, best under 16); a card declares at most 32 contexts. The card folder guide (`https://cli.hearthroom.club/llms-full.txt`, "contexts/ and named Lorebooks") has the field table. In short: `preset` (required), `tools`, `worldbooks`, `playerLore` (`deny`/`allow`), `history`, `assembly`, `include`, `stream`, `model.family`, `model.prefer` (1–5 `modelId` or series names from `hearthroom models --author`, never provider lanes; card-level `card.json` `model.prefer` sets the card default for main chat and inheriting contexts, while context-level `model.prefer` overrides only that context; a player's host-panel choice overrides all following contexts while preserving explicit per-context `sdk.context.setModel` choices; tool capability is enforced only when a call actually carries tools), `playerPersona`, `input` (a JSON Schema in the card tools subset, up to 64 KiB, with cost caps: at most 1,024 regular-expression instructions in total, 32 non-string `enum`/`const` values, 1,024 string `enum` values, and schema nodes plus `required` keys within min(256, 768 ÷ `maxBytes` in KiB), so 48 at 16 KiB and 12 at 64 KiB; anything over is rejected at push), `contextBudget`, `maxOutputTokens`, `maxChargePerCall`, `thinking`, `voice`, `visible`. `thinking: "off"` runs without thinking on models that can turn it off (faster, the whole `maxOutputTokens` goes to the reply); a model that decides for itself keeps thinking and gets room on top of `maxOutputTokens`, and a context with tools keeps the default unless forced tool calls were measured with thinking off; `default` or omitted keeps the model's setting. `voice` picks the platform-owned voice guide injected into the cache-stable pre-history prefix (counted in preflight/quotes, never stored in presets or pulled files; put `{{voiceSlot}}` in the preset to choose placement, or omit it for the default pre-history slot; expands empty for `"none"` or when the preset declares `{{writingStyleSlot}}`): `"dialogue"` (default when omitted) for natural spoken lines/quips/verdicts without altering JSON or tool parameters, `"narrative"` to reuse `main`'s default writing guide, or `"none"` for pure compute/JSON with zero voice tokens. The preset is a complete copy of the custom preset feature, the same document with the same node placement (insertion by depth inside the history is not supported, as in a custom preset): the history marker is where the context's history goes and the new input sits at the latest-message position after it. Segments with per-call macros and `include` text are placed after the history, so keep what repeats at the top; the platform keeps a context's prefix cache stable only when it assembles the history. The platform adds its language rules and safety text, which cannot be removed, and by default restores the player's persona. `playerPersona: "omit"` leaves the persona out and keeps only the player's name; the safety text cannot be turned off. What the player's own settings add to `main` (response preferences, standing instructions, notebook, card values, custom system prompt) never enters a context; pass what a context needs as `vars`. Push rejects fixed material plus `maxOutputTokens` above the declared `contextBudget`, using `64000` for that check when the field is omitted. A declared `contextBudget` sets the seat budget when the player has no tier and caps any tier they select. Omit it to allow the full selected tier or the main-chat default when the player has no tier. Explicit `contextBudget: 0` is invalid. An omitted field stays omitted on save and readback. Previously saved values stay in effect until the author saves a new declaration. Push first runs the author-only `POST /open/v1/role/context-preflight` (`role.write`), which returns each context's compiled fixed-prefix size and provider-estimated credits before anything is written; the CLI never prices locally.

**Running.** `sdk.context.run(id, vars, opts)` resolves when the call ends with `{callId, status, text, toolCall?, reason?, reasonCode?, charged, settled, inputTokens?, cachedTokens?, blankReply?}`; `status` is `complete`, `interrupted`, `stopped`, `failed`, `moderated` or `discarded`, and `inputTokens`/`cachedTokens` are optional non-negative integers present only when the server reports token usage. Only a refusal before spending rejects. A model lane that becomes unavailable after admission resolves with `reason: 'service_unavailable'` and `toolCall: null`; the same reason is available in replay and the assistant entry. When a context tool reply with partial prose hits its output limit, the run result has `status: "interrupted"`, `reason: "interrupted"`, `reasonCode: "output_limit"` and `toolCall: null` together. The assistant entry preserves both reason fields. Use the returned `text` as partial prose. The script can run later steps that accept this partial text while the batch remains open and funded. Call `batch.close` when finished to release the unused reserve. When a forced tool call ends without invoking the required tool, the run result has `status: "failed"`, `toolCall: null`, `reason: "missing"` (no call, plain prose or a different tool) or `"multiple_calls"` (multiple tool calls), `reasonCode: "forced_tool_missing"` and `charged: 0`; replay and the assistant entry carry the same reason fields. One exception: when the context does not set `stream: true` and the whole reply is exactly the chosen tool's arguments as JSON, optionally in one code fence, it is taken as the tool call: `status: "complete"`, a valid `toolCall`, empty `text` and the normal charge. The tool's schema must have a required field and the reply may use only declared top-level fields. When the request carried several tools, only `{"name": <tool>, "arguments": {…}}` is taken. For the main turn, use `message:done.reasonCode` as described under Card tools. Use `charged` and `settled` to read the cost, and a new idempotency key for a new attempt. A reply of only spaces or line breaks counts as no text and ends `failed` (`interrupted` when the model only thought). When the model ends normally without writing any text or calling a tool, the settled result also carries `blankReply: {free, remaining, resetsAt}`: `free: true` means the blank reply itself was not charged (`charged` can still be above 0 when a recap ran before the call), and `remaining` is how many such replies are still free for the player that day when this one settled. `resetsAt` (ISO time) is when the count starts over; after it, show only whether this reply was charged. Each player gets a few free ones a day (days start at 04:00 UTC+8), shared between the main chat and context calls; later ones are charged as usual. A context call that ends with `reasonCode: "forced_tool_missing"` is already free, so it carries no `blankReply` and uses none of these. The field is absent for every other outcome, so treat a missing value as unknown and show nothing. Options: `instance` (a short key; each instance has its own history and memory, up to 64 per declaration and 256 per conversation), `label` (≤24 characters, set when the instance is created), `worldbooks` (a subset of the declared books, fixed at creation; a different list later is `CONFLICT`), `batch`, `messages`, `tool`, `idempotencyKey`, `onDelta` and `signal`. Streaming deltas arrive only when the declaration sets `stream: true`. One call per instance runs at a time (`BUSY`); `main` and other instances run in parallel, up to a platform limit (default 16). The page shows a bubble with the number of calls in progress. When its timing or number would give the story away (hidden roles, a night phase) and `sdk.capabilities().runningBubble` is true, `sdk.context.showRunning(false)` hides it and `true` brings it back; without the capability it is `NOT_SUPPORTED`. A reload shows it again, so declare it each time the card starts. Then put a stop control of the card's own on screen, and keep it there for the whole secret phase: one that appears only during a call gives away the same thing. Players can always stop everything from the card activity records in the chat's More menu, charges and records stay visible, and the bubble still appears while the platform pauses the card (`PAUSED`). `sdk.context.stop`, `list` (the context's recorded entries, each with `status`, `charged` and `settled`: `interrupted` means the model wrote part of the reply and `charged` covers what it used, `failed` means no reply), `instances`, `truncate`, `models` (`{models, selected, selectedThinkingDepth, selectedThinkingDepthLabel, selectedContextTier, contextTokens}`; each model `{id, name, lane?, family?, series?, vendor?, contextOptions?, contextTokens?}`. An entry in `contextOptions` gives `{value, tokens, label}`. Check for that field before showing tiers. The top-level `contextTokens` applies to the selected model and is `0` when following the chat), `setModel(id, modelId, {thinkingDepth?, contextTier?})` and `pickModel` complete the set. No call lists declarations, presets, Lorebooks or tools, and an unknown id, a disabled source and a denied call all return the same `CONTEXT_UNAVAILABLE`.

**History and assembly.** `history`: `append` keeps a growing history the platform compacts automatically; `none` makes every call independent; `window` keeps recent turns and drops older ones in one large step without summarizing; `{from:"channel", select:{audience, kinds?}, render, fold?:{marker}}` (platform assembly only, never compacted) builds the history from the card's shared event stream, so several seats follow one game while each sees only events whose `audience` shares a tag with its `select.audience` (details under "Shared event stream" in `https://cli.hearthroom.club/llms-full.txt`). `assembly: "platform"` is the default. `assembly: "client"` (CLI pushes only) makes the script send `messages` on every `run`: 1–1,000 `user`/`assistant` entries, 1 MiB, the last a non-empty `user`; nothing is compacted, and a request that does not fit is refused before spending. A context's `include` reads another context's or `main`'s visible dialogue text only (`{from:"main",turns:N}` or `{from:"<id>",instance?,entries:N}`), never its preset, Lorebooks or summaries. `main.assembly: "client"` in `card.json` does the same for the chat itself: the script registers `sdk.main.onCompose` and returns the round's `messages`; regeneration reuses the frozen messages, there is no Continue, Agent and world modes are refused, and prefix-cache stability is then the script's job.

**Tools and models.** A context may reference only card tools declared by the same source (the card's own, or the DLC's). A `run` may select one with `tool`; a context with one declared tool uses it by default. With several declared, a line and thinking setting measured to support `forcedTools` receives all of them in one fixed order, whatever order you list, so changing `tool` between calls keeps the cached prefix; a line that cannot force a named tool among several receives only the chosen one, and changing `tool` there misses the cache. Read `sdk.model.get().capabilities` first and select a tool only when `tools` and `forcedTools` are both `supported`; otherwise run ordinary text. `unknown` means no measurement for the selected line and thinking setting. A declaration's `model.family` limits the choice to one public family; the player's current model is used otherwise. When `sdk.capabilities().modelPicker` is true, `sdk.context.pickModel(id)` called from a click opens the player's own model picker for that context (the chat picker's groups, lines, reasoning depth, available context sizes and prices, limited to the lines the context allows; outside a click `UNAUTHORIZED`, a second one while open `BUSY`); the platform saves the choice and resolves `{model, name, lane, thinkingDepth, thinkingDepthLabel, contextTier, contextTokens}` (`thinkingDepthLabel` is the localized label, `contextTier` is the saved tier or `0` when unset, and `contextTokens` is the effective size or `0` when following the chat), `model: null` when the player chooses the "same as chat model" row (the choice is cleared; a model picked from the list returns its id even when the chat uses it), or `null` on cancel. Without it (older pages, `hearthroom preview`) it is `NOT_SUPPORTED`: draw a list with `models`/`setModel`. A reasoning depth saved with the model replaces the declaration's `thinking` for that context. An omitted or empty depth uses the declaration. `contextTier` takes a value from that model's `contextOptions`, or `100` to request the highest tier subject to the card's limits. A positive tier requires an explicit model. Passing `0` or omitting `contextTier` clears any saved tier. Options are capped by `contextBudget`, deduplicated and filtered by `maxChargePerCall`, with tiers at or below the unset seat budget retained. Saving a tier above the spend limit rejects with `CHARGE_LIMIT`. A stored tier that is no longer offered is treated as unset. Read the model's `contextTokens` for its effective size. Tier options are absent with the feature off and empty for models without an input limit. `setModel(id, '')` clears model, depth and tier. The server never swaps model or supplier silently; an unsupported pairing is `MODEL_UNSUPPORTED`.

**Cost.** `sdk.context.quote(id, vars, opts)` and `quoteMany(items)` (1–16) return `{model, expectedCharge, maxCharge, requestMaxCharge, compactionMaxCharge, generatedAt, expiresAt}` in whole credits without creating an instance or calling a model. `expectedCharge` prices the projected input and configured output budget at uncached rates before compaction (a local-assembly quote without messages uses the effective context budget), while `maxCharge` adds `compactionMaxCharge` to `requestMaxCharge` for batch funding (`batch.open`). The final charge follows actual usage, including any compaction that ran. `run` re-estimates before spending and returns `CHARGE_LIMIT` if the estimate passes `maxChargePerCall`. The platform requires no confirmation; do not show pre-turn upper-bound credit quotes or cap warnings to players before running a turn — let `run` execute directly (the backend enforces balance admission and returns `INSUFFICIENT` when credits are short, and actual settled charges remain visible in turn details/history). `batch.open({maxCharge, idempotencyKey?})` reserves one budget for several calls (`run` or `message.send` with `{batch}`); each draws from that reserve. A settled context call makes its unused reserve available for later calls in the same open batch. A main turn sent with `message.send(text, {batch})` also returns its unused reserve to the batch. Any unused reserve from its separate background memory job returns to the wallet. A shortfall returns `INSUFFICIENT`. `batch.close(batchId)` returns `{status: 'closing'|'closed', charged, settled}`, where `closing` means `charged` is not final yet. Later calls on a closed batch fail with `BATCH_CLOSED`. Quotes, `quoteMany` and `batch.open` together share one per-account limit (60 requests per minute by default); over it the server answers 429 with `Retry-After`, which the SDK reports as `RATE_LIMITED`. `quoteMany` counts one request per item (1–16) and is refused whole when the allowance is short; `batch.close` is not limited. Separately, the server watches how fast calls arrive: a steady, abnormal rate is logged, then pauses only the conversation that triggered it (`PAUSED`, with a retry delay); normal play and background calls are not capped by credit amount. The host reads the click gesture, not the script, and uses it for observation only. Compaction a context triggers is charged at the standard rate. Context calls are priced and settled like a main turn on the same model: an off-peak price applies to the quote and the call, fixed when the call is admitted; a clean finish with thinking but no answer ends `interrupted`; a reply the output limit cuts off before any text is free; a stop before any thinking or text appears is free, and a later one bills the input and the output written so far; a call that ends at its output limit bills reported output above it at the limit; a call silent for 2 minutes is stopped. A quote's `warnings` lists settings that will not apply as asked, such as `thinking_depth_unsupported` when the saved depth is not offered by the model. Pacing: All `sdk.context`, `sdk.channel` and `sdk.state` calls share the player's connection. A burst from many seats may wait its turn and still succeed; far more than play needs is refused with `RATE_LIMITED` and `err.data.retryAfter` (seconds), and a refused call did nothing. Wait that long before sending again, and never retry in a tight loop. Resend `run` with the same `idempotencyKey`, because a new key is a new, separately charged call. Keep the last `seq` and read with `afterSeq` when a call ends or the player acts instead of rereading everything on a timer, and reuse one `models` answer for seats with the same settings.

**Getting a result into `main`.** Nothing is written back automatically. The script decides: `sdk.message.send(text, {as:"card", from:{context, instance?, source?}})` sends a player-role message to `main` that the page marks as sent by the card, with "@" and the context's name when `from` names one; `sdk.state.set(patch)` writes card values (≤16 KiB, same types and limits as card values; `BUSY` while `main` is generating); or the script passes the result as `vars` to another context. Showing a context's output as an AI message in `main` is not available.

**Hidden contexts and privacy.** `visible: false` hides the tab's content and its export; call counts and credits stay visible to the player. It is not secrecy: the card's own script reads the recorded outputs, and a player with browser developer tools can too. Nothing in the player's page can read a declaration, preset, Lorebook name or entry, but every model output a player can see (a tab, or a message) is theirs to copy, and prompt injection can try to draw private material out of any model. Keep high-value private material out of any context with `playerLore: "allow"`.

**Workshop.** An author's DLC may declare contexts bound to its own Lorebook entries and its own card tools; a player extension may not. Use `source: <workshopId>` from `sdk.workshop.list()` (kind `dlc`) in every `sdk.context` call and in `from`; omit it for the card itself. A DLC context runs only while that DLC is enabled in the conversation.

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

`sdk.workshop.list()` (classic: `window.stage.workshop.list()`) returns a Promise
for `{items, openingSource}`. Enabled author DLC and showcased player extensions supply `workshopId`, resolved
published `version`, `kind` and zero-based player `order` (gaps may occur). The
opening source is `{kind: "base", index}`, `{kind: "workshop", workshopId,
openingId}` or `null` (unknown). It records the selected opening even after its DLC
stops applying. The identity projection omits private and universal extensions. Before a conversation starts
it returns `{items: [], openingSource: null}`; switching conversations during a
call requires reading again. This query uses no model credits.

### Switching author DLC from the card

`sdk.workshop.dlc` (classic: `window.stage.workshop.dlc`) lets a card show its
author's published DLC and switch one after a player's click. Player extensions
are not listed. The platform shows nothing, so the card tells the player what
changed. Neither call uses model credits.

`list()` returns `{items, canChange}`; `canChange` is false when signed out. Items
have `workshopId`, `name`, `summary`, `coverUrl`, `rating`, `version`, `kinds`
(`lore`, `display`, `opening`), `residentChars`, `enabled` (this conversation;
`null` before one exists), `enabledForNew`, `loaded` (its display content is on
this page), `defaultAttached` and `needsConfirmation`. Until an adult confirmation,
the name, summary, cover and rating are empty.

`set(workshopId, enabled, {beforeReload})` returns `{items, applied}`. During a
conversation it changes only that conversation; before one, the player's setting
for the card. `applied.lore` is `next_send`, `applied.opening` is `next_start` and
`applied.display` is `reload` when that part changes, otherwise `none`.

A DLC with display content reloads the card page once, on or off. Save the
current screen in `beforeReload` (5 seconds) and restore it at startup; if it is
missing, fails or times out, nothing changes. Lorebook-only and opening-only DLC
do not reload. `sdk.context.run` returns `BUSY` until the switch and reload end.

| Code | `data.reason` | Meaning |
|---|---|---|
| `UNAUTHORIZED` | `gesture`, `login`, `adult` | no click, signed out, or adult confirmation not completed |
| `HOST_DENIED` | `reload` | `beforeReload` missing, failed or timed out |
| `HOST_DENIED` | `default` | a default DLC cannot be turned off before the conversation starts |
| `HOST_DENIED` | none | unsupported host, or the DLC is unavailable |
| `BUSY` | `set`, `reply`, `calls` | another switch, a reply, or context results still arriving |
| `NETWORK` | none | outcome unknown; read `list()` or send the same value again |

### Author DLC Lorebook packages

An author DLC accepts up to 10,000 `lorePacks`. `scriptCanSwitchPacks` controls
script writes. Each pack has a stable UUID `id`, unique `name` (up to 12 characters),
optional `description` (up to 24) and `defaultEnabled`. Assign a
Lorebook entry with `worldbook[].packId`; an unassigned entry follows the DLC
switch. Keep IDs when renaming. When deleting a pack, clear its entry bindings in the same draft update.

After the conversation starts, `sdk.workshop.packs.get()` (classic:
`window.stage.workshop.packs.get()`) returns `{version, items}` for active author
DLC. Items contain `workshopId`, `canSwitch` and `packs` (`id`, `name`, `description?`,
`enabled`, `defaultEnabled`, `residentChars`). Lorebook entry data stays private.
When `canSwitch` is true, `packs.apply(version, [{workshopId, packId, enabled}])`
accepts up to 10,000 changes. Larger batches return `INVALID_ARGS`. Changes are
atomic, affect the next send and stay in the current conversation.
Authors can also use both methods in their own editor-launched DLC draft trial.
The draft supplies packages and permission. Read again after edits or `CONFLICT`.
Keep the card playable on `HOST_DENIED`. `NETWORK` leaves the result unverified.

## Card styles and display rules

`card.css` (the website's **Card styles**) is installed once per chat page,
without a match. Its 512 KiB UTF-8 limit is measured after asset URL rewriting. For cards and trial cards, `opening.html` has a separate 100 MB limit.
An empty file clears the stored CSS. It sits above platform
defaults and theme, below display rules; use rules for overrides.

### Common style variables

Both chat pages use these variables on `.canvas-root` in `card.css`:

| Appearance | Variable |
|---|---|
| AI bubble background | `--lt-canvas-bubble-ai-bg` |
| Bubble text (shared by AI and player) | `--lt-canvas-bubble-fg` |
| Player bubble background | `--lt-canvas-bubble-user-bg` |
| Input field background | `--lt-canvas-composer-field-bg` |
| Send button background | `--lt-canvas-send-bg` |
| Accent colour | `--lt-canvas-accent` |
| Font family (a CSS font-family list) | `--lt-canvas-font` |
| Chat background | `--lt-canvas-bg` |

```css
.canvas-root {
  --lt-canvas-bubble-ai-bg: #243447;
  --lt-canvas-bubble-fg: #f2f2f5;
  --lt-canvas-bubble-user-bg: #37465b;
  --lt-canvas-composer-field-bg: #1e2938;
  --lt-canvas-send-bg: #355a7c;
  --lt-canvas-accent: #8fc9ff;
  --lt-canvas-font: system-ui, sans-serif;
  --lt-canvas-bg: #121b28;
}
```

MMD variables (`--background-color`, `--primary-font-color`,
`--input-background-color`) remain supported. Variables affect elements that
use them; direct author CSS can take priority. `--chat-*` is sandbox-only.

Every message's text, the player's lines as well as replies and the opening,
passes through every enabled rule, in order, before display; the model never
sees the result. A rule's `targets` (`ai`, `user`, `system`) limits it to those
messages; without it a rule that hides a reply marker also rewrites the same
text in a tag the page added to the player's line. Platform blocks
(`[status]`, `[choices]`) are drawn in AI messages only.

- `find`: a fixed string (literal, all occurrences) or `/pattern/flags`.
  Flags `gimsuy`; `g` is always added. Leading and trailing backticks are stripped.
- `replace`: any HTML, including `<style>` and `<script>`. `$1`…`$99` are
  capture groups (a missing group stays literal); `$name` reads a key from a
  first capture shaped `hp::85;;mood::shy`; `{{random:a::b}}`,
  `{{random::a::b}}` and `{{random:a,b}}` pick one option without replacement
  per occurrence (when `::` appears, commas stay literal; `\:` unescapes to
  `:`). `{{user}}` and `{{char}}` expand first.
- Chinese characters in `find` match both Traditional and Simplified forms.
- A rule is rolled back, not partially applied, when its pattern is invalid
  (`bad_regex`), can match the empty string (`empty_match`), its replacement
  alone exceeds the budget (`replacement_alone`), the output would exceed
  256 KB or four times the input (`volume`), or matching times out (`timeout`).
- Relative media sources (`<img src="x">`) are neutralised to `data:,` so a
  broken-image `onerror` boot still fires without hitting the site.
- Limits: one replacement at most 512 KB (UTF-8 bytes; CJK comments cost three
  each); the whole rule set at most 32 MB. The server measures after the push
  turns each `assets/…` path into a full asset URL (about 70 bytes more each),
  so `card check` reads low; keep a margin, strip comments, split big scripts:
  in a sandbox every enabled rule's `<script>` runs once at install, matched or not.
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
- `mountLayer`: `under`, `over` or `cover`. `cardFormat`: `mmd`, `tavern` or
  `fengyue` (how `<style>` in rules is scoped by default).
- Only `card.css` auto-maps Fengyue selectors (`#customized-answer-content`,
  `#ai-chat-input`, `#ai-send-button`); other selectors stay as written,
  including `.mes`. Authors do not choose a source.
- Display-rule CSS keeps `cardFormat` scope: `.mes_text ` for `tavern`,
  unchanged for other formats. Saved `cssDialect` and compiled style markers
  take precedence; no automatic Fengyue selector mapping is added here.
- Preserve `cssDialect` and `cardCssDialect`; the latter overrides auto-mapping.
  New Fengyue imports use `card.css` with hidden `fengyue-v2` source-platform base styles; RiliAI imports use `card.css` with hidden `rili`; legacy hints keep their rendering. Reimport older Fengyue cards for latest compatibility; authors never select or edit hints.
- The platform does not decorate asides: `()`, `（）`, `*`, `$` and `_` show as
  written (Markdown `*x*` still italicises). Quoted dialogue is wrapped in
  `<font color="#DC8333">`. To style asides, wrap them with a display rule and
  style that element in card CSS.

On the sandbox page the result then passes a sanitizer before display. There
are two render paths: on the play page the host computes each reply's HTML
with the ordinary card pipeline (standard HTML tags and hyphenated custom
elements kept, non-standard tag names stripped with the text kept) and sends
it to the shell; the shell's own path below applies when it renders a body
itself (the function bar, previews, the offline harness, a reply with no host
view). Whether the host path removes author `data-*` is not established from
its source; authors have seen it removed on the play page. Write for the
stricter path everywhere, and select your own elements by class:

- Tags outside an allowlist are removed and their text kept. The allowlist is
  ordinary HTML (`div`, `span`, `p`, headings, lists, `table`, `img`, `a`,
  `button`, `input`, `textarea`, `select`, `details` / `summary`, `progress`,
  `meter`, `canvas`, `video`, `audio`, `svg` and its shapes, and more). Custom
  elements and tags with Chinese characters such as `<状态>` are not on it, so
  a marker the model must emit for a rule should use square brackets
  (`[status]…[/status]`) or be consumed by a rule before display.
- `<script>` and `<style>` inside a message are dropped there: rule scripts
  and styles are extracted once when the card loads. `iframe`, `form`,
  `object`, `embed` are unwrapped.
- `data-*`, `aria-*` and `role` attributes written by the author are removed;
  `on*` handlers on ordinary elements are kept (that is how card buttons
  work); `on*` inside `<svg>` and `javascript:` URLs are removed.
- The provider's `card render` shows the text before this sanitizer runs.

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
`data-panel-copy` copies an element's value or text when tapped. Scripts read `stage.state.get()`
or sandbox `sdk.state.get()` / `sdk.state.of(messageId)` and listen to `state:change`
(`{ messageId, data, changes }`, latest replayed to late subscribers). Sandbox conversation switches
emit configured initial values once (`messageId: null`, `changes: []`); no initial values, no reset event.

Limits: values at most 16 KiB as JSON, depth 8, 400 keys, 2 KiB per text
value; `variables.md` and the per-value rules 8 KiB each; `panel.hbs` 32 KiB.
The current values go into every request, so keep them small. Not supported:
expressions, `_.move`, EJS, script hooks, `$meta.template`, world cards.

## Chat pages

**Sandbox** (default for new cards): the card's rules and scripts run in an
isolated page. Styles and scripts can restyle the whole chat screen. The
player's login state stays outside the frame. External `fetch()` is limited
to the media library, which can host JSON and WASM. Credit-spending actions
answer only the player's clicks.

**MP3 playback:** on the full **My Resources** page, filter by **Audio** and
use **Copy URL**. Assign that full HTTPS URL to `audio.src` or pass it to
`new Audio(url)`. The sandbox's media policy allows HTTPS playback through
the browser's audio API. The URL is readable without a sign-in. Call
`audio.play()` directly from the player's click handler, catch playback
failure, and use `audio.pause()` for the same control's off state.

**Image sharing and clipboard writes:** the HTTPS host delegates `web-share` and
`clipboard-write` to card frames (including frontend blocks), not `clipboard-read`.
These are native browser APIs, not `sdk` calls. Prepare an image `File` before a
player click; call `navigator.share({ files: [file], text })` directly in its
handler after checking `navigator.share` and `navigator.canShare({ files: [file] })`.
For copying, feature-detect `navigator.clipboard.write` and `ClipboardItem` for
PNG, or `navigator.clipboard.writeText` for captions; act from the player's click.
HTTPS, browser/OS support and permission still apply; opaque local previews may
reject the call. Catch denial/cancellation, offer image download and selectable
caption text, and do not reopen a cancelled share sheet. A receiving app may drop
image or text; only a real target-device check proves its behaviour.

**Share links that carry a context:** `sdk.share.link(code?)` (classic cards:
`window.stage.share.link`) returns this card's share link synchronously, the
card page `/cards/<number>` with the signed-in player's referral code, plus
`?share=<code>` when given; build it before the click and pass it to
`navigator.share`. A friend who opens that link reads the code back as
`sdk.share.context` (otherwise `null`; also `null` while viewing a past
conversation). The code is 1–64 ASCII letters, digits, `.`, `_` or `-`,
starting with a letter or digit (`SHARE_CONTEXT_INVALID` in sandbox, `null` in
classic). The platform only delivers it: it never reaches the model, carries no
player data, and anyone can type one, so accept only codes your card defines.
Whether the friend already has a save is the card's call (check
`sdk.archive.list()`; a guest has none). `sdk.share.audience` is who can open
the link (`author`: private, a new friend cannot; `link`; `public`). With the
platform switch off (`sdk.share.enabled` false) `context` is `null` and `link()`
returns the plain card link. `sdk.share.qr(text)` → `{size, path}` (an SVG path
in a `size`×`size` grid) draws a QR code for your share image.

**Polls, co-op counters and share responses:** declare them in `rules.json`
`sharedState` (`polls: {key: {options, share?}}`, `counters: {key: {goal?,
maxStep, perMember, period?}}`; at most 16 of each, 2–12 options, `maxStep`
≤ 1000, `period` `none`|`day`|`week` in UTC+8; `card check` validates it, a push
without the field keeps the server's copy, `{}` clears it). Everyone who plays
the card shares the numbers. `sdk.shared` (classic: `window.stage.shared`):
`read(keys)` (one key or up to 16; undeclared keys are left out) →
`{key: {kind:'poll', counts, total, mine?} | {kind:'counter', total, mine?,
goal?, reachedAt?, previous?}}` (a counter's `total`, `mine` and leaderboard
are this period only; `previous` is the last period's total); `vote(key,
option)` → `{mine}` (at most 10 votes or changes per poll a day, the first vote
included; the same option again is free); `add(key, delta)` (1..`maxStep`) →
`{total, mine, reachedAt}` (past `perMember` the remainder is added, then
`LIMIT_REACHED`); `leaderboard(key, {limit})` (10 by default, at most 50) →
`{items: [{rank, name, value}], mine?}`, public nicknames only, no test accounts.
Anyone reads; writing needs a signed-in player who has played the card (a
conversation exists; no message needed; authors skip this). Writes are limited
to 30 a minute per player across cards. Nothing is pushed: re-read at most every
10 seconds. The author can use them on any card they author, including a new
private card and a CLI trial card; their numbers stay separate (draft, or test
for test accounts). Share responses: `sdk.share.tallyLink(code,
pollKey)` (async, prepare before the click; a `share: true` poll; same pair →
same link; 20 a day; 90 days) gives a link with `?share=~XXXXXXXX`; the friend
reads `sdk.share.context` and `sdk.share.poll` (`{key, options}` or `null`) and
answers with `sdk.share.respond(option)` (separate from the poll's own `vote`:
each link keeps its own answers, one per player, changeable like a vote); the
sharer reads
`sdk.share.results()` → `[{context, pollKey, total, counts, updatedAt}]`
(`total` live; `counts` from 3 answers, updated daily). Neither side learns who
the other is. A card may unlock its own content from these numbers; they never
grant platform credits. Errors in both page modes: `SHARED_DISABLED`,
`NOT_DECLARED`, `OPTION_INVALID`, `NOT_ELIGIBLE` (not played, or your own
link), `UNAUTHORIZED`, `RATE_LIMITED`, `LIMIT_REACHED` (`err.data.reason` `goal`
or `limit`), `HOST_DENIED` (older player page; read-only while viewing a past
conversation or a review playtest; `tallyLink` on a card never submitted and
never given a visibility, such as a CLI trial card, since nobody else can open it). Author playtests (`?mode=source`) and test
accounts keep their own numbers; `hearthroom card state` shows, pauses and
resets them.

The sandbox author API has the same shape as the new-style sandbox on Meimo
Island (MMD), so a script written for that page runs here; the differences are
listed at the end of this section. The complete, generated inventory (every
capability, event, node, variable, limit and sanitizer rule, produced from the
chat page's source) is `../scripts/sandbox-contract.json`; this section is its
prose.

Multiplayer rooms (`sdk.room`) are in the inventory but are not open yet. Do not build a card
on them or promise them to players; `sdk.capabilities().rooms` stays false and
`hearthroom card check` warns. The names that belong to rooms:

- Functions: `sdk.room.create` / `join` / `open` / `next` / `spectate` / `leave` / `end` /
  `remove` / `update` / `info` / `members` / `connection` / `pending` / `messages` / `send` /
  `forward` / `link` / `limits` / `now`, `sdk.room.data.get` / `set` / `remove` / `keys` /
  `write` / `version`, and `sdk.room.lead.get` / `claim` / `pass` / `release`.
- Events: `room:change`, `room:message`, `room:data`, `room:lead`, `room:end`.
- Error codes: `OUTDATED`, `ROOM_UNAVAILABLE`, `ROOM_FULL`, `VERSION_MISMATCH`, `NOT_IN_ROOM`,
  `NOT_ALLOWED`, `CONTENT_BLOCKED`.

- Nodes: `[data-chat="root"]` (`data-theme` dark|light, `data-composer`,
  `data-chrome` standard|host|shell, `data-busy` 1 while a reply generates),
  `[data-chat="message"]` (`data-from` ai|user|system, `data-state`
  pending|streaming|done, `data-msg-id`), `[data-chat="message-body"]`
  (`data-generating="1"` while the body is a placeholder, so never read it as
  reply text), `[data-chat="author-stage"]` (`data-stage` closed|content|full),
  `[data-chat="header"]`, `[data-chat="composer"]`, `[data-chat="input"]`,
  `[data-chat="context-tabs"]` (platform-owned, only while the player has context records, directly under the header; a non-`main` tab covers the chat and sets `data-context-view` on the root).
  Slots: `[data-slot="statusbar"]` (exists only when the function bar is
  non-empty), `left` / `right` (zero-width positioned columns beside the
  message area; content placed there is a docked sidebar and the message
  column makes room), `header-extra`, `toolbar`. There is no per-message slot.
  The shell's remaining nodes are internal (`author-css`, `author-script`,
  `messages`, `list`, `list-spacer`, `message-frame`, `message-avatar`,
  `header-back`, `header-title`, `header-actions`, `composer-row`, `more`,
  `panels`, `sdk-debug`, `context-tabs`): do not depend on them.
  Select by these attributes, not by class names; the legacy selectors `.mes`,
  `.mes_text`, `#msglistview`, `#scrollview`, `.chat-scope-box`, `#chat` are
  also present. `role: system` rows (platform notices) are drawn but emit no
  author events.
- Sandbox-only theme: 29 `--chat-*` variables, defined on `[data-theme="dark"]` and
  `[data-theme="light"]` (not on `:root`): `bg`, `surface`, `text`,
  `text-muted`, `border`, `accent`, `bubble-user-bg`, `bubble-ai-bg`,
  `bubble-text`, `share-pick-bg`, `composer-bg`, `composer-text`,
  `shortcut-bg`, `shortcut-text`, `input-bg`, `input-text`,
  `input-placeholder`, `input-border`, `modal-bg`, `modal-surface`,
  `modal-text`, `modal-muted`, `modal-accent`, `modal-input-bg`,
  `modal-input-text`, `modal-cancel-bg`, `modal-btn-bg`, `modal-btn-border`,
  `more-item-bg`; the four `bubble-*` / `more-item-bg` ones are aliases of
  others. `--chat-viewport-height` is set inline by the host. Override on
  `[data-chat="root"][data-theme="…"]` (specificity 0,2,0) and no
  `!important` is needed; the shell's own CSS sits in `@layer lt-base`, so an
  unlayered author stylesheet always wins. `--rpx` is `calc(100vw / 750)`
  and `calc(375px / 750)` from 961 px wide: size layout in `--rpx`, text in px.
  z-index: platform nodes `auto`, stage content 2000, stage full 3000, the
  shell's own dialog 9000; use 3500–7999 for your overlays.
- **Theme is the platform's.** A card in MMD format (`cardFormat` empty or
  `mmd`, the default) is locked to dark: `data-theme` is always `dark` and
  `theme:change` never fires for it. A card in tavern or fengyue format
  follows the player's light or dark setting. Write both sides anyway and read
  `data-theme`; never set it.
- `sdk.input.get/set/add/insert/clear/focus/blur/getCursor/setCursor`
  (writes throw `INVALID_ARGS` during an IME composition),
  `sdk.composer.show/hide/visible`, `sdk.message.send(text)` (no argument
  sends the input box; `BUSY` while a reply generates, never queued;
  confirmation dialog unless inside the player's own tap (`click`, `pointerup`,
  non-scroll `touchend`), sandbox and classic alike; signed-in players may stop
  the prompt for one card (rechecked after a run of automatic sends); declined
  or stopped = `UNAUTHORIZED`, so do not retry in a loop; the call must be in
  the same task as the tap, so no `await` before it; there is no before-send hook: a card that tags every player
  line rewrites the input from a capture-phase listener on `[data-chat="send"]`
  and Enter, standard chrome only; suggestion and `[choices]` taps only fill the
  input, but a `page`-mode opening choice is sent without it, and rewrite and
  continue reuse the stored line) and `sdk.message.edit(id, text)` (`id` is the bubble's
  `data-msg-id`, the server id; same confirmation rule),
  `sdk.save.get/set/remove/keys/limits` (keys `[A-Za-z0-9_-]{1,64}`, at most 10 keys
  per card per player, shared by every save slot of the card (a state per slot
  needs its own key per current `archive.list()` `id`; a fork does not roll it back), 1 MiB in all as
  UTF-8 bytes of the JSON values, one key may use all of it, over it `INVALID_ARGS`; `limits()` gives
  `{ maxKeys, maxValueBytes, maxTotalBytes }`, absent on older hosts (64 KiB a value), kept across devices; the host loads them
  before any rule script runs and never reloads them during the page, so a
  write from another device shows up only after a reload; when they could not
  be loaded (signed out, network) `get` and `keys` throw `HOST_DENIED` for the
  whole page, so wrap them in `try`; a `set` over 64 KiB or an eleventh key
  rejects with `INVALID_ARGS` and nothing is kept; a `set` called in a `back`
  handler reaches the host, one called in `dispose` is lost), `sdk.cache.*` (this page load
  only, 1 MiB in all), `sdk.stage.open('content'|'full')/close/el/visible`
  (`el()` returns the node even when closed, so decide by `visible()`; your
  own `close()` does not emit `stage:close`; in `full`, browser or phone Back
  closes the stage and emits it, and a second Back leaves the page; a card that
  listens for `stage:close` must show its own way back to the stage, and when
  nothing listens and the stage still holds content the platform shows a button;
  a card that adds its own history step before it opens the stage handles that
  Back itself), `sdk.role.get()` → `{name,
  avatarUrl}`, `sdk.user.get()` → `{nickname, avatarUrl, locale}` (the key is
  `nickname`, not `name`), `sdk.text.convert(text)` and `sdk.text.ready()`
  (see Chinese script below), `sdk.model.get()` → `{name, cost}` (the
  player's current model as the header names it, and the next turn's
  estimated credits as the composer shows them, a range such as `127–251`
  for dynamic pricing; empty strings until the page sends them),
  `sdk.generation.get()` → `{phase, since, outcome}` (what the turn waits on: `idle`,
  `preparing`, `summarizing` = the platform compacting the story before the
  first word, often tens of seconds, `thinking` = the model reasoning, absent
  on models that do not, `writing`; `since` in ms; never the reasoning text;
  `outcome` is `null` unless the last turn did not finish, then the card the
  list draws under it: `{kind, label, sub, actions: [{action, label}]}`, `kind`
  one of `model-error network-error server-error rate-limit quota filtered
  length-cap stopped compact-retryable outcome-unconfirmed interrupted`
  (`outcome-unconfirmed` has no buttons and resolves by itself), `label` and
  `sub` in the player's language, `action` one of `retry continue switch-model model-settings capacity
  refresh retry-stream-off edit-message switch-lane resend-traditional`; the last four only on
  `filtered`: streaming off then retry, edit the blocked message (sending replaces it), the
  model menu on its lanes, resend it in Traditional Chinese (once, if it has Simplified)),
  `sdk.generation.act(action)` (presses one
  of those buttons as a tap on the card would, so a retry reuses the player's
  line; only inside the player's click, otherwise `UNAUTHORIZED` with no
  dialog; not offered → `INVALID_ARGS`; `BUSY` while generating; 3 a minute),
  `sdk.archive.list()/save(title?)/fork(messageId)/open(id)/start(opening?)/rename(id, title)/remove(id)`
  (the platform's conversation saves, 20 per card with the current one: `open`
  keeps the current progress in the list; `save(title)` forks the current
  conversation and play continues in the copy → `{id, current}`, where `id` is
  the old conversation, kept and renamed `title`, and `current` the new one;
  `fork` from a `serverId`; `start(n)` from opening n (0 main, 1+ alternates, current kept). On the live host (classic and sandbox), before a conversation exists, `start()` preserves the player-selected opening, including author DLC; `start(0)` explicitly chooses the main opening. It creates the conversation without sending a player message or calling the model. After starting, `sdk.workshop.list().openingSource` identifies the recorded source; classic currently exposes `archive.start` only from the archive group;
  `list` → `{items, count, limit}`, items `{id, title, isCurrent, messageCount, lastMessage, createTime, lastUpdateTime}`; inside a gesture changes run at once (confirm on your
  own screen), outside one the shell asks (also a change chained after awaiting another); full → `LIMIT_REACHED` with
  `err.data = {count, limit}`; 10 a minute), `sdk.on(event, handler)` (`sdk.off` and `sdk.once` do not
  exist; a misspelled event or capability never fires and never errors),
  `sdk.share.enabled/context/audience`, `sdk.share.link(code?)` and
  `sdk.share.qr(text)` (see share links above; `qr` takes 1–1024 characters),
  `sdk.shared.read/vote/add/leaderboard`, `sdk.share.poll/tallyLink/respond/results` (see polls above),
  `sdk.debug.log(...)` (panel only in the author's Play draft with `?sdkDebug=1`). `sdk.version` is the
  string `'1'`. Rate limits per minute: `save.set` 60, `message.send` 3 by
  gesture and 3 automatic, `message.edit` 10 → `RATE_LIMITED`.
- **Negotiated contexts:** check `sdk.capabilities().contexts` first. When false,
  `sdk.context.run/stop/list/instances/truncate/drop/quote/quoteMany/models/setModel/pickModel`,
  `sdk.batch.open/close`, `sdk.state.set`, `sdk.main.onCompose` and `sdk.channel.append/checkpoint/restore/unpin` (which also need `sdk.capabilities().channels`) are unavailable;
  their presence in the SDK does not enable them. These calls and context-specific
  `message.send` options fail with `NOT_SUPPORTED`, without sending plain text.
  Keep a normal-chat fallback. Context-only errors include `CONTEXT_UNAVAILABLE`,
  `CONFLICT`, `INSUFFICIENT`, `CHARGE_LIMIT`, `PAUSED`, `MODEL_UNSUPPORTED` and
  `BATCH_CLOSED`; do not start another paid call automatically after an error.
- Named `sdk.on` events (history uses `history.onChange`, see Authoritative message history below):
  `ready`, `message:new`, `message:mount`, `message:stream`,
  `message:done`, `message:unmount`, `input:change`, `conversation:switch`,
  `theme:change`, `back`, `stage:close`, `dispose` (`conversation:switch` carries
  `{conversationId}` after a load, save, fork or new save), `model:change` (payload
  as `sdk.model.get()`, on a change), `generation:phase` (`{phase, since}`, no replay),
  `generation:outcome` (the outcome or `null`, on a change, no replay),
  `share:change` (no payload; re-read `sdk.share`, for example when the
  referral code arrives after the first script run).
  Handlers get one argument:
  `{id, role, content, serverId}` for `message:*` (`message:stream` has no
  `serverId`; `serverId` is `null` for player messages and the greeting), a
  string for `input:change`, nothing for the rest. `ready` fires once after
  the first message-list reset; state updates and lazy mounts may follow.
  Completed cold-start dialogue messages emit `new` then `done`; nearby bubbles also
  emit `mount` before `done`. Late subscribers get `mount`/`done` replays;
  `ready` is not replayed. Each message gets one `done`. A bubble about two screen heights away is
  destroyed (`message:unmount`) and rebuilt (`message:mount` again) when it
  scrolls back; long-lived panels belong on the stage. Inside a handler, and
  inside any click/input/change/keydown handler, `document.querySelector`,
  `querySelectorAll`, `getElementById`, `getElementsByClassName` and
  `getElementsByTagName` search the current bubble first and never another
  bubble; after an `await` or a timeout the scope is gone, so capture the
  bubble's elements synchronously. `Element.querySelector` (for example from
  `document.body`) is not scoped.
- The extraction reads the rule as plain text, `<style>` first, so a
  `<style>…</style>` written inside a script's string (an `innerHTML`
  template) is taken out too, and a `</script>` in a string ends the script
  there. The code then finds no style element and stops at load. Build it with
  `document.createElement('style')` and set `textContent`; a module loaded by
  URL is not affected.
- Scripts: every `<style>` and `<script>` in every enabled rule is extracted
  when the card loads, matched or not (fenced code blocks are left alone);
  styles merge into one stylesheet, scripts run once per card, in rule order,
  before any message is in the DOM and after the function bar is mounted.
  Inline scripts run as real `<script>` elements (top-level declarations are
  globals); a `SyntaxError` such as a top-level `return` is retried wrapped in
  a function. `type="module"` runs as a module (`import` from https URLs); `document.currentScript`
  is the running script element (inline rule scripts are real `<script>`
  elements), null only in the wrapped fallback. External `<script src>` must be `https:` and is not awaited. A
  `<script>` inside a reply runs once per distinct code string after the
  message is done; code already run at load does not run again. The card
  editor's preview re-runs the scripts on every edit, so a boot must be
  re-entrant (remove what the previous run mounted). Actions that spend
  credits (send, continue, regenerate, assist, favourite) ignore synthetic
  clicks: only a trusted click counts.
- Native blocks (arrives with the chat page build that carries it; until that
  build is deployed, a kit rule is the only way to draw the block): when no
  display rule consumed them, the chat page itself
  draws a `[status]…[/status]` block in an AI reply as `.lt-status` (one
  `.lt-status__row` per `key: value` line; numbers, `a/b` and `n%` as a bar,
  the other shapes as text, chips, a list or a path) and a
  `[choices]…[/choices]` block as `.lt-choices` buttons (`.lt-choice`, plus
  `.lt-choice--own` to write one's own); the closing marker is optional; a tap
  puts the option into the composer, it never sends. Both render paths draw
  them, before Markdown, for AI replies only, in `@layer lt-base` so author
  CSS overrides them. A card with its own rule for the block (the toolkit's
  kit) is unaffected, because the rule consumes the marker first.
- The body of a bubble may not be final when `message:mount` or `message:done`
  fires: rules run in a worker and the finished HTML is swapped in a moment
  later. A script that draws into a bubble draws again when the bubble's
  children change (a `MutationObserver` for a few seconds), and binds buttons
  by delegation on `document`, not on the container.
- Error codes: `UNAUTHORIZED`, `RATE_LIMITED`, `INVALID_ARGS`, `HOST_DENIED`,
  `NETWORK`, `NOT_SUPPORTED`, `BUSY`, `UNKNOWN_CAPABILITY`, and the shared-state
  codes above. Synchronous
  capabilities throw an `SdkError` with `.code`; asynchronous ones reject.
- Differences from MMD's page: no platform state variables (`sdk.vars`,
  `vars:change`, `<abc_vars>`; `card render` reports them under
  `unsupported`—use `variables.json` and `sdk.state` instead); no
  `message-extra` slot; `user.get()` returns `nickname`; `sdk.text.*` exists;
  no empty `message:done` before streaming; `send` during generation is `BUSY`;
  header, composer and panels are the site's standard components drawn inside
  the shell (`data-chrome="standard"`), so author CSS reaches them and their
  buttons report to the host; `http:`/`https:` `<a href>` clicks open a new tab
  via the host while `window.open()` is blocked (`allow-popups` is absent), and
  `opening.html` runs in its own `srcdoc` frame that intercepts only `#anchor`
  links, so use `<button type="button">` for in-card switches and
  `target="_blank" rel="noopener noreferrer"` on external `https:` links; rule
  `<style>` tags merge into one stylesheet without individual `id` or
  `.disabled` toggles (switch skins via root attributes or CSS variables);
  scripts checking MMD's `?roleId=` or `#/pages/chat/chat` URL fail on
  `/play/<id>` and `c<id>.<site>/sandbox/`; `[data-chat="root"]` clips overflow,
  so tall fixed panels need their own height cap (`max-height` or
  `flex: 1; min-height: 0`) plus `overflow-y: auto` without unconditional
  `preventDefault()` on `touchmove`.
- Composer (standard chrome) carries MMD's sandbox names: `[data-chat=
  "shortcut"]`, `.composer-row > .assistant-anchor > [data-chat="assistant"]`
  (the suggestion bulb; a script may hide it and insert its own button in the
  anchor), `.composer-field` with `input`, `model-chip`, `send`, and
  `[data-action="more"]`; full list: `standardComposer` in the contract.
  Above it, the platform's button back to a closed `full` stage is
  `stage-way-back` (`stage-way-back-open`, `stage-way-back-close`).
  Unlike MMD, every control is `div[role=button]` (no `button[...]`, no
  `:disabled`), shortcut keys are in `data-shortcut`, input / field / more sit
  one or two wrappers deeper (MMD's `>` and `+` selectors miss), model chip
  and send exist twice (the collapsed one first), the bulb gets `.is-off`
  while read-only, and there is no instruction bar or `assistant-tip`.
- Chrome modes: with `standard` the shell sets `--shell-header-h` from the
  header's height; with `shell` it does not (the shell's own CSS falls back
  to 45px); with `host` the host draws header and composer outside the page,
  the shell hides `[data-chat="header"]` and the composer and puts the stage
  and side slots at the top. Size an overlay from the header's `offsetHeight`
  (0 when hidden), not from the variable's fallback.
- `data-msg-id` is not stable across a reload: during a session a new message
  carries a local id (a millisecond timestamp), after a reload the same
  message carries the server id (a UUIDv7, whose first 48 bits are also
  milliseconds). Key anything you store per conversation on message content,
  not on ids; to order messages, read the time from either kind of id.
- A cold start hands the page only the latest 30 messages, each with its
  full text in `message:new` and `message:done` whether or not it mounts;
  older ones arrive only when the player scrolls up. State that is rebuilt by
  replaying the conversation needs a snapshot in `sdk.save` that falls
  inside those 30 messages; replaying the tail alone gives a different
  state, and each device can show a different one. The conversation that
  opens is the player's current one on the server, the same on every device.
- The message list is virtualised: recent messages mount first and older ones
  mount as the player scrolls, not always contiguously. A layout that shows
  the whole conversation (pages, a timeline) keeps its own copy in
  `localStorage`, merges what mounts, drops duplicates by body text and sorts
  by id time; mount order is not conversation order.
- Do not start a first-run animation on `ready` alone; hydrate from replayed
  messages and `state:change`, and do not animate historical replays as new turns.
- The page runs in a cross-origin iframe. Browser automation can take
  screenshots and accessibility snapshots of it but cannot script it, and
  device APIs such as viewport segments may report a single segment there.
- The iframe's `localStorage` and IndexedDB belong to the card (draft, review
  and every version share them; no other card can read them) and stay in that
  browser; older-version `localStorage` is copied in once before your script
  first runs, keys already set win (the platform's own `lt-sandbox-imported`
  key records it). Keep cross-device state in `sdk.save`.
- Chinese script converts from the card's `language` (empty or `zh` is stored
  as `zh-Hant`) to the player's interface script, display only; same script,
  no conversion. Stored and sent text stays as written.
  After the rules run, the page converts visible text nodes of replies and of
  the function bar. It does not convert attributes (`title`), CSS `content`,
  `<script>` / `<style>`, subtrees marked `translate="no"` or
  `class="notranslate"`, or text a card script creates. It also leaves a
  string alone when it cannot tell the source script, which catches single
  characters and short mixed labels. `find` patterns match both scripts
  (the server widens each Chinese character to a class). The converter loads
  on demand; `sdk.text.ready()` resolves once it has, and
  `sdk.text.convert(text)` converts a string the same way.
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
- The site header is `[data-chat="header"]`; the classes inside it are site
  internals. A card that moves its own bar into the header must fall back to
  `[data-slot="statusbar"]` when the header is hidden or changes.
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
  The model chip (`.model-chip`, name in `.model-chip-name`; a class, not a
  `data-lt` hook) also only posts to the host, which opens its model sheet in
  `[data-chat="panels"]`; a full-page overlay above z-index auto hides that
  sheet unless it lifts the panels layer while the player picks. Inside the
  sandbox shell there is no `.model-chip`: the model button is `.mind-type`
  (also `[data-chat="model-chip"]`) in `[data-chat="composer"]` and still
  opens the host's model list when clicked
  (also while the composer is hidden). Read the model's name and the next
  turn's cost from `sdk.model.get()` (and `model:change`), not from the DOM;
  a settings row shows the name when it is there and never a "not found".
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

**Classic**: rules are applied directly onto the site's chat page. The
selectors authors used there (`.mes`, `.mes_text`, `.mes.Ai` / `.mes.User`,
`#msglistview`, `.chat-scope-box`) also exist in the sandbox. The classic page
has no `sdk`, no `[data-chat]` nodes and no `--chat-*` variables; a card that
uses them must set `pageMode` to `sandbox`. `<img onerror>` boot scripts work
on both pages, while `<script>` in classic runs only from the function bar and
matched message bodies. Classic moves card-owned `position: fixed` nodes from
`document.body` into the canvas mount container, where they stay connected.
Remount only when `!panel.isConnected`: checking `panel.parentNode !== document.body`
would remount a live panel on every check and reset its scroll. `mountLayer: "under"`
(`pageDepth` 1/0/`under` on MMD import, "Lower layer" in the editor) places the
author mount in a stacking context below the composer, so full-screen overlays
need `mountLayer: "over"`.

MMD's old chat bubble is `white-space: pre-line`: each newline between HTML
tags shows as a blank line. Neither page here keeps those newlines. A card
that cancels MMD's blank lines with negative margins (`margin-top:-60px`)
overlaps here; put `white-space: pre-line` on the card's own container, or
drop the negative margins.

Sidebars docked flush to an edge and about 48 px wide or less get room made
for them automatically; `--lt-dock: left|right|none` on the element overrides
detection. MMD imports append an enabled `hearthroom-mmd-dock-off` rule setting
`--lt-dock: none` when under 1,000 rules; disable or remove that rule when the
card has real edge-docked buttons, and scope CSS resets instead of writing
`* { padding: 0 }`.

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
(`c<roleId>.<site>/sandbox/`), caches it, and serves the harness below with
the folder, so no repository checkout is needed. The chat page's repository
(`hearthroom/stage`, the `stage` submodule of the community site) carries
the same harness that runs the real sandbox shell against a
card folder with a fake host: `npm run build:sandbox`, then
`node scripts/serve-card-preview.mjs <card-dir>` and open the printed URL
(`bench/card-preview`). It loads `rules.json`, `welcome.md` and
`preview/replies.md` (sample replies separated by `## ` headings), streams a
sample, switches conversation, re-runs scripts, and offers phone, landscape,
unfolded, tablet and desktop sizes and both themes; assets resolve to the
folder. `node scripts/preview-shots.mjs --url … --out <dir> [--interact]`
drives it headless with the system Chrome: screenshots per size, a
`snapshot.json` (bubbles, panels, debug log) and, with `--interact`, a real
tap on a choice and on the dock. Saves (`sdk.archive`) are kept in memory and
`start(n)` opens `openings/alt-NN.md` (CLI 0.8.1 on), so save screens work
offline. It is the real `sdk`, sanitizer, Markdown and event order; it is not
the host's rendering path, the real model or a device. From CLI 0.12.22 a rule's
`<script src="assets/…">` runs inline after the inline scripts (the play page loads it
later, so a fallback for a late script is untested here), rule `targets` are kept, and
an unreachable site falls back to the newest cached shell, printing its date.
A line the card sends (`sdk.message.send`) never becomes a player message in the preview (only the
generating phase shows), so state rebuilt from player lines sees none: paste it, "add player line", then
stream a sample. A send from a script's own `element.click()` is no gesture and the shell asks to allow
it first; drive taps with real input events (CDP `Input.dispatchMouseEvent`, `preview-shots.mjs --interact`).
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
Without that repository, the render report's `previewUrl` in a browser is the
check.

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

The page-level APIs are `sdk.history` for sandbox cards and `stage.history` for
classic cards. Probe `history?.capabilities().available`; an older host or the
CLI's offline preview may not have an authoritative conversation. Missing,
unavailable, reset and failed reads mean unknown state, not an empty history.

`history.list({cursor?, revision?, limit?, content?})` returns
`{conversationKey, revision, items, complete, cursor}` for the current player,
card and conversation only. Pages are oldest first, at most 200 rows. Pin the
first page's revision for all continuation pages and discard the entire partial
chain on `HISTORY_STALE`. Only the final page has `complete: true` and a null
cursor. Revisions, order and contentVersion are decimal strings; opaque IDs are
conversation-scoped keys, not player identities or the old DOM `lN/h…/serverId`.
Do not pass raw conversation or role IDs to this author API.

An item has `id`, `order`, `role` (`user`/`ai`), `kind` (`opening`/`message`),
`state` (`streaming`/`complete`/`partial`/`failed`), `complete`, and
`contentVersion`, plus `replyTo: string | null`. Optional `content: true`
returns visible original terminal bodies; thinking, streaming body and moderation-withheld content are absent.
Use `item.complete` before accepting an AI reply as a complete state checkpoint.
A failed or partially stopped reply is not complete merely because it ended.

For AI replies, `replyTo` is the triggering player's opaque history `id`, possibly on another page.
Players, openings and unverifiable replies have `null`. Providers preserving copy provenance
map verified links to copied player IDs in `archive.save`/`archive.fork`, including repeated copies,
without cloning operations or charges. After switching conversations, read history again;
previous IDs and cursors cannot be reused. Older copies without provenance and missing/deleted
targets remain unknown; older hosts may omit the field. Never infer links from text or adjacency.
Regeneration creates new player and AI IDs; the new reply points to the new player ID.
Manual AI edits preserve ID and `replyTo`; going back removes discarded messages.
Deleting a player makes any retained reply's `replyTo` null.
Ordinary append-to-reply Continue (`contine` / `continue_response`) remains unsupported;
continuing saved Agent preparation uses the original player message ID.

`sdk.history.onChange(callback)` / `stage.history.onChange(callback)` returns an
unsubscribe function. It is a separate subscription, not `sdk.on('history:change')`.
There is no named `message:remove` event. The callback receives:
```ts
{ conversationKey: string | null, previousRevision: string | null,
  revision: string | null,
  kind: 'append' | 'update' | 'remove' | 'truncate' | 'replace' | 'reset' | 'unavailable',
  changes: Array<{ op: 'add' | 'update' | 'remove'; id: string; replyTo: string | null; replacementId?: string }>,
  part: number, final: boolean }
```
For `add`/`update`, a change's `replyTo` is the link verifiable at read time,
not a snapshot of the old event revision. For `remove`, it is always `null`.
Re-read the complete list even when only a player-message removal is reported:
an AI reply's link may also become unknown.

Revisions are decimal strings; `part` is zero-based. An available subscription
starts with `reset`; reset/unavailable may have null keys/revisions and empty
changes: mark derived state unknown until the authoritative list is re-read. A true deletion is a `changes` entry with
`op: 'remove'` and the same opaque `id` used by `list()`, including never-mounted
and hollow messages. `message:unmount` only describes viewport/DOM removal;
its IDs/serverIds are not history IDs. Rewriting may keep the same history ID
and emit `kind: 'replace'`, `op: 'update'`; re-read `contentVersion` and content.
Do not require `replacementId` or infer all removals from an event's `kind`.
A revision may arrive in parts (at most 200 changes each): invalidate on its
first part, wait for `final: true`, then rebuild from the complete pinned-revision
`list()` chain. Changes are invalidations, not a complete snapshot; an event
alone cannot reconstruct history after a cold load. Old change ranges produce
reset, not invented removed IDs. Other devices are checked every 15 seconds
while visible and on return to foreground. Unsubscribe when author scope exits.
The message-level frontend-block iframe does not gain a separate history SDK.
This read-only API spends no generation credits, cannot change messages and
must never be forwarded into share context, QR, model prompts or logs.

The literal capability names are `sdk.history.capabilities()`,
`sdk.history.list()` and `sdk.history.onChange(callback)`. Errors are
`HISTORY_UNAVAILABLE` (keep a readable unknown state), `HISTORY_STALE` (restart
the whole page chain), `HISTORY_CURSOR_INVALID` (discard the cursor), and
`HISTORY_LIMIT` (reduce page size or use metadata-only reads).

## Godot 4 Web game cards

- Supported engine value in `card.json` `game.engine`: `godot` (alongside `phaser`, `three`, `dom`, and `none`).
- Supported exports: Godot 4.3+ **GDScript** projects exported for **Web with Thread Support disabled** (single-threaded, Compatibility Renderer). C# Web exports and multi-threaded (`SharedArrayBuffer` / COOP+COEP) exports are not supported.
- Hosting and formats: both `library` and `github` hosting accept `.js`, `.wasm`, and `.pck` up to **100 MiB** per file (`github` hosting is recommended for large `.wasm`/`.pck` files). Provider media library detects `.pck` from its `GDPC` binary header (`application/x-godot-pck`, `data` kind); the GitHub relay serves `.pck` as `application/octet-stream` with `nosniff`.
- AI turns and content boundaries: use `official/engine-godot` (`createGodotAdapter` + `addons/hearthroom/hearthroom_bridge.gd`) to connect GDScript to `official/game-core`. AI turns run directly via `Hearthroom.run_turn(steps)` without upfront quote barriers or canvas cost estimates; model selection belongs to the host stage control bar and `card.json` `model.prefer`. The bridge never exposes raw `sdk`, `window.parent`, `postMessage`, lorebooks, regex rules, or system prompts to Godot.
