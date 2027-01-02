# Kikai Stamps

Digital stamp cards for salons, cafés and other small businesses. Customers get
a card by scanning a sign, hold it up at the till, and the stamp lands by
itself. The owner sees who hasn't been stamped for a while, and can write to
customers who've said yes to offers.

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
| `src/app/(owner)` | The owner's pages: home, messages, reports, card, customers, settings |
| `src/app/_tour` | The product page's example shop, shown in the app's own screens |
| `src/app/setup` | A new owner's first card, step by step |
| `src/app/scan` | The hands-free scanner |
| `src/app/s/[code]` | Where a card's own code leads: stamp it from a phone's camera |
| `src/app/j/[code]` | Where the counter sign leads: get a card |
| `src/app/c/[key]` | A customer's own card |
| `src/lib/stamps.ts` | Every rule about stamps and rewards |
| `src/lib/quiet.ts` | When a regular counts as gone quiet |
| `src/lib/reports.ts` | What a shop has done lately, counted from the ledger |
| `src/lib/messages.ts` | Offers by email and in Google Wallet: who gets them, when, and sending them |
| `src/lib/wallet` | Cards in Apple Wallet and Google Wallet, and keeping them up to date |
| `src/app/api/apple` | The addresses iPhones call. Apple sets their shape |
| `db/migrations` | The database, in order |

## Put it live

1. Create a Postgres database in London and set the variables in `.env.example`.
   `APP_URL` is the app's real address: every link and QR code is built from it,
   so choose it before printing any signs.
2. Run `npm run migrate -- --remote` against it.
3. Deploy. `vercel.json` sets the London region, the Monday email and the
   morning job, which sends the day's messages and retries wallet updates.

When a change adds a file to `db/migrations`, run it before deploying.

The database user must be allowed to create roles, as the migration makes
`stamps_tenant`. Use the direct connection to migrate and the pooled one to run.

## Email

Everything goes through [Resend](https://resend.com). Its free plan stops at a
daily limit, which one message to a busy shop's customers can pass, so check the
plan before shops start using Messages.

## Turn on the wallets

Each wallet stays off, with no button shown, until its settings are there.
Redeploy after adding them.

**Google Wallet**

1. Open an issuer account in the Google Pay & Wallet console. Its number is
   `GOOGLE_WALLET_ISSUER_ID`.
2. In Google Cloud, turn on the Google Wallet API, make a service account and
   download a JSON key for it. The whole file is `GOOGLE_WALLET_KEY`.
3. Back in the Wallet console, invite the service account's address as a
   Developer.
4. Until Google grants publishing access, only test accounts can add cards and
   they say "[TEST ONLY]".

**Apple Wallet**

1. In an Apple Developer account, make a Pass Type ID and a certificate for it.
2. Set `APPLE_PASS_CERT` and `APPLE_PASS_KEY` to the certificate and its private
   key as PEM text, and `ISSUER_DETAILS` to the issuer's name and address.
3. Download Apple's "Add to Apple Wallet" badge (UK English, SVG) and save it as
   `public/add-to-apple-wallet.svg`. Apple doesn't allow a home-made one.

The certificate lasts about a year. Renew it for the same Pass Type ID, or
cards already on phones stop updating.

Apple's update alerts only work on the live site, so test them there on a real
iPhone.
