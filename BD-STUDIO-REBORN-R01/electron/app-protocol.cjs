const path = require('node:path')
const fs = require('node:fs/promises')
const { pathToFileURL } = require('node:url')

const SCHEME = 'bd-studio'
const APP_URL = `${SCHEME}://app/index.html`

async function resolveAsset(dist, requestUrl) {
  const url = new URL(requestUrl)
  if (url.protocol !== `${SCHEME}:` || url.host !== 'app' || url.username || url.password) return null
  const pathname = decodeURIComponent(url.pathname)
  if (!pathname.startsWith('/') || /[\\\u0000:]/.test(pathname)) return null
  try {
    const root = await fs.realpath(dist)
    const file = await fs.realpath(path.join(root, pathname === '/' ? 'index.html' : pathname))
    const local = path.relative(root, file)
    if (!local || local === '..' || local.startsWith('..' + path.sep) || path.isAbsolute(local)) return null
    if (!(await fs.stat(file)).isFile()) return null
    return file
  } catch { return null }
}

function registerLocalApp(protocol, net, dist) {
  protocol.handle(SCHEME, async request => {
    if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, {status: 405})
    try {
      const file = await resolveAsset(dist, request.url)
      return file ? net.fetch(pathToFileURL(file).href, { method: request.method })
        : new Response(null, {status: 404})
    } catch { return new Response(null, {status: 400}) }
  })
}

module.exports = { SCHEME, APP_URL, resolveAsset, registerLocalApp }
