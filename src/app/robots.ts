import type { MetadataRoute } from 'next'
import { getSiteUrl, isIndexable } from '@/lib/site-url'

const siteUrl = getSiteUrl()

const PUBLIC_PATHS = ['/', '/register', '/login', '/privacy', '/llms.txt']

// Signed-in app, auth plumbing and API routes have nothing worth indexing.
const PRIVATE_PATHS = [
  '/dashboard',
  '/attendance',
  '/learners',
  '/classes',
  '/lesson-plans',
  '/timetable',
  '/black-book',
  '/announcements',
  '/staff',
  '/profile',
  '/onboarding',
  '/pending',
  '/set-password',
  '/auth/',
  '/api/',
]

// AI search and training crawlers are welcome on the public pages. Listing
// them explicitly documents that intent; their rules mirror the default.
const AI_CRAWLERS = [
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'Claude-SearchBot',
  'Claude-User',
  'PerplexityBot',
  'Perplexity-User',
  'Google-Extended',
  'Applebot-Extended',
  'CCBot',
  'meta-externalagent',
]

export default function robots(): MetadataRoute.Robots {
  if (!isIndexable()) {
    return { rules: { userAgent: '*', disallow: '/' } }
  }

  return {
    rules: [
      { userAgent: '*', allow: PUBLIC_PATHS, disallow: PRIVATE_PATHS },
      { userAgent: AI_CRAWLERS, allow: PUBLIC_PATHS, disallow: PRIVATE_PATHS },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  }
}
