# Untangle

A free twelve-week planner that tells you, kindly, when a goal is delusional.

**Open it:** https://khushipatwa23.github.io/untangle/

No account, no subscription, no AI service. It runs entirely in your browser,
works offline, and can be installed like an app on a phone or laptop.

![Today: tasks, habits, an hour-by-hour timeline and live goal numbers](docs/screenshots/today.webp)

## Introduction

### Why it exists

Most planners assume you already know what to do and in what order. Real life looks different.
Three goals pull in three directions. Your head is full of half-thoughts ("order more tissue paper",
"what if the box was velvet?", "did I sound rude to Maya?"). And nobody tells you whether the date
you picked is realistic until it has already gone by.

Untangle starts from the mess. You empty your head in any order. It sorts the thoughts, shows each goal
as the knot it really is, untangles it into a clear order, and checks the arithmetic every week:
how much is left, how fast you actually finish things, and whether that adds up before the deadline.
When it doesn't, it says so. Kindly, and with a way out.

### How it works, in five steps

1. **Tell it your goals.** Up to three for the next twelve weeks, in plain words. From
   *"Make my first $1,000 from the box shop by 28 March"* it reads a target (1,000), a unit (dollars)
   and a deadline (28 Mar). You don't fill in any forms.
2. **Empty your head.** In the **Brain Dump** you type or paste everything: tasks, worries, ideas, errands.
   One thought per line, or a whole list at once. It shows up as a mind map around your photo (or a red heart, until you add one).
3. **Let it sort.** Press **Sort** and *Future Me* files every thought at once. Each one goes to the goal it
   belongs to, or to habits, notes, someday, *let it go* (rumination), or *you have it already*
   (duplicates). It also reads dates and times: "call the bank tomorrow at 3" becomes a task at 15:00
   tomorrow. You check it, drag anything that's wrong, and save. It learns from every correction.
4. **Untangle each goal.** A goal's steps appear as a knot of red string. Press **Untangle** and the strings
   pull straight into one numbered thread, the order to do things in. Each step shows the reason for its
   place: *due Friday*, *you flagged it*, *quick win*, *waits for something else*. Put it on the board and
   it splits into **This week**, **Next** and **Later**. This week holds about as much as you really finish.
5. **Live the days.** **Today** shows what's left, your habits, an hour-by-hour timeline and your goal numbers.
   **Week** lets you drag tasks between days, and **Month** is a calendar you can decorate with stickers.
   Each night the **Diary** gives you a page with a mood, a prompt, a photo, and the day's "receipts":
   what you finished and which habits you kept.

Every week, the **Season** page does the honest maths. It marks each goal *On track*, *Tight* or
*Delusional?*, with one-tap fixes like "Move the date to 9 Feb" or "Cut 7 things".

### What makes it different

- **Honest, not motivational.** A reality check is arithmetic: what's left, divided by your real pace
  over the last three weeks, against the weeks you have. It won't judge your pace until it has seen you finish a few things.
- **It thinks without AI.** Sorting, date reading, untangling and the reality checks are plain JavaScript
  on your device. No account and no subscription. If you want, you can connect a free model running on your
  own computer (see below).
- **Private by design.** Nothing leaves your browser. Not your goals, and not your diary. Your backup
  is a file you keep.
- **Your days and your plans talk to each other.** The diary pulls in what you actually did that day. Future Me
  notices patterns, like *"on days you walk before work, your mood averages 4.1 out of 5; on days you
  don't, 3"*.
- **Made to be enjoyed.** A scrapbook look, sticker months, six colour themes, your photo turned into a
  halftone print, and big satisfying stamps when you finish something.
- **Works anywhere.** On phones and laptops, online or offline, installed like an app or straight in the browser.

### Who it's for

- People juggling a side project, a new skill and a health goal at once.
- People who plan in twelve-week seasons instead of whole years.
- People who think in messy lists and want the order worked out for them.
- Anyone who wants a planner and a diary without handing their life to a cloud service.

### A day with Untangle

> **Morning.** Open **Today**: four things left, the welcome email at 10:00, lunch at 12:30.
> A yellow note says yesterday's "call the bank" is still open; one tap moves it here.
>
> **Whenever a thought pops up.** Throw it in the **Brain Dump**. Don't sort it now.
>
> **Evening.** Tick your habits, pick a face in the **Diary**, and write a few lines. The page already
> lists what you got done.
>
> **Sunday.** Sort the week's thoughts, untangle anything that grew, answer the weekly review in
> **Case Files → Proof**, and check the **Season**. If a goal says *Delusional?*, pick a fix and move on.

