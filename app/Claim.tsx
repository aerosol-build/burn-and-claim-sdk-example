'use client'

import {
  createClient,
  reclaim,
  type ReclaimResult,
  type Selection,
  type TransactionVersion,
} from '@burnandclaim/sdk'
import { useSignTransactions } from '@solana/react'
import {
  getWalletAccountFeature,
  type UiWallet,
  type UiWalletAccount,
  useConnect,
  useWallets,
} from '@wallet-standard/react'
import { type FormEvent, useMemo, useState } from 'react'

const CHAIN = 'solana:mainnet'

/** The API, through this app's own route (app/burn-and-claim), which holds the key, if any. */
function client() {
  return createClient({ baseUrl: `${window.location.origin}/burn-and-claim` })
}

/** Lamports, a decimal string, as SOL for people. */
function sol(lamports: bigint): string {
  return `${(Number(lamports) / 1e9).toLocaleString('en-US', { maximumFractionDigits: 6 })} SOL`
}

type Scan = { address: string; actions: Selection[]; lamports: bigint }

export function Claim() {
  const wallets = useWallets().filter(
    (wallet) => wallet.chains.includes(CHAIN) && wallet.features.includes('solana:signTransaction'),
  )
  const [account, setAccount] = useState<UiWalletAccount | null>(null)
  const [address, setAddress] = useState('')
  const [scan, setScan] = useState<Scan | null>(null)
  const [result, setResult] = useState<ReclaimResult | null>(null)
  const [status, setStatus] = useState('')

  async function onScan(event: FormEvent) {
    event.preventDefault()
    setScan(null)
    setResult(null)
    setStatus('Scanning…')
    try {
      const answer = await client().scan(address.trim())
      // Empty token accounts: closing one returns all the rent it holds.
      const empty = answer.assets.filter(
        (asset) =>
          asset.kind === 'empty_account' &&
          !asset.frozen &&
          asset.actions.some((option) => option.action === 'close'),
      )
      const lamports = empty.reduce(
        (sum, asset) =>
          sum + BigInt(asset.actions.find((option) => option.action === 'close')!.netLamports),
        0n,
      )
      setScan({
        address: answer.wallet,
        actions: empty.map((asset) => ({ assetId: asset.id, action: 'close' })),
        lamports,
      })
      setStatus('')
    } catch (error) {
      setStatus((error as Error).message)
    }
  }

  return (
    <section>
      <form onSubmit={(event) => void onScan(event)}>
        <label>
          Wallet address{' '}
          <input
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            spellCheck={false}
            size={46}
            required
          />
        </label>{' '}
        <button type="submit">Scan</button>
      </form>

      {scan && (
        <p>
          {scan.actions.length} empty account{scan.actions.length === 1 ? '' : 's'}:{' '}
          <strong>{sol(scan.lamports)}</strong> to reclaim, after fees.
        </p>
      )}

      {scan && scan.actions.length > 0 && !account && (
        <div>
          <p>Connect the wallet to claim it:</p>
          {wallets.length === 0 && <p>No Solana wallet found in this browser.</p>}
          {wallets.map((wallet) => (
            <ConnectButton
              key={wallet.name}
              wallet={wallet}
              onConnected={(accounts) => {
                const match = accounts.find((a) => a.address === scan.address)
                if (match) setAccount(match)
                else setStatus(`Connect the wallet ${scan.address}, not another.`)
              }}
            />
          ))}
        </div>
      )}

      {scan && account && !result && (
        <ClaimButton
          account={account}
          actions={scan.actions}
          onStatus={setStatus}
          onDone={(done) => {
            setResult(done)
            setScan(null)
          }}
        />
      )}

      {result && (
        <p>
          Reclaimed <strong>{sol(BigInt(result.totals.netLamports))}</strong> in{' '}
          {result.records.length} transaction{result.records.length === 1 ? '' : 's'}.
          {result.unconfirmed.length > 0 &&
            ` ${result.unconfirmed.length} more may still land: scan again in a minute.`}
        </p>
      )}

      {status && <p role="status">{status}</p>}
    </section>
  )
}

function ConnectButton({
  wallet,
  onConnected,
}: {
  wallet: UiWallet
  onConnected: (accounts: readonly UiWalletAccount[]) => void
}) {
  const [connecting, connect] = useConnect(wallet)
  return (
    <button
      type="button"
      disabled={connecting}
      onClick={() => void connect().then(onConnected)}
    >
      {wallet.name}
    </button>
  )
}

function ClaimButton({
  account,
  actions,
  onStatus,
  onDone,
}: {
  account: UiWalletAccount
  actions: Selection[]
  onStatus: (status: string) => void
  onDone: (result: ReclaimResult) => void
}) {
  const signTransactions = useSignTransactions(account, CHAIN)
  const versions = useMemo(() => transactionVersions(account), [account])
  const [busy, setBusy] = useState(false)

  async function claim() {
    if (versions.length === 0) {
      onStatus("This wallet can't sign the transactions Burn & Claim builds: try another wallet.")
      return
    }
    setBusy(true)
    try {
      const result = await reclaim(client(), {
        wallet: account.address,
        actions,
        transactionVersions: versions,
        // The wallet signs and never sends: the API co-signs and sends each one.
        signTransactions: async (transactions) =>
          (await signTransactions(...transactions.map((transaction) => ({ transaction })))).map(
            (output) => output.signedTransaction,
          ),
        onProgress: (event) => {
          if (event.type === 'preparing') onStatus('Preparing…')
          if (event.type === 'awaiting_wallet')
            onStatus(
              `Approve ${event.progress.approval} of ${event.progress.approvals} in your wallet…`,
            )
          if (event.type === 'submitted') onStatus('Sending…')
        },
      })
      onStatus(result.stopped ? result.stopped.message : '')
      if (result.records.length > 0 || result.unconfirmed.length > 0 || !result.stopped) {
        onDone(result)
      }
    } catch (error) {
      onStatus((error as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <button type="button" disabled={busy} onClick={() => void claim()}>
      Claim now
    </button>
  )
}

/** The transaction versions the wallet signs, from its signing feature: version 1 packs more per transaction. */
function transactionVersions(account: UiWalletAccount): TransactionVersion[] {
  const feature = getWalletAccountFeature(account, 'solana:signTransaction') as {
    readonly supportedTransactionVersions?: readonly ('legacy' | number)[]
  }
  const supported = feature.supportedTransactionVersions ?? ['legacy']
  return (['legacy', 0, 1] as const).filter((version) => supported.includes(version))
}
