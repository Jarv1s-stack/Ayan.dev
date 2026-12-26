# Ayan.dev

Portfolio site and project lab for Ayan Abdimutalip. Fluctlight is included in this repository at [`projects/fluctlight/`](projects/fluctlight/) as a first-party page, with its Three.js scene and chat code served from the portfolio itself.

## Portfolio and CV

The homepage highlights selected work, links skills to source code, and presents the Meta certificate separately from project experience. Portfolio entry counts include the portfolio itself and grouped project entries. They do not represent employment history or production users.

The React example is [Budget Manager](https://github.com/Jarv1s-stack/manage-batget-app). The Next.js and TypeScript example is [Слышно](https://github.com/Jarv1s-stack/hackathon_2026), a call-review prototype that requires service credentials for its connected features.

## Browser demos

Project cards open browser demos and provide separate source links. The static
previews for Budget Manager and Слышно are built from
`project-sources/budget-manager` and `project-sources/slyshno-preview`.
Run `npm ci` and `npm run build` in the relevant source directory, then copy
its `dist/` contents to `projects/budget-manager/` or `projects/slyshno/`.
The Слышно preview uses sample records and disables recording and cloud services.
The inVision U and Game Health previews also disable external AI or support
delivery and use local demo data.

Jarvis and Event Platform currently have descriptive notes only. Their
cards link to those notes until public source or demo URLs are available.
GitHub Pages serves static files. Fluctlight's connected chat and speech
features require the configured Vercel deployment.

The editable English CV is [`cv.html`](cv.html), with a print-ready [`Ayan-CV.pdf`](Ayan-CV.pdf). It describes project work and certification. Add verified employment dates, team responsibilities, results and language levels when available. After editing the CV, use its print action to save a new PDF.

## Checks

With Node.js 22 or newer, run the following from the repository root.

```sh
node --test tests/*.test.mjs
node --check script.js
```

GitHub Actions runs these checks on pushes and pull requests. The tests cover portfolio counts, local links, CV content and API validation without contacting external services.

Fonts, icons and animation scripts are served locally. Font licenses are in `assets/fonts/` and `assets/fontawesome/`. GSAP is distributed under its [standard license](https://gsap.com/standard-license/).

On GitHub Pages, the contact form opens the visitor's email application. On Vercel, it uses the configured Telegram delivery handler described below.

**Live portfolio:** <https://jarv1s-stack.github.io/Ayan.dev/>
**Vercel deployment:** <https://ayan-dev-projects.vercel.app/>

## Project lab

Eight portfolio demos are listed in [`projects/`](projects/README.md), each with a direct Vercel URL. The set includes four interactive websites, a study planner, an expense tracker, an issue triage preview and a live RSS reading list. The Telegram bot and workflow scripts are source examples; the Study Buddy and Pocket Ledger bots are not active yet and need separate BotFather tokens plus a host with persistent storage.

Mori Studio and Form &amp; Field are fictional product concepts. Steppe Atlas route distances and stops are illustrative, not travel guidance. The storefront checkout is a demo and does not take payments.

## Telegram portfolio bot

The [@ayan_dev_portfolio_bot](https://t.me/ayan_dev_portfolio_bot) responds to `/start`, `/help`, `/projects`, `/contact` and `/chatid`. It runs through a Vercel webhook, so it does not need a polling process on a laptop. Keep `TELEGRAM_BOT_TOKEN` and `TELEGRAM_WEBHOOK_SECRET` in Vercel Production Secrets. After opening the bot and sending `/start`, use `/chatid` to get the chat ID, then save it as the `TELEGRAM_CHAT_ID` Production Secret to enable contact form notifications.

## AI assistant and contact form

The public site uses Vercel serverless handlers in [`api/`](api/). The browser sends chat messages to `/api/chat`; the handler adds Ayan's first-person persona prompt from [`data/digital_clone.json`](data/digital_clone.json) on the server and reads `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` from Vercel. Fluctlight streams timestamped speech through `/api/tts` with Fish Audio credentials on the server. Contact form submissions go to `/api/contact`, which reads `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` from that same environment.

For Vercel, set these values under **Project → Settings → Environment Variables**: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `TELEGRAM_CHAT_ID`, `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `FISH_AUDIO_API_KEY`, `FISH_AUDIO_MODEL_ID`, and optionally `FISH_AUDIO_TTS_MODEL`. Never put credentials in browser code, a workflow literal, or a committed `.env` file. Once configured, the contact form sends the visitor's name, email, optional Telegram handle, subject and message to the portfolio's Telegram inbox after submission.

The sample uses OpenRouter's [`openrouter/free` router](https://openrouter.ai/openrouter/free) by default, so model behavior can vary between requests. Set a fixed model in Vercel if you want stable selection. Fish Audio uses the configured voice ID as `reference_id`; if the service is unavailable, the Fluctlight page falls back to browser speech synthesis.

If a credential has been committed to a public repository, revoke and replace it. Removing it from the latest files does not remove older Git history.

GitHub Pages does not run the `/api` handlers. The portfolio and 3D scene still load there, while live AI chat, Fish Audio speech and contact delivery require the Vercel deployment with environment variables configured. Copy `.env.example` to `.env.local` for local development and keep that file private.

## Local preview

Open `index.html` in a local static server, or deploy the repository root to GitHub Pages. Direct live project links are in [`projects/README.md`](projects/README.md).
