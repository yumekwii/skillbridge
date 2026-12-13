import app from '../server/index.mjs'

export default function handler(req, res) {
  const incoming = new URL(req.url || '/', 'http://localhost')

  // Get the original API path forwarded by Vercel.
  const route = incoming.searchParams.get('__path')

  if (!route) {
    return res.status(400).json({
      error: 'Missing API route.'
    })
  }

  const segments = route.split('/')

  if (
    segments.length === 0 ||
    segments.some(segment =>
      !segment || segment === '.' || segment === '..'
    )
  ) {
    return res.status(400).json({
      error: 'Invalid API route.'
    })
  }

  // Preserve the original query parameters.
  const query = new URLSearchParams(incoming.searchParams)
  query.delete('__path')

  const queryString = query.toString()
  const apiPath = segments
    .map(segment => encodeURIComponent(segment))
    .join('/')

  // Restore the original Express API path.
  req.url = `/api/${apiPath}${
    queryString ? `?${queryString}` : ''
  }`

  return app(req, res)
}