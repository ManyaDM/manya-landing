import { NextResponse } from 'next/server'

// A/B test of /mapa-de-fugas (docs/ab-test-mapa-de-fugas.md).
// Off unless AB_MAPA_ENABLED === 'true': every request passes through untouched and everyone gets A.
// On: a 30-day cookie `ab_mapa` (a|b) splits visitors 50/50; B is served from /mapa-de-fugas/b through a
// rewrite (same URL, no redirect). ?variant=a|b forces a variant and updates the cookie (QA).
const COOKIE = 'ab_mapa'
const MAX_AGE = 30 * 24 * 60 * 60
const VARIANTS = ['a', 'b']

export function middleware(request) {
  if (process.env.AB_MAPA_ENABLED !== 'true') return NextResponse.next()

  const url = request.nextUrl
  const forced = (url.searchParams.get('variant') || '').toLowerCase()
  const current = request.cookies.get(COOKIE)?.value
  let variant = VARIANTS.includes(forced) ? forced : current
  if (!VARIANTS.includes(variant)) variant = Math.random() < 0.5 ? 'a' : 'b'

  const response = variant === 'b'
    ? NextResponse.rewrite(new URL('/mapa-de-fugas/b' + url.search, request.url))
    : NextResponse.next()
  if (variant !== current) {
    response.cookies.set(COOKIE, variant, {
      maxAge: MAX_AGE, path: '/', sameSite: 'lax',
      // Behind Cloudflare/Railway the app may see http: trust the proxy's protocol header too.
      secure: url.protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https',
    })
  }
  // The same URL serves two pages: never let a browser or CDN cache one for everybody.
  response.headers.set('Cache-Control', 'private, no-store')
  return response
}

// Exactly /mapa-de-fugas: /mapa-de-fugas/b, /mapa-de-fugas/lab and assets never reach the middleware.
export const config = { matcher: '/mapa-de-fugas' }
