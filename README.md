# Untangle

A free twelve-week planner that tells you, kindly, when a goal is delusional.

**Open it:** https://khushipatwa23.github.io/untangle/

No account, no subscription, no AI service. It runs entirely in your browser,
works offline, and can be installed like an app on a phone or laptop.

![Today: tasks, habits, an hour-by-hour timeline and live goal numbers](docs/screenshots/today.webp)

## Screenshots

| | |
| --- | --- |
| ![Brain dump as a mind map](docs/screenshots/brain-dump.webp) | ![Sorted for you, nothing saved yet](docs/screenshots/sort.webp) |
| **Brain Dump**: everything on your mind, as a mind map | **Sort**: Future Me files every thought at once |
| ![A goal's steps as a tangle of red string](docs/screenshots/tangle.webp) | ![Twelve weeks with reality checks](docs/screenshots/season.webp) |
| **Tangle**: press Untangle to get the order | **Season**: *On track*, *Tight* or *Delusional?* |
| ![Decorating the month with stickers](docs/screenshots/decorate.webp) | ![Tell me all your goals](docs/screenshots/welcome.webp) |
| **Decorate**: covers, stickers, words, tape | **Start**: three goals in plain words |

On a phone:

<p>
  <img src="docs/screenshots/phone-today.webp" width="260" alt="Today on a phone">
  <img src="docs/screenshots/phone-dump.webp" width="260" alt="Brain dump on a phone">
  <img src="docs/screenshots/phone-season.webp" width="260" alt="Season on a phone">
</p>

## What it does

| Page | What it is for |
| --- | --- |
| **Brain Dump** | Pour everything out, one thought per line, or paste a whole list. See it as a mind map ("Mess") or a list. |
| **Sort** | Future Me sorts every thought at once: into a goal, habits, notes, someday, *let it go*, or *you have it already* (duplicates). Nothing is saved until you press Save, and you can drag anything to another column first. |
| **Inbox** | The slow way: one thought at a time, filed into a folder with the number keys 1 to 9. |
| **Today** | What's left today, habits with dot trackers, an hour-by-hour timeline, and live goal numbers. Yesterday's open tasks show up as a carry-over. |
| **Week** | Seven day columns. Drag tasks between days. Habits get a weekly grid. |
| **Month** | A calendar you can decorate with covers, stickers, words, washi tape, paper, and your own photos. |
| **Season** | Twelve weeks at a glance. Each goal gets a reality check: *On track*, *Tight*, or *Delusional?* |
| **Goal** | Board (Week / Next / Later / Done), Tangle, and The maths. The Tangle shows every step as a knot of red string. Press **Untangle** and the strings pull straight into one numbered thread: the order to do things in, with the reason for each place (*due Friday*, *quick win*, *waits for something else*). Nothing is saved until you put it on the board. |
| **Case Files** | Every list as a folder, plus Proof (what you finished, with weekly reviews) and Let go (deleted, restorable). |
| **Future Me** | Pace, best weekday, streaks, and letters to yourself that stay sealed until a date you choose. |

Shortcuts: `⌘K` / `Ctrl K` to find, `⌘Z` / `Ctrl Z` to undo. In the Inbox, use `1` to `9`
to file, and `E` / `S` / `N` to edit, split, or skip.

## How "Future Me" works without AI

Everything smart runs as plain JavaScript on your device (`js/brain.js`):

- **Thought type**: rules that spot tasks, habits ("every morning…"), ideas ("what if…"),
  notes, someday wishes, events, and worries to let go of.
- **Dates and times**: reads "tomorrow at 3", "next Friday", "on the 14th", "9:30pm", and similar.
- **Goals**: reads numbers, units, and deadlines from a sentence like "Make my first $1,000 by 28 March".
- **Which goal a thought belongs to**: a small naive Bayes classifier. It starts from the words
  in your goals and **learns from every thought you sort**.
- **Duplicates**: word-overlap similarity against everything you already have.
- **Untangle order**: overdue and dated steps first, then flagged ones, then quick wins (calls, emails, orders); steps that wait on something else go last. This week holds about what you finish in a week.
- **Reality check**: compares what's left with what you have actually finished in the last
  three weeks. It needs a few finished things before it judges your pace.

### Optional: a free local model

If you want, sorting can ask a free open model running on your own computer through
[Ollama](https://ollama.com). It is off by default. If the model isn't reachable,
the built-in engine takes over.

```sh
ollama pull llama3.2
OLLAMA_ORIGINS=https://khushipatwa23.github.io ollama serve
```

Then go to **Settings → A local model**, turn it on, and press **Test connection**.
Chrome and Edge allow this on the same computer. Safari usually blocks it.

## Your data

- Everything is saved in this browser on this device (localStorage, plus IndexedDB for photos).
  Nothing is sent anywhere.
- **Back up** from **Settings → Your data → Export**. You get one `.json` file that also contains your
  photos. **Import** it on another device or browser to move everything across.
- Clearing your browser's site data erases the planner. Export first.

## Install it as an app

Untangle is a Progressive Web App: the website *is* the app. Install it straight from the
browser, with no app store, no download page, and nothing to pay. Once installed it gets its own
icon and window, and opens offline.

- **iPhone / iPad (Safari)**: Share → Add to Home Screen.
- **Android (Chrome)**: ⋮ menu → Install app (or Add to Home screen).
- **Mac / Windows (Chrome or Edge)**: the install icon in the address bar, or **Settings → Install**.

Updates download in the background whenever you open it online, and apply the next time you open it.

## Run it locally

It is a static site with no build step and no dependencies.

```sh
python3 -m http.server 8080   # then open http://localhost:8080
npm test                      # unit tests for the sorting / date / goal engine (Node 18+)
```

The service worker (offline mode) is turned off on `localhost`, so your edits show up immediately.
If you change files, bump `VERSION` in `sw.js` so that people who already have the app get the update.

## Host your own copy for free

1. Fork this repository on GitHub.
2. **Settings → Pages → Build and deployment**: Source *Deploy from a branch*, branch `main`, folder `/ (root)`.
3. Your copy goes live at `https://<your-username>.github.io/untangle/`.

## Credits

- Code and artwork (stickers, covers, icons) are original and released under the MIT licence.
- Fonts: [Anton](https://github.com/googlefonts/AntonFont), [Instrument Serif](https://github.com/Instrument/instrument-serif),
  and [DM Sans](https://github.com/googlefonts/dm-fonts), all under the SIL Open Font License
  (see `assets/fonts/OFL-*.txt`).
