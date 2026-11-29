# Ethryon · CRM & Board — instructions for Claude

Read this file and [HANDOFF.md](HANDOFF.md) before doing anything. HANDOFF.md holds the current status, decisions and pending work.

## Who you work with

- Felipe (John Felipe Cardona López, CTO) builds and runs this app for a 3-partner startup: a nearshore BPO in Medellín, Colombia, serving US companies.
- **Reply in Spanish.** The app UI, code, comments and commit messages stay in **English**.
- Felipe is not a developer by trade: explain in plain words, say what he has to do himself (Supabase, Claude Design, GitHub settings) as numbered steps, and keep answers short.
- He usually wants changes committed and pushed to `main` once they are tested, so the live site updates. Ask before anything destructive. Never `git push --force`.

## Links

- Production (team, sign-in): https://stick474-arch.github.io/first-way-health-crm/
- Demo (fictional data, no sign-in): https://stick474-arch.github.io/first-way-health-crm/demo/
- Repository: https://github.com/stick474-arch/first-way-health-crm (public, GitHub Pages from `main` / root)
- Database: Supabase project in `js/config.js` (publishable key only)

## How the app is built

- Plain HTML/CSS/JS, **no framework and no build step**. Classic `<script>` tags (no ES modules) loaded in order from `index.html`; it also works from `file://`.
- Global modules: `U` (util), `Store` (data), `Sample` (demo data), `UI` (icons, modals, forms, menus, toasts), `Md` (Markdown renderer), `Chat`/`ChatUI`/`ChatDock`, `Work` + `TaskDrawer` (Asana-style tasks), `Mailer` (email), `Notes`, `Fin` (finance engine), `Cloud` (Supabase), `Actions` (shared create/edit flows), `Parts`, `Views.*` (one per page), `App` (router, nav, shortcuts), `Committees`.
- Routing by hash: `#/<view>/<params>`. Each `Views.x` exports `render(root, params)` and `actions`.
- Clicks go through one delegated handler: `data-act="name"` looks in the current view's `actions`, then `Actions`, then the app's global actions.
- **Roles:** admin / member / viewer. Viewers get a read-only UI: any action named `new…`/`edit…` or listed in `WRITE_ACTS` (in `js/app.js`) is blocked for them. Add new write actions to `WRITE_ACTS`.
- **Data:** `Store` keeps every collection in memory (`PREFIX` in `js/store.js` lists them). Local/demo mode saves to `localStorage` (`fwh-crm-*` for production/local, `fwh-demo-*` for the demo). Cloud mode syncs each record to Supabase table `crm_records (id, collection, data jsonb)`.
- New collections: add them to `PREFIX` and `defaults()` in `js/store.js`. After `supabase/upgrade-03.sql` the database accepts any lowercase collection name, so no SQL change is needed.
- Chat lives in `crm_messages` + `crm_message_marks`; personal notes in `crm_notes` (private per person). Those tables need `supabase/chat.sql` and `upgrade-02.sql`.
- **Demo data:** `js/sample.js`. When you add sample data for a new section, bump `Sample.VERSION`: existing demos then refresh themselves once.
- **Import files:** Settings → Data → *Add from file* runs `Store.mergeJSON`:
  - It matches people by email and other records by id, and fills only empty fields.
  - A file can also carry `updates` (change existing records, matched by id, email or title) and `settingsAdd` (committees, committee info, chat channels).
  - This is how Felipe loads meeting minutes, tasks and the like into production, because Claude cannot write to his Supabase.

## Before every commit

1. `node --check` every JS file you changed.
2. Run `node tools/sync-demo.mjs`. It stamps `?v=` cache-busting versions on every asset and regenerates `demo/index.html`. **Never edit `demo/index.html` by hand.**
3. Test in the demo: run `node tools/serve.mjs` in the background, then open http://localhost:5173/demo/.
   - Reload the page after a change: hash navigation alone keeps the old scripts.
   - Use a 1280×860 viewport to see the desktop layout.
4. Commit in English, ending with the attribution line the session asks for, and push to `main`.

## Hard rules

- **Never put personal data in the repository** (it is public): no partners' emails, phones or ID numbers. Import files with real data go to Felipe's Downloads folder, never into the repo (`aetherium-*.json` is git-ignored).
- **Never put a Supabase `service_role`/secret key in the browser** or the repo. Only the publishable key belongs in `js/config.js`.
- **Claude cannot write to Felipe's Supabase.** Database changes are `.sql` files in `supabase/` that he runs in the SQL Editor; data changes are import files he loads in Settings.
- **No patient health information (PHI)** in the app: it is not a HIPAA-compliant system.
- **Production never shows sample data** and never falls back to data saved in the browser.
- Do not type passwords or sign in for Felipe. If a page needs a sign-in, ask him to do it.
- On Windows: Python is not installed. For multi-line file patches, write a small Node script to a temp file and run it, instead of shell heredocs with quotes. In JS `String.replace`, a replacement string containing `$'` or `$&` is special: use a function or `split/join`.

## Project map

```
index.html            App shell (edit this; demo/index.html is generated)
css/app.css           Design tokens (light/dark) and every style
js/config.js          Supabase URL + publishable key
js/store.js           Data model, collections, constants, import/export
js/sample.js          Demo data (bump VERSION when it changes)
js/cloud.js           Supabase auth (sign-in, forgot password), sync, realtime
js/app.js             Router, navigation, global actions, WRITE_ACTS
js/actions.js         Create/edit flows shared across views
js/views/*.js         One file per page (dashboard, contacts, organizations, pipeline,
                      activities, tasks, ops, chat, notes, board, committees, finance, settings)
js/work.js, taskdrawer.js   Asana-style tasks: projects, sections, task panel, inbox
js/chat.js, chatui.js, chatdock.js   Slack-style chat
js/notes.js           Keep-style personal notes engine
js/finance.js         Finance calculations (cash, burn, runway, P&L, licenses, startup cost plan)
js/md.js              Markdown for committee documents (tables, clickable checklists)
js/mailer.js          Email: opens Gmail/Outlook, or sends through EmailJS if configured
supabase/*.sql        schema.sql, chat.sql, then upgrade-01, -02, -03 in order
brand/                Ethryon brand guidelines, direction D · Tridente (HTML source + PDF printed from it with headless Chrome); keep in sync with css/app.css tokens and UI.brandMark
tools/serve.mjs       Local server (port 5173)
tools/sync-demo.mjs   Version stamps + demo generation (run before each commit)
```
