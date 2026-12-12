import type { SubstatsResponse, SupportedProviders } from './types'
import getProviders from './providers'

const providers = getProviders()
const cors = { 'Access-Control-Allow-Origin': '*' }

function result(data: SubstatsResponse): Response {
  const response = Response.json(data, { headers: cors })
  if (data.failed) response.headers.set('Cache-Control', 'no-store')
  return response
}

export default async function handler(
  request: Request,
  env: Env,
): Promise<Response> {
  const url = new URL(request.url)
  const pathname = url.pathname.replace(/\/$/, '')
  const notFound = () =>
    new Response('404 Not Found', { status: 404, headers: cors })
  if (pathname !== '/stats' && !pathname.startsWith('/stats/'))
    return notFound()
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        ...cors,
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Access-Control-Allow-Headers': '*',
      },
    })
  }
  if (request.method !== 'GET') return notFound()
  if (pathname === '/stats')
    return Response.json(Object.keys(providers), { headers: cors })
  if (pathname === '/stats/common') {
    const endpoint = url.searchParams.get('endpoint')
    const datapath = url.searchParams.get('datapath')
    if (!endpoint || !datapath) {
      return Response.json(
        { message: 'Invalid request' },
        { status: 400, headers: cors },
      )
    }
    return result(await providers.common('', env, endpoint, datapath))
  }

  // Split before decoding: a feed URL is a single percent-encoded path segment.
  const match = pathname.match(/^\/stats\/([^/]+)\/([^/]+)$/)
  if (!match) return notFound()
  let source: string
  let key: string
  try {
    source = decodeURIComponent(match[1])
    key = decodeURIComponent(match[2])
  } catch {
    return Response.json(
      { message: 'Invalid URL encoding' },
      { status: 400, headers: cors },
    )
  }
  if (
    source === 'common' ||
    !Object.prototype.hasOwnProperty.call(providers, source)
  ) {
    const message =
      source === 'common'
        ? 'Use /stats/common?endpoint={a}&datapath={b} please'
        : `'${source}' is not supported yet`
    return Response.json({ message }, { status: 501, headers: cors })
  }
  return result(await providers[source as SupportedProviders](key, env))
}
