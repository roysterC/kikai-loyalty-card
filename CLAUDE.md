# Kikai Stamps

- **Public repository.** No secrets, customer data, research or plans, in code, commits or history.
- **Ask before deploying or touching a live database.** `npm run migrate` refuses a remote one without `--remote`.
- **A business's data is only reached through `withBusiness`** (`src/lib/db.ts`), which makes Postgres hide every other business. `db()` alone is for sign-in, public links and the weekly job, where there's no business yet. A new table with a `business_id` needs a policy and grants in its migration; `tests/isolation.test.ts` checks.
- **The ledger is only added to.** Balances are summed, never stored. Mistakes are undone with a new row. All of it goes through `src/lib/stamps.ts`.
- **Links are built with `appUrl`**, never from the request's host. Tokens are stored as hashes.
- **Never rename or remove** a trade, theme, face, look or stamp in `src/content/stamp-cards.ts`: saved designs use the names.
- **Words**: plain British English, short, no jargon. Say "not stamped since", not "hasn't visited": a missed scan looks the same. Nothing made up: no invented numbers or quotes.
- **Look**: neutral and quiet; the shop's card is the only strong colour. Build from `src/components/ui.tsx` and the tokens in `src/app/globals.css`. Green, amber and red mean something (see that file), so don't decorate with them.
- Before finishing: `npm run typecheck && npm run lint && npm test`, and look at it on a phone-sized screen.
