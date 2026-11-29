# Handoff · status and pending work

Last updated: **November 29, 2026**. Read together with [CLAUDE.md](CLAUDE.md). When something here changes, update this file in the same commit.

## How to resume in a new session

1. Clone the repo and open the `First Way Health` folder in Claude Code (the desktop app's Code tab, or `claude` in a terminal inside the folder).
2. Paste this as the first message:

> Lee CLAUDE.md y HANDOFF.md. Resúmeme en 5 líneas en qué estado está el proyecto y qué está pendiente, y pregúntame por dónde seguimos.

## The company

- 3 partners, all admins in the app:
  - **Carlos** Eli Pérez Pérez: CEO · Commercial & Accounts, full-time with a salary.
  - **Diego** Alejandro Bohórquez Ascanio: COO · Operations & Quality.
  - **John Felipe** Cardona López: CTO · Data & Technology.
  - Diego and John keep their current jobs. Equity: one third each.
- Business: a nearshore BPO from Medellín for US companies (customer support and back office), sold through the "Operational Impact Model": diagnose → design → transition → operate → improve, with impact reported monthly.
- The business plan guide ("BPO Nearshore — Resumen, decisiones y plan de negocio") is in the app: Board → Committees → **Administrative Committee** (main guide, with checklists).
- **Open question:** the Oct 21 meeting chose healthcare clinics as the niche, while the guide recommends low-regulation US industries first (healthcare needs HIPAA and a BAA). The partners had to settle this when finishing the business case.

## What the app has (all live)

- **CRM:** dashboard, contacts, organizations (with the company as "Main"), pipeline and activity log.
- **Tasks & projects (Asana-style):**
  - My tasks, Inbox, and projects with Overview, List, Board, Calendar and Timeline views.
  - Milestones, approvals, dependencies, recurring tasks and email on assignment.
- **Agents & operations:** agent roster, client operations, license kits per role (business need vs risk & compliance), license matrix, seat use, onboarding and offboarding tasks.
- **Team chat (Slack-style):** channels (including private ones), DMs, threads, reactions, polls, pins, search, slash commands and a docked chat.
- **My notes (Keep-style):** private notes per person.
- **Board of Directors:** members, meetings with minutes, resolutions, action items, and committee pages with documents.
- **Corporate finance:**
  - Accounts in COP and USD, a single ledger, P&L, burn and runway.
  - Subscriptions and licenses with cost per agent.
  - Budget, cap table with vesting, and a month-end close checklist.
  - **Startup costs** (Nov 29, 2026): a menu of what it costs to start in Medellín. Required items always count; optional ones count when ticked. Items can carry a reduction (subsidy such as Ley 1780 de 2016 or art. 114-1 E.T., a startup program, or a free alternative) that is switched on once the partners know they qualify. Amounts are editable 2026 estimates, custom costs can be added, and the plan can become the monthly budget. Choices live in `settings.finance.startup`. The plan feeds the Overview: a 12-month cash projection chart (current burn vs. burn + plan) and the runway with the plan.
- **Settings:** team access and roles, email (EmailJS, optional), committees, data import/export.
- **Sign-in:** password, magic link and "Forgot your password?".

## Pending, in priority order

1. **New name "Ethryon" and the brand design.** "Aetherium" is already used in Colombia.
   - **Name:** the partners chose **Ethryon** (Nov 2026). Checks:
     1. Exact name in RUES: clear.
     2. Similar marks in SIC class 35 and USPTO: clear.
     3. Domain: the partners chose **Ethryon.ai** (Nov 29, R-2026-025). Example emails in the app and the brand guide use @ethryon.ai.
     4. Dictation to 3 English speakers: pending.
     - The earlier options (Aethryon, Aetharis, Zenithia) were dropped.
   - **Design:** four directions, all with the name Ethryon and a symbol built on the E.
     - A · Orbit: a gold geometric E whose middle line is a full orbit (ellipse + small planet), Unbounded caps on night blue.
     - B · Ledger: an E drawn with fine rules and a gold ledger line, serif Newsreader, a lot of white.
     - C · Zenith: an E whose middle arm rises in gold, a brighter blue, Archivo lowercase.
     - D · Trident: the E as a horizontal trident (three points, a gold shaft through the middle), deep-sea blues, Barlow Condensed caps.
   - **Presentation:** Claude Design, https://claude.ai/artifact/HjjrV8DAwUVkqZG11PVcCQ. Version 23: 21 slides with the orbit A and the trident D, and a 4-column comparison.
   - **Vote:** https://claude.ai/artifact/Uyjw9h4oLri59wazJyXm5B. Each partner scores the 4 designs from 1 to 5 on the 6 criteria of the comparison slide and sends the vote. The highest total wins; on a tie, the favourite of more partners wins. Votes save only for people with **edit** access, so Felipe shares it from Share with edit rights.
   - **Chosen (Nov 28, 2026): D · Tridente.** The app is rebranded: name Ethryon, trident mark (sidebar, sign-in, favicon, Main company logo), Tridente colors in light and dark mode, Barlow Condensed wordmark. Old names in saved settings (Aetherium, First Way Health) migrate to Ethryon on load.
   - Brand guide redone for Ethryon · Tridente (Nov 29, 2026): `brand/brand-guidelines.html` and `brand/Ethryon-Brand-Guidelines.pdf`.
   - Still pending: the dictation check, buying ethryon.ai, and filing the SIC trademark (it is in Finance → Startup costs).
2. **Supabase upgrades.** Confirm with Felipe which scripts he has run, in this order: `schema.sql` (done), `chat.sql`, `upgrade-01.sql`, `upgrade-02.sql`, `upgrade-03.sql`. Without them:
   - Projects, finance, custom channels, threads and reactions don't sync.
   - Notes stay in each browser.
   - Agents and operations fail to save.
3. **Check the Oct 21 meeting import in production.**
   - Felipe imported `aetherium-meeting-2026-10-21.json`, but it was never verified, because Claude can't sign in.
   - Expected result:
     - The meeting "Strategy meeting · business, services and client acquisition" (Oct 21) and the Sunday Oct 25 working session.
     - Resolutions R-2026-007 to 012.
     - The project "Company launch · ready to invoice in 30 days" with 19 tasks.
     - The Administrative Committee with the guide, and a `#resources` channel.
     - English roles for the 3 partners, and the tools task reassigned to Diego.
4. **Check the Nov 28–29 meetings import in production.** Felipe imports `Downloads\ethryon-meetings-2026-11-28-29.json` (Settings → Data → Add from file). Expected: 2 held meetings + the Tuesday Dec 1 review, resolutions R-2026-013 to 026, the projects "Shareholders' agreement · consolidated company" and "Business case · product and pricing" with 26 tasks, and the Nov 29 roles. Open questions noted in the tasks: who the lawyer is ("Eli"), which law "Ley 13" means, and the AI/hybrid service plans vs. AI for internal use only.
5. **Test "Forgot your password?" with a real email.** It was only tested against a fake Supabase. The app URL must be in Supabase → Authentication → URL Configuration → Redirect URLs.
6. **Optional: direct email.** Configure EmailJS in Settings → Email. Without it, emails open in Gmail or Outlook ready to send.

## Ideas proposed, not started

- A daily email digest from the server (tasks due, note reminders, chat mentions). It needs a Supabase Edge Function plus a scheduled job (cron).
- File attachments (contracts, board packs, receipts) with Supabase Storage.
- Invoicing and accounts receivable, tied to Finance.
- A monthly board or investor update generated from the app's numbers.
- Automation rules, e.g. "deal won → create the onboarding project".
- A company handbook or wiki (SOWs, operating structure). Committee documents are a first step.
- An installable phone app (PWA) with notifications.

## Files that are not in the repository

- `Downloads\aetherium-*.json` on Felipe's old PC: the import files with the partners' real emails and phones. They were already imported, so keep them only as a private backup and never commit them.
- Data lives in Supabase, the presentation and brand canvas in Felipe's claude.ai account, and demo data in each browser.
