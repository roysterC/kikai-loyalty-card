# Kikai Stamps

Digital stamp cards for salons, cafés and other small businesses. Customers get
a card by scanning a sign, hold it up at the till, and the stamp lands by
itself. The owner sees who hasn't been in for a while.

**This repository is public.** Never commit secrets, customer details or
business plans to it.

## Run it

You need Node 22.9 or later and Postgres 15 or later.

```bash
npm install
cp .env.example .env.local   # then fill in DATABASE_URL
npm run migrate
npm run dev
```

Without an email key, sign-in links are printed in the server's log.

Browsers only allow the camera on `https://` or `localhost`. To try the scanner
on a phone, use a deployed preview.

## Check it

```bash
npm run typecheck
npm run lint
npm test
```

The tests wipe and rebuild the database in `TEST_DATABASE_URL`, whose name must
end in `_test`.

## Where things are

| Path | What |
| --- | --- |
| `src/app/(owner)` | The owner's pages: customers, card, scanner, settings |
| `src/app/scan` | The hands-free scanner |
| `src/app/s/[code]` | Where a card's own code leads: stamp it from a phone's camera |
| `src/app/j/[code]` | Where the counter sign leads: get a card |
| `src/app/c/[key]` | A customer's own card |
| `src/lib/stamps.ts` | Every rule about stamps and rewards |
| `src/lib/quiet.ts` | When a regular counts as gone quiet |
| `db/migrations` | The database, in order |

## Put it live

1. Create a Postgres database in London and set the variables in `.env.example`.
   `APP_URL` is the app's real address: every link and QR code is built from it,
   so choose it before printing any signs.
2. Run `npm run migrate -- --remote` against it.
3. Deploy. `vercel.json` sets the London region and the Monday email.

The database user must be allowed to create roles, as the migration makes
`stamps_tenant`. Use the direct connection to migrate and the pooled one to run.
