// The page's way to Burn & Claim's API. The API takes browser requests only
// from Burn & Claim's own pages, so the browser calls this route, and the
// route passes each /v1 request on, with your API key when you've set one.
// The key stays on the server.
import { PRODUCTION_API } from '@burnandclaim/sdk'

export const dynamic = 'force-dynamic'

type Context = { params: Promise<{ path: string[] }> }

async function pass(request: Request, { params }: Context) {
  const { path } = await params
  if (path[0] !== 'v1') return new Response(null, { status: 404 })
  const url = new URL(`/${path.map(encodeURIComponent).join('/')}`, PRODUCTION_API)
  url.search = new URL(request.url).search
  const key = process.env.BURN_AND_CLAIM_API_KEY?.trim()
  const answer = await fetch(url, {
    method: request.method,
    headers: {
      'Content-Type': request.headers.get('Content-Type') ?? 'application/json',
      ...(key ? { Authorization: `Bearer ${key}` } : {}),
    },
    body: request.method === 'GET' ? undefined : await request.text(),
  })
  return new Response(answer.body, {
    status: answer.status,
    headers: { 'Content-Type': answer.headers.get('Content-Type') ?? 'application/json' },
  })
}

export { pass as GET, pass as POST }
