import app from '../server/index.mjs'

// Vercel routes /api/* to this catch-all function. Preserve the /api prefix
// for existing Express route definitions, regardless of function path rewriting.
export default function handler(req, res) {
  const originalUrl = req.url || '/'
  const parsedUrl = new URL(originalUrl, 'http://localhost')

  if (parsedUrl.pathname !== '/api' && !parsedUrl.pathname.startsWith('/api/')) {
    parsedUrl.pathname = `/api${parsedUrl.pathname === '/' ? '' : parsedUrl.pathname}`
    req.url = `${parsedUrl.pathname}${parsedUrl.search}`
  }

  return app(req, res)
}
