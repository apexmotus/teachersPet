// Read-only smoke test against a deployed Teacher's PET URL.
// Usage: node scripts/smoke.mjs https://innobuntu-teachers-pet-dev.vercel.app [--indexable]
// Pass --indexable for production, where robots.txt must allow crawling;
// every other environment must block it.
// Never writes: no sign-ups, no logins, no form submissions.
import { chromium } from 'playwright'

const args = process.argv.slice(2)
const base = args.find((a) => !a.startsWith('--'))?.replace(/\/$/, '')
const expectIndexable = args.includes('--indexable')
if (!base) {
  console.error('usage: node scripts/smoke.mjs <base-url> [--indexable]')
  process.exit(2)
}

const failures = []
const check = (name, ok) => {
  console.log(`${ok ? '✓' : '✗'} ${name}`)
  if (!ok) failures.push(name)
}
const visible = (locator) => locator.first().isVisible({ timeout: 10000 }).catch(() => false)

// SMOKE_BROWSER_CHANNEL=chrome reuses an installed Chrome instead of Playwright's download
const channel = process.env.SMOKE_BROWSER_CHANNEL
const browser = await chromium.launch(channel ? { channel } : {})
const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
const consoleErrors = []
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push(`${page.url()}: ${m.text()}`)
})

try {
  // Landing page
  const home = await page.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 30000 })
  check('home responds 200', home.status() === 200)
  // Catch Vercel Deployment Protection: an SSO redirect lands off-host and
  // would otherwise false-positive every "responds 200" check
  check('no auth-wall redirect (still on target host)', page.url().startsWith(base))
  check('home renders hero', await visible(page.getByRole('heading', { name: /innovation rooted/i })))
  check('home renders FAQ', await visible(page.getByText("What is Teacher's PET?")))
  const jsonLd = await page.locator('script[type="application/ld+json"]').first().textContent().catch(() => null)
  let ldTypes = []
  try { ldTypes = JSON.parse(jsonLd)['@graph'].map((n) => n['@type']) } catch {}
  check('home has structured data (Organization, WebApplication, FAQPage)',
    ['Organization', 'WebApplication', 'FAQPage'].every((t) => ldTypes.includes(t)))

  // Auth pages render (no submission)
  const login = await page.goto(`${base}/login`, { waitUntil: 'networkidle', timeout: 30000 })
  check('login responds 200', login.status() === 200)
  check('login form renders', await visible(page.getByRole('button', { name: /sign in/i })))

  const register = await page.goto(`${base}/register`, { waitUntil: 'networkidle', timeout: 30000 })
  check('register responds 200', register.status() === 200)
  check('register form renders', await visible(page.getByRole('heading', { name: /create your account/i })))

  const privacy = await page.goto(`${base}/privacy`, { waitUntil: 'networkidle', timeout: 30000 })
  check('privacy responds 200', privacy.status() === 200)
  check('privacy policy renders', await visible(page.getByRole('heading', { name: /privacy policy/i })))

  // Auth guard: signed-out visitors are sent to /login
  await page.goto(`${base}/dashboard`, { waitUntil: 'networkidle', timeout: 30000 })
  check('dashboard redirects signed-out users to /login', new URL(page.url()).pathname === '/login')

  // Invite page handles a bogus token without crashing (hits the database)
  const invite = await page.goto(`${base}/set-password?token=smoke-test-invalid`, { waitUntil: 'networkidle', timeout: 30000 })
  check('set-password responds 200', invite.status() === 200)
  check('set-password rejects an invalid token', await visible(page.getByText('Link not valid')))

  // Crawler-facing files
  const robots = await page.request.get(`${base}/robots.txt`)
  const robotsTxt = await robots.text()
  check('robots.txt responds 200', robots.status() === 200)
  check(
    expectIndexable ? 'robots.txt allows crawling and lists the sitemap' : 'robots.txt blocks crawling (non-production)',
    expectIndexable
      ? /Allow: \/\n/.test(robotsTxt) && robotsTxt.includes('Sitemap:')
      : /Disallow: \/\s*$/m.test(robotsTxt) && !robotsTxt.includes('Allow:'),
  )
  for (const path of ['/sitemap.xml', '/llms.txt', '/opengraph-image', '/manifest.webmanifest']) {
    const res = await page.request.get(`${base}${path}`, { maxRedirects: 0 })
    check(`${path} responds 200`, res.status() === 200)
  }

  check('no browser console errors', consoleErrors.length === 0)
  if (consoleErrors.length) console.log('console errors:', consoleErrors)
} finally {
  await browser.close()
}

if (failures.length) {
  console.error(`\nSMOKE FAILED (${failures.length}): ${failures.join('; ')}`)
  process.exit(1)
}
console.log('\nSMOKE PASSED')
