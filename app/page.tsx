import { Claim } from './Claim.tsx'

export default function Page() {
  return (
    <main>
      <h1>Reclaim SOL</h1>
      <p>
        Every empty token account holds rent. Closing it gives the rent back to the wallet.
      </p>
      <Claim />
    </main>
  )
}
