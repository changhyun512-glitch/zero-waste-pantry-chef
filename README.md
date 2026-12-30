# Zero-Waste Pantry Chef

**Type what's in your kitchen. Get a chef-designed 3-day zero-waste dinner plan, the missing-groceries list, and the money you didn't spend on delivery.**

Zero-Waste Pantry Chef is a public, open agentic website built for the
[Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/) (Cognizant) on the
Open Agentic Web MVP Profile 0.3. It is made by a professional cook in Korea: the pantry
rotation rules in a commercial kitchen — use the oldest ingredient first, split one
ingredient across several dishes, buy only what is missing — turned into a small website
with a deterministic plan engine, a two-agent Neuro SAN network published as JSON, and a
browser runtime anyone can run.

- **Live site:** `https://changhyun512-glitch.github.io/zero-waste-pantry-chef/`
- **Network URL:** `https://changhyun512-glitch.github.io/zero-waste-pantry-chef/pantry_chef`
- **Public files:** `agent-manifest.json`, `pantry_chef.network.json`, `links.json`, `agent-mcp.json`, `.well-known/nsdeploy.json`, `.well-known/nsdeploy-agent.json`

## Verified Debut — 첫선 AI 등단전

[![첫선 Verified Debut](https://cheotseon.com/expo/verified/entry-my4t8hm0-oh5nt.svg)](https://cheotseon.com/expo/cert/CS-R1-E1204)

The same chef's companion one-page planner, **「냉파 3일 회전식 — 주방장의 냉장고 처방」**
(3-Day Fridge Rotation — the same three pantry rotation rules in a browser tool),
received the official **첫선 Verified Debut** — Certificate of Entry **CS-R1-E1204**
(2026-12-27). [Verify the certificate](https://cheotseon.com/expo/cert/CS-R1-E1204) ·
[booth](https://cheotseon.com/expo/booth/entry-my4t8hm0-oh5nt)

## What it does

1. **My pantry** — add any of 28 common home ingredients (cabbage, eggs, tofu, green onion,
   kimchi, rice, tuna, spam, flour, gochujang, …). Each has a chef reference unit price and
   shelf life. The pantry and shopping list are kept in this browser (`localStorage`), so a
   reload keeps them. No account, no server, no analytics.
2. **Rank plans** — a deterministic engine evaluates every ordered triple of the 15
   chef-written recipes (15 × 14 × 13 = 2,730 three-day plans) and ranks them:

   ```
   score = 0.45 × coveragePct/100
         + 0.25 × expiringFirst
         + 0.15 × (1 − min(missingKrw, 20000) / 20000)
         + 0.15 × timeFit

   coveragePct  = 100 × average over pantry lines of min(fromPantry, have) / have
   expiringFirst = average over items with ≤ 2 days left of the day they are first used
                   (Day 1 = 1.0, Day 2 = 0.5, Day 3 = 0.25, unused = 0; 0 if nothing is expiring)
   timeFit      = clamp(1 − (averageMinutes − 10) / 35, 0, 1)
   missingKrw   = Σ round(toBuy × chef reference unit price)
   estSavedKrw  = 12000 × 3 × servings − missingKrw
   ```

   Ties break by coverage, then missing cost, then `planId` (always the same result).
   `planId` is the three recipe ids joined with `|`, e.g.
   `cabbage_egg_pancake|egg_fried_rice|kimchi_fried_rice`, so any result can be recomputed.
3. **Cook this plan** — an undoable step shows what will be deducted, what goes on the
   shopping list and what you save; **Cook it & deduct** is the irreversible operation: it
   re-checks the pantry version, deducts the ingredients, merges the missing items into the
   shopping list and issues a receipt `ZWP-YYYY-MM-DD-NNN`. The page shows the receipt and a
   portable **Plan JSON** you can copy.
4. **Ask the chef (optional)** — with the visitor's own model key, the assistant does the
   same work in conversation: it reads the page state through the site's own actions, adds
   or changes ingredients, ranks plans, and hands cooking to its kitchen specialist, whose
   `commit_meal_plan` tool always opens the browser's confirmation dialog first. **The page
   works completely without a key.** Add a key only for chat: **Ask the chef → ⚙ AI model
   settings**.

The page works without the assistant: the pantry chips, steppers, Rank plans and Cook this
plan buttons call the same `App.page` functions the actions wrap.

## Run it locally

The site needs no build step. Serve the folder with the skill's static server (Node 22+),
which sends the CORS header on the public files and the sandbox-worker CSP:

```shell
node skills/agentify-website/scripts/serve_site.mjs site --port 8080
```

(`skills/agentify-website` is the `agentify-website` skill folder from
[cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web).) Open
`http://127.0.0.1:8080/`. Browsers do not run JavaScript modules from `file://`.

## Try it

1. Select **Try a sample pantry** (10 ingredients, some already close to their reference
   shelf life), or tap ingredient chips to build your own.
2. Select **Rank plans** (optionally choose 2 servings or a per-recipe minute cap). Three
   candidates appear with pantry used %, expiring items used first, what to buy and the
   estimated savings.
3. Select **Cook this plan** on Plan A, read the inline confirmation, then **Cook it &
   deduct**. The receipt `ZWP-…` appears with the Plan JSON.
4. Optional chat: under **Ask the chef → ⚙ AI model settings**, paste your own API key for
   hosted Otari (`https://api.otari.ai/api/v1`, model `alibaba/qwen3.8-flash` by default)
   or pick another provider. Try the six sample queries from `agent-manifest.json`, e.g.
   "Add half a cabbage, 4 eggs, 1 tofu, 2 green onions and 1 bowl of rice to my pantry."
   Afterwards, select **Delete setup** under **Advanced settings (optional)** and close the
   tab: the tab keeps using the key until it is closed. Keys are stored only in this
   browser for this origin.

## Tests

```shell
node skills/agentify-website/scripts/build_network.mjs site/pantry_chef.hocon --manifest site/agent-manifest.json
node skills/agentify-website/scripts/build_network.mjs site/pantry_chef.hocon --manifest site/agent-manifest.json --check
node --test "site/tests/*.test.mjs"
node skills/agentify-website/scripts/check_partner.mjs https://changhyun512-glitch.github.io/zero-waste-pantry-chef/pantry_chef
```

The tests use the real browser runtime and the real page code with a scripted model and
call no LLM provider. They cover: network validation and grounding rules; the five actions
matching the manifest; the hand-worked plan (88.3% coverage, ₩775 missing, ₩35,225 saved);
an independent reference implementation of the ranking formula over all 2,730 plans,
including the expiring-first term on the sample pantry; two servings; filters; every
refusal path; the confirmation dialog words and details; the approved cook's receipt,
deduction, shopping merge and daily numbering; the page's own buttons; and the shared
bridge read. One test prints the per-call budget: about 6,000 characters of system prompt
plus 5,700 of tool definitions, under the 16,000 limit.

## The network and actions

`pantry_chef.hocon` is the source of truth; `pantry_chef.network.json` is generated by
`build_network.mjs`. Do not edit generated files by hand.

| Agent | Role | Tools |
|---|---|---|
| `pantry_chef_assistant` (front) | Talks to the visitor; reads the pantry, adds or sets ingredients, ranks plans; hands cooking to the specialist | `website_get_pantry_state`, `website_rank_meal_plans`, `website_add_pantry_items`, `website_set_pantry_quantities`, `zero_waste_kitchen` |
| `zero_waste_kitchen` (specialist) | Owns the one irreversible action; cannot see the chat | `website_get_pantry_state`, `website_commit_meal_plan` |

| Action (`website_<name>`) | Effect | Wraps | Notes |
|---|---|---|---|
| `get_pantry_state` | read | `App.page.getState()` | today, version, pantry with days left, shopping list, last receipt, 28-ingredient catalog, 15-recipe index (no steps), page facts, rules |
| `rank_meal_plans` | read | `App.page.rankPlans(args)` | `{servings?: 1\|2, maxMinutes?: 15–45, limit?: 1–3}`; changes nothing |
| `add_pantry_items` | write | `App.page.addItems(items)` | steps of 0.25, 0.25 up to each ingredient's `maxQty` (30 units; flour 2,000 g); all lines checked before any change; `version++` |
| `set_pantry_quantities` | write | `App.page.setQuantities(items)` | exact amounts 0 to `maxQty`, 0 removes; all lines checked first; `version++` |
| `commit_meal_plan` | **irreversible** | `App.page.commitPlan(args)` | `{planId, servings, expectedVersion}`; re-checks version and pantry, deducts, adds shopping, issues `ZWP-YYYY-MM-DD-NNN`; `version++` |

`site.js` owns the confirmation dialog (`DIALOGS.commit_meal_plan`, `reviewDetails` via
`App.page.checkCommit`): title "Cook this 3-day plan?", confirm "Cook it & deduct", decline
"Not yet". The dialog opens only when the site's read-only check accepts the call.

## What the assistant can and cannot do

The assistant reads the pantry and days left, adds and sets pantry quantities, ranks plans
with a shopping list and savings estimate, and cooks a chosen plan after the browser's
confirmation. It **declines** to order groceries or delivery, take payment, quote live
store prices or stock, guarantee allergy/nutrition/food safety, create accounts or sync
devices, show another visitor's pantry, undo a cooked plan, or store more than 30 units of
one ingredient (flour is measured in grams and is capped at 2,000 g). Prices and shelf lives are chef reference values (data version 2026-12-27),
not live store data. Salt, pepper and water are assumed on hand.

## Privacy

Your messages and the page data the assistant reads are sent to the LLM provider you
choose in ⚙ AI model settings. Your model key stays in this browser (origin storage; on
localhost the runtime also keeps a cookie for the host name — use a key with a low spending
limit). The pantry, shopping list and receipt are saved only in this browser's
`localStorage`; there is no account, server or analytics, and the site loads no third-party
scripts. The page says all of this under **About this kitchen**, and the assistant reads
the same text through `get_pantry_state`.

## How other agent sites call this site

The network URL is the folder that holds `agent-manifest.json`, then the network name:
`https://changhyun512-glitch.github.io/zero-waste-pantry-chef/pantry_chef`.

- A caller runs this network in its own visitor's browser, on that visitor's key, with
  only the actions `bridge/bridge-actions.js` shares: the read `get_pantry_state`
  (`callerOrigins: ["*"]`). It returns the public kitchen data (catalog, recipe index,
  rules, page facts) and **the calling visitor's own saved pantry quantities** from this
  origin's `localStorage` in that same browser. It never returns another visitor's data,
  and no write is shared.
- Other sites get no site tools beyond that shared read; a calling assistant is told what
  this kitchen offers (its first instruction sentence) and its visitor is pointed to this
  page for anything else.
- This site calls no partner networks (`allowed_peers: []`, `peer_policy.mode: "closed"`).

## Hosting

Static hosting only (GitHub Pages). GitHub Pages sends `Access-Control-Allow-Origin: *`
on every file, which covers `agent-manifest.json`, `pantry_chef.network.json`, `links.json`,
`agent-mcp.json` and the two `.well-known` files. The repository ships an empty `.nojekyll`
file at its root: without it GitHub Pages runs Jekyll, which drops dot-directories and
made `.well-known/nsdeploy*.json` answer 404. Do not add `X-Frame-Options` or
`frame-ancestors` for `bridge/`: callers load `bridge/action-bridge.html` in a hidden
frame. GitHub Pages cannot add response headers, so a `Content-Security-Policy` header is
not available on GitHub Pages; the site loads no third-party scripts, has no coded tools,
and its code writes no HTML from strings (text goes through `textContent`). Other hosts that
support `_headers` should add:

```text
/agent-manifest.json
  Access-Control-Allow-Origin: *
/pantry_chef.network.json
  Access-Control-Allow-Origin: *
/links.json
  Access-Control-Allow-Origin: *
/agent-mcp.json
  Access-Control-Allow-Origin: *
/.well-known/nsdeploy.json
  Access-Control-Allow-Origin: *
/.well-known/nsdeploy-agent.json
  Access-Control-Allow-Origin: *
/runtime/sandbox-worker.js
  Content-Security-Policy: default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'
```

The site is served under a subpath (`/zero-waste-pantry-chef/`); `site.js` resolves the
manifest, network and actions against `new URL("./", import.meta.url)`, and all file
references are relative, so the subpath works. Keep the site up until at least
2027-01-19 10:00 KST (the end of judging): it must be free and unrestricted to access.

## Limits

- Static hosting only, with a patched copy of nsdeploy's browser runtime (`runtime/`,
  copied unchanged from the agentify-website skill; Apache-2.0).
- `write` actions (`add_pantry_items`, `set_pantry_quantities`) run without showing the
  visitor first, which the spec does not allow; they only change this browser's pantry and
  are undoable with the page's own −, +, Remove and Reset controls. Only `commit_meal_plan`
  is irreversible and always opens the browser's confirmation dialog.
- The assistant runs in the visitor's browser on the visitor's key, so the LLM provider
  must allow CORS (hosted Otari, OpenRouter, OpenAI and others do).
- The network file, including instructions, is public.
- Other agent sites get only the shared read `get_pantry_state`; cooking and pantry
  changes stay on this site's page.
- The pantry rotation is a planning aid: it does not check allergies, nutrition or food
  safety.

## Files

- `index.html` — the page: pantry, assistant section, plans, receipt, shopping list, "About this kitchen" facts.
- `styles.css` — self-contained styles, including the assistant's (no web fonts or external images).
- `script.js` — data (`App.INGREDIENTS` 28, `App.RECIPES` 15, `App.SAMPLE`, `App.RULES`) and the `App` class with `App.page`: state, deterministic engine, operations, `localStorage`, rendering.
- `site-actions.js` — registers the five actions.
- `site.js`, `chat-follow.js` — boot the assistant runtime, the confirmation dialog (`DIALOGS`, `reviewDetails`), and chat scroll following.
- `pantry_chef.hocon` — the two-agent network source.
- `pantry_chef.network.json`, `agent-mcp.json`, `.well-known/nsdeploy*.json`, `bridge/action-bridge.html`, `bridge/agent-manifest.json` — generated by `build_network.mjs`; do not edit by hand.
- `bridge/bridge-actions.js` — the shared read `get_pantry_state`.
- `agent-manifest.json`, `links.json` — public bundle files.
- `runtime/` — the browser runtime, copied unchanged from the skill, with `LICENSE.txt` (Apache-2.0).
- `tests/` — Node tests: DOM stand-ins, a scripted model, and `agentified.test.mjs`.
- `favicon.svg`, `assets/` — site icon, `assets/og-cover.png` (1200×630 cover) and `assets/screenshots/` (live-site screenshots: 01 pantry, 02 plans, 03 inline confirm, 04 assistant confirmation dialog, 05 receipt, 06 receipt + Plan JSON).
- `.nojekyll` — lets GitHub Pages serve every static file, `.well-known/` included.
- `LICENSE` — MIT for this site's own code (the runtime keeps Apache-2.0).

## Data model notes

- Pantry quantities use each ingredient's own unit (`head`, `ea`, `pack`, `bunch`,
  `bowl`, `piece`, `can`, `slice`, `cup`, `tbsp`, `tsp`, `clove`, `g`, `sheet`), in steps
  of 0.25. Recipe `needs` are per one serving; a two-serving plan doubles every amount.
- `addedOn` is the date an ingredient entered the pantry (a new line starts today). Days
  left = `shelfDays − days since addedOn`, clamped to 0; an item is expiring when 2 days
  or fewer are left. `App.now()` is the only place the site reads the clock; tests pin it
  with `App.fixedNow = "2026-12-27T10:00:00"`.
- Receipts number per day: `ZWP-YYYY-MM-DD-001`, `-002`, …
- `App.page` operations return `{ok: false, reason, field}` on refusal and change nothing.

## License

MIT for this site's own code (`LICENSE`). The `runtime/` folder is Apache-2.0 from
[cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web)
(`runtime/LICENSE.txt`).