## Screenshots

| | |
| --- | --- |
| ![Brain dump as a mind map](docs/screenshots/brain-dump.webp) | ![Sorted for you, nothing saved yet](docs/screenshots/sort.webp) |
| **Brain Dump**: everything on your mind, as a mind map | **Sort**: Future Me files every thought at once |
| ![A goal's steps as a tangle of red string](docs/screenshots/tangle.webp) | ![Twelve weeks with reality checks](docs/screenshots/season.webp) |
| **Tangle**: press Untangle to get the order | **Season**: *On track*, *Tight* or *Delusional?* |
| ![A diary page with a mood, the day's receipts and a month of moods](docs/screenshots/diary.webp) | ![Decorating the month with stickers](docs/screenshots/decorate.webp) |
| **Diary**: a page a night, with a mood and the day's receipts | **Decorate**: covers, stickers, words, tape |

On a phone:

<p>
  <img src="docs/screenshots/phone-today.webp" width="200" alt="Today on a phone">
  <img src="docs/screenshots/phone-dump.webp" width="200" alt="Brain dump on a phone">
  <img src="docs/screenshots/phone-diary.webp" width="200" alt="Diary on a phone">
  <img src="docs/screenshots/phone-season.webp" width="200" alt="Season on a phone">
</p>

## What it does

| Page | What it is for |
| --- | --- |
| **Brain Dump** | Pour everything out, one thought per line, or paste a whole list. See it as a mind map ("Mess") or a list. |
| **Sort** | Future Me sorts every thought at once: into a goal, habits, notes, someday, *let it go*, or *you have it already* (duplicates). Nothing is saved until you press Save, and you can drag anything to another column first. |
| **Inbox** | The slow way: one thought at a time, filed into a folder with the number keys 1 to 9. |
| **Today** | What's left today, habits with dot trackers, an hour-by-hour timeline, and live goal numbers. Yesterday's open tasks show up as a carry-over. |
| **Diary** | One page a day: a mood (Glowing to Rough), a writing prompt, a photo, and the day's receipts (what you finished, habits kept). Saves as you type. A month-of-moods grid and past pages sit alongside, and Find searches it. Undo never touches it. |
| **Week** | Seven day columns. Drag tasks between days. Habits get a weekly grid. |
| **Month** | A calendar you can decorate with covers, stickers, words, washi tape, paper, and your own photos. |
| **Season** | Twelve weeks at a glance. Each goal gets a reality check: *On track*, *Tight*, or *Delusional?* |
| **Goal** | Board (Week / Next / Later / Done), Tangle, and The maths. The Tangle shows every step as a knot of red string. Press **Untangle** and the strings pull straight into one numbered thread: the order to do things in, with the reason for each place (*due Friday*, *quick win*, *waits for something else*). Nothing is saved until you put it on the board. |
| **Case Files** | Every list as a folder, plus Proof (what you finished, with weekly reviews) and Let go (deleted, restorable). |
| **Future Me** | Pace, best weekday, streaks, which habit goes with your better diary days, and letters to yourself that stay sealed until a date you choose. |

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
- **Diary patterns**: compares your diary moods on days you kept each habit with days you didn't (it needs about a week of moods).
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

Then go to **Settings → Sorting brain → Optional: use a free model on your own computer**, turn it on, and press **Test connection**.
Chrome and Edge allow this on the same computer. Safari usually blocks it.

## Your data

- Everything is saved in this browser on this device (localStorage, plus IndexedDB for photos).
  Nothing is sent anywhere.
- **Back up** from **Settings → Your data → Export a backup**. You get one `.json` file that also contains your
  photos and your diary. **Import** it on another device or browser to move everything across.
- Clearing your browser's site data erases the planner. Export first.

## Install it as an app

Untangle is a Progressive Web App: the website *is* the app. Install it straight from the
browser, with no app store, no download page, and nothing to pay. Once installed it gets its own
icon and window, and opens offline.

- **iPhone / iPad (Safari)**: Share → Add to Home Screen.
- **Android (Chrome)**: ⋮ menu → Install app (or Add to Home screen).
- **Mac / Windows (Chrome or Edge)**: the install icon in the address bar, or **Settings → As an app → Install Untangle**.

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
