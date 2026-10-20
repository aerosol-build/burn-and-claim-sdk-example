# Reclaim SOL with @burnandclaim/sdk

A one-page Next.js app that gets back the rent a Solana wallet's empty token accounts hold. Enter a wallet's address, see what it can reclaim, connect that wallet and claim it. Fork it as a start for your own.

## Run it

```bash
git clone https://github.com/aerosol-build/burn-and-claim-sdk-example.git
cd burn-and-claim-sdk-example
pnpm install
pnpm dev
```

Open http://localhost:3000, enter a wallet's address and press Scan. To claim, connect that wallet with any Wallet Standard wallet in your browser and press Claim now, then approve each request in the wallet.

It runs against Burn & Claim's production API, on mainnet: the SOL it reclaims is real.

## Your API key

It works without a key, at the API's anonymous rate limits. With your organization's key from the Burn & Claim partner dashboard, it gets your plan's limits: copy `.env.example` to `.env.local` and set `BURN_AND_CLAIM_API_KEY`. The key is read only by the server route, and never sent to the browser.

## How it works

- `app/Claim.tsx` scans the wallet with the SDK, totals what closing its empty token accounts returns after fees, and runs the cleanup with `reclaim`: the API packs the accounts into as few transactions as it can, the wallet signs each approval, and the API co-signs, sends and records every transaction.
- `app/burn-and-claim/[...path]/route.ts` is the page's way to the API. The API takes browser requests only from Burn & Claim's own pages, so the page calls this route, which passes each `/v1` request on, with your key when you've set one.

The SDK's docs, guides and API reference are on [Burn & Claim's developer docs](https://docs.burnandclaim.com/sdk).

## License

MIT
