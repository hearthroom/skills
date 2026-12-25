# Scope

These skills are curated. Changes arrive two ways: an agent feeding back a
lesson from real card work, and pull requests or issues from anyone. Both
meet the same bar, and both are written to [`references/writing-skills.md`](references/writing-skills.md).

## The bar

A change goes in only if it clears both parts:

1. **Observed failure.** Something went wrong in real card work: what the
   skill said or left out, what the agent or the card did, and what should
   have happened. "It would be better if" is not enough. A platform fact
   qualifies once it is confirmed in the Stage API, by a test card, or in the CLI manual.
2. **Fits the toolkit.** It follows the writing guide and does not bring back
   anything in [`.out-of-scope/`](.out-of-scope/). A preference that suits one
   author, one card or one model belongs in that card's `README.md` or your
   own agent instructions.

Size does not matter: a one-line fix and a rewrite face the same bar.

## New skills

There are 44 skills, which is already a lot to route between. A new one is
taken only when the work cannot be done by combining the existing skills;
the pull request says which ones were tried and where they fell short. Most
proposals are better as a sentence in the skill that owns the topic.

Game cards are in scope: any card can be submitted as a game, and this toolkit
covers the ones whose rules run in code, built from components
with `hearthroom game` and `hearthroom component`. A component's interface
belongs in that component's own agent guide; this toolkit covers how to put a
game card together and keeps only the platform facts about it.

## Already decided

Each file in `.out-of-scope/` records one rejected idea, why, and where it
came up. Read them before proposing something similar:

- [`one-card-recipes.md`](.out-of-scope/one-card-recipes.md)
- [`platform-numbers-outside-the-facts.md`](.out-of-scope/platform-numbers-outside-the-facts.md)
- [`agent-rituals.md`](.out-of-scope/agent-rituals.md)
- [`fill-in-templates.md`](.out-of-scope/fill-in-templates.md)
- [`interface-defaults.md`](.out-of-scope/interface-defaults.md)
- [`length-floors.md`](.out-of-scope/length-floors.md)

## Issues

An issue that cannot be judged against the bar gets one round of questions.
With no reply in 14 days it is closed. Rejections close as "not planned" and,
when the idea is likely to come back, get a file here.
