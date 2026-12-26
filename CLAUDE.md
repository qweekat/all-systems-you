# all systems you: shared public app (0.x)

Read this first. It saves relearning the app every session.

## Layout
- `src/` is the real source. `docs/` is the built site that GitHub Pages serves, so never edit `docs/` by hand.
- `docs/downloads/` holds `all-systems-you-web.zip` (the web app to self-host) and `all-systems-you-beta-kit.zip` (the desktop kit). Both are rebuilt on every push.
- The working copy of `src/` is kept outside this repo and copied in on each push, so make changes there. A push replaces `src/` and `docs/` wholesale. Only root files such as this one, README and LICENSE stay put.
- A sister repo holds one person's private build. It shares code with this one, but no personal data, names or health details ever come here.

## Source files (`src/`)
- `helper.html`: the main app (Today, Quick, reports, settings, the bowel movements section and the rest).
- `lite.js`: the Lite tab, injected into helper. `onboarding.js`: the setup wizard, which must cover every new feature. `aftervisit.js`, `ai-helper.js`, `phone.js`, `adapter-phone.js`, `phone_patch.py`: other modules and the phone build.
- `pantry.template.html`: the pantry, meals and shopping list. Batch menus (`state.rot`, `rotBuild`, `rotHtml`) are optional, picked in any order, and follow the user's rules. With Household people at the table, menus also plan around them (`rotLvlAll`, `rotHH`). `openFix(id)` opens any recipe as a copy in the import checker with swaps (`subsFor`). Recipes can keep a `url`. `checker.html`: the meal checker, where `STARTER_PACKS` entries are `[level, regex, label, why, [source ids]]` with levels ok/avoid/ask/limit/note.
- `sources.json`: every resource used must be cited here and shown in the app. `changelog.json`: `{changes:[{v, date, items}]}`, newest first, and its top entry is the app version.
- `build.py`: `python3 src/build.py app` builds into `app/`, which then becomes `docs/`.

## Push steps (once at the end of the day)
1. `python3 src/build.py app`, zip `app/` into the shared zip, then rebuild the beta kit.
2. In this repo, `git pull`. Set aside `docs/downloads`, clear `docs/` except `.nojekyll`, copy `app/` into `docs/`, then restore `docs/downloads`.
3. Replace `src/`, leaving out `__pycache__` and any private inject scripts.
4. Re-zip `docs/downloads/all-systems-you-web.zip` and copy in the beta kit zip.
5. Grep for personal names. It must come back clean before you commit.

## Versioning
MAJOR.MINOR.PATCH: MINOR for features, PATCH for fixes. Write changelog items in plain language for users.

## Lite tab
Keep it small and one-tap, and event-based rather than clock-based:
- Moment buttons (I'm up, Eating now, Done eating, Going to bed) are stored in `lg.ev`.
- `liteSupps()` maps each item's `whens` and `afterH` to due times. `liteCarry()` moves a dose tied to a skipped meal to the next free meal and never doubles up. A late dose that goes with food says to eat first.
- Eating now: saved meals plus pantry foods are stored in `lg.ate`. Picking a saved meal adds its foods to the list.
- Bowel movements (`bmHtml`, on when `S.rhythm.bmCheck` is set): one tap per movement, stored in `lg.bm {t, q, n, ease, size, tags, note}`. The user's own buttons, details and goal are in `S.bmOpts`, `S.bmTags` and `S.bmGoal`.
- High fiber now (`liteFiberWait`): the button shows only once `S.rules.fiberMealMin` is set. Supplements not yet taken that fall inside the gap wait until it ends, unless `s.fiberOk` (the "Avoid with fiber" tick, unticked) or the item is a binder or fiber.

## Conventions
- This is not medical advice. Every number starts blank until the user enters one, every factor is something the user can set, and every rule cites a source.
- No personal names in any pushed file. Health examples stay generic.
- State is one object `S` in localStorage, and the day log is `dayLog(key)`. Use `save(); render();`. A click is handled by one delegated handler keyed on `data-*` attributes.
- Test headless with Playwright against `python3 -m http.server`.
- Commits are made as `qweekat <qweekat@users.noreply.github.com>`.
