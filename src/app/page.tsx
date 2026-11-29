import type { Metadata } from 'next'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faBullseye, faEarthAfrica } from '@fortawesome/free-solid-svg-icons'
import { Logo } from '@/components/brand/logo'
import { getSiteUrl } from '@/lib/site-url'
import {
  Clock,
  ShieldCheck,
  MessageSquare,
  BarChart2,
  Database,
  TrendingUp,
  CheckCircle,
  Phone,
  Mail,
  Globe,
  MapPin,
} from 'lucide-react'

export const metadata: Metadata = {
  title: "Teacher's PET — The Digital Companion for Educators | Innobuntu Group",
  description:
    "Innobuntu Group's Teacher's PET is an EdTech platform that eliminates manual school administration. Digitise attendance, lesson plans, learner records, and communication — built for Africa's classrooms.",
  openGraph: {
    title: "Teacher's PET — The Digital Companion for Educators",
    description:
      "Eliminate manual administration. Teacher's PET by Innobuntu Group helps educators across Africa manage attendance, lesson plans, and learner records — all in one place.",
    url: '/',
  },
  alternates: { canonical: '/' },
}

const FAQS = [
  {
    q: "What is Teacher's PET?",
    a: "Teacher's PET is a web-based school administration platform by Innobuntu Group. It replaces paper registers and spreadsheets with one place for attendance, learner records, lesson plans, timetables, learner conduct and staff management.",
  },
  {
    q: 'Who is it for?',
    a: 'Schools in South Africa and across Africa. Teachers, heads of department, deputy principals and principals each get access suited to their role.',
  },
  {
    q: 'What can teachers and school leaders do with it?',
    a: 'Take daily class attendance, keep learner and parent contact records, import class lists from a CSV file, plan and submit lesson plans, manage the timetable, record learner incidents in the black book, share announcements, and add or approve staff.',
  },
  {
    q: 'How much does it cost?',
    a: "Creating a Teacher's PET account is free.",
  },
  {
    q: 'How do teachers join their school?',
    a: 'A teacher registers and finds their school by name, EMIS number, town or school code, and the principal or deputy principal approves the request. School leaders can also add staff directly, who then receive an email to set their password.',
  },
  {
    q: 'How is learner information protected?',
    a: "Each school can only see its own data, and access depends on each staff member's role. Personal information is handled in line with the Protection of Personal Information Act (POPIA), as set out in our Privacy Policy.",
  },
  {
    q: 'Do I need to install anything?',
    a: "No. Teacher's PET runs in the web browser on a phone, tablet or computer.",
  },
]

function buildJsonLd(siteUrl: string) {
  const orgId = `${siteUrl}/#organization`
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': orgId,
        name: 'Innobuntu Group',
        url: siteUrl,
        logo: `${siteUrl}/logo.png`,
        email: 'info@innobuntu.co.za',
        contactPoint: [
          { '@type': 'ContactPoint', telephone: '+27-65-840-4432', contactType: 'customer service', areaServed: 'ZA', availableLanguage: 'en' },
          { '@type': 'ContactPoint', telephone: '+27-69-219-9227', contactType: 'customer service', areaServed: 'ZA', availableLanguage: 'en' },
        ],
        address: { '@type': 'PostalAddress', addressLocality: 'Rustenburg', addressRegion: 'North West', addressCountry: 'ZA' },
        description:
          "Innobuntu Group is a forward-thinking African technology company driven by innovation and the Ubuntu philosophy — 'I am because we are.'",
      },
      {
        '@type': 'WebApplication',
        '@id': `${siteUrl}/#app`,
        name: "Teacher's PET",
        url: siteUrl,
        image: `${siteUrl}/opengraph-image`,
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'Web browser',
        browserRequirements: 'Requires a modern web browser',
        inLanguage: 'en-ZA',
        areaServed: { '@type': 'Country', name: 'South Africa' },
        audience: { '@type': 'EducationalAudience', educationalRole: 'teacher' },
        description:
          "Teacher's PET is an EdTech platform by Innobuntu Group that digitises school administration — attendance, learner records, lesson plans, timetables, announcements and staff management — in one place.",
        featureList: [
          'Daily class attendance registers',
          'Learner records with parent contacts and CSV import',
          'Lesson plan submission and tracking',
          'School timetable',
          'Black book for learner incidents',
          'School announcements',
          'Staff onboarding and join-request approval',
        ],
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'ZAR', availability: 'https://schema.org/InStock' },
        publisher: { '@id': orgId },
      },
      {
        '@type': 'WebSite',
        '@id': `${siteUrl}/#website`,
        url: siteUrl,
        name: "Teacher's PET",
        inLanguage: 'en-ZA',
        publisher: { '@id': orgId },
      },
      {
        '@type': 'FAQPage',
        mainEntity: FAQS.map(({ q, a }) => ({
          '@type': 'Question',
          name: q,
          acceptedAnswer: { '@type': 'Answer', text: a },
        })),
      },
    ],
  }
}

const FEATURES = [
  {
    icon: Clock,
    title: 'Time-saving automation',
    body: 'Attendance registers, marks recording, and parent communication — automated so teachers can focus on teaching.',
  },
  {
    icon: ShieldCheck,
    title: 'Accuracy & record keeping',
    body: 'Digital records are structured, backed up, and instantly retrievable. No more lost registers or spreadsheet errors.',
  },
  {
    icon: MessageSquare,
    title: 'Instant communication',
    body: 'Share academic progress, announcements, and updates with learners and parents in real time.',
  },
  {
    icon: BarChart2,
    title: 'Data-driven decisions',
    body: 'Spot struggling learners early through performance tracking — intervene before results suffer.',
  },
  {
    icon: Database,
    title: 'Centralised access',
    body: 'Lesson plans, learner records, and assessments in one place, accessible from any device.',
  },
  {
    icon: TrendingUp,
    title: 'Built to scale',
    body: 'Grows with your school — from a single classroom to multiple schools and districts without switching systems.',
  },
]

const IMPACT = [
  'Eliminates manual administration',
  'Improves accountability and transparency',
  'Enhances data-driven decision making',
  'Reduces teacher workload',
  'Creates a more efficient and productive education environment',
]

export default async function LandingPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const isLoggedIn = !!user
  const jsonLd = buildJsonLd(getSiteUrl())

  return (
    <div className="min-h-screen bg-white text-gray-900 font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />

      {/* ── NAV ─────────────────────────────────────────────────────── */}
      <header className="fixed inset-x-0 top-0 z-50 bg-[oklch(0.18_0.04_250)]/95 backdrop-blur border-b border-white/10">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          {/* Logo */}
          <div className="flex items-center gap-2.5">
            <Logo priority className="h-12" />
            <p className="text-[10px] text-white/50 self-end mb-0.5">by Innobuntu Group</p>
          </div>

          {/* Nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm text-white/70">
            <a href="#about" className="hover:text-white transition-colors">About</a>
            <a href="#products" className="hover:text-white transition-colors">Products</a>
            <a href="#faq" className="hover:text-white transition-colors">FAQ</a>
            <a href="#contact" className="hover:text-white transition-colors">Contact</a>
          </nav>

          {/* Auth CTAs */}
          <div className="flex items-center gap-3">
            {isLoggedIn ? (
              <Link
                href="/dashboard"
                className="bg-primary text-white text-sm font-medium px-4 py-2 rounded-lg hover:bg-primary/80 transition-colors"
              >
                Go to dashboard
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="text-white/70 text-sm font-medium hover:text-white transition-colors px-2"
                >
                  Log in
                </Link>
                <Link
                  href="/register"
                  className="bg-primary text-white text-sm font-medium px-4 py-2 rounded-lg hover:bg-primary/80 transition-colors"
                >
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ── HERO ────────────────────────────────────────────────────── */}
      <section className="relative bg-[oklch(0.18_0.04_250)] text-white overflow-hidden pt-16">
        {/* Decorative glow */}
        <div className="absolute -top-32 -right-32 w-[600px] h-[600px] rounded-full bg-primary/10 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/4 w-[400px] h-[400px] rounded-full bg-primary/5 blur-3xl pointer-events-none" />

        <div className="relative max-w-6xl mx-auto px-6 py-28 md:py-40">
          <p className="text-primary text-sm font-semibold uppercase tracking-widest mb-5">
            Innobuntu Group
          </p>
          <h1 className="text-4xl md:text-6xl font-extrabold leading-tight max-w-3xl">
            Innovation Rooted<br />in{' '}
            <span className="text-primary">Ubuntu</span>
          </h1>
          <p className="mt-6 text-white/60 text-lg md:text-xl max-w-2xl leading-relaxed">
            We build technology that empowers communities and transforms industries — guided by the African philosophy that{' '}
            <em className="text-white/80 not-italic">&ldquo;I am because we are.&rdquo;</em>
          </p>
          <p className="mt-3 text-white/50 text-base max-w-xl leading-relaxed">
            Our flagship product, <strong className="text-white font-semibold">Teacher&apos;s PET</strong>, is digitising school administration across Africa — one classroom at a time.
          </p>
          <div className="mt-10 flex flex-wrap gap-4">
            <a
              href="#products"
              className="bg-primary text-white font-semibold px-6 py-3 rounded-xl hover:bg-primary/80 transition-colors text-sm"
            >
              Explore Teacher&apos;s PET
            </a>
            {isLoggedIn ? (
              <Link
                href="/dashboard"
                className="border border-white/20 text-white font-medium px-6 py-3 rounded-xl hover:bg-white/10 transition-colors text-sm"
              >
                Open dashboard →
              </Link>
            ) : (
              <Link
                href="/register"
                className="border border-white/20 text-white font-medium px-6 py-3 rounded-xl hover:bg-white/10 transition-colors text-sm"
              >
                Create free account →
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* ── ABOUT INNOBUNTU ─────────────────────────────────────────── */}
      <section id="about" className="py-24 bg-white">
        <div className="max-w-6xl mx-auto px-6">
          <p className="text-primary text-sm font-semibold uppercase tracking-widest mb-3">Who we are</p>
          <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900 max-w-2xl leading-tight">
            We Are Innobuntu
          </h2>
          <p className="mt-5 text-gray-500 text-lg max-w-3xl leading-relaxed">
            Innobuntu Group is a forward-thinking technology company driven by the powerful combination of innovation and the African philosophy of Ubuntu — <em>&ldquo;I am because we are.&rdquo;</em> We exist to create meaningful, impactful, and scalable tech solutions that improve lives, empower communities, and transform industries.
          </p>
          <p className="mt-3 text-gray-500 text-base max-w-3xl leading-relaxed">
            At Innobuntu, we believe technology should not only advance systems but also uplift people. Our solutions are designed with purpose — to simplify processes, increase efficiency, and unlock human potential.
          </p>

          <div className="mt-12 grid md:grid-cols-2 gap-6">
            {/* Mission */}
            <div className="rounded-2xl border border-gray-100 bg-gray-50 p-8">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center mb-5">
                <FontAwesomeIcon icon={faBullseye} className="text-primary text-xl" />
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-3">Our Mission</h3>
              <p className="text-gray-500 leading-relaxed text-sm">
                To design and develop smart, user-friendly technology solutions that eliminate inefficiencies, empower users, and contribute to social and economic development through innovation guided by Ubuntu.
              </p>
            </div>
            {/* Vision */}
            <div className="rounded-2xl border border-gray-100 bg-gray-50 p-8">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center mb-5">
                <FontAwesomeIcon icon={faEarthAfrica} className="text-primary text-xl" />
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-3">Our Vision</h3>
              <p className="text-gray-500 leading-relaxed text-sm">
                To become a leading African technology company that pioneers innovative digital solutions rooted in human-centered values and community impact.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── PRODUCTS ─────────────────────────────────────────────────── */}
      <section id="products" className="py-24 bg-[oklch(0.18_0.04_250)]">
        <div className="max-w-6xl mx-auto px-6">
          <p className="text-primary text-sm font-semibold uppercase tracking-widest mb-3">Our solutions</p>
          <h2 className="text-3xl md:text-4xl font-extrabold text-white mb-12">Products</h2>

          <div className="grid md:grid-cols-2 gap-6">
            {/* Teacher's PET — flagship */}
            <div className="relative rounded-2xl bg-white/5 border border-white/10 p-8 md:col-span-2 md:grid md:grid-cols-2 md:gap-8 overflow-hidden">
              <div className="absolute top-0 right-0 w-72 h-72 bg-primary/10 rounded-full blur-3xl pointer-events-none" />

              <div className="relative">
                <div className="flex items-center gap-3 mb-5">
                  <Logo className="h-16" />
                  <p className="text-white/40 text-xs self-end mb-1">Flagship product</p>
                </div>
                <h3 className="text-2xl font-extrabold text-white leading-tight mb-4">
                  The digital companion<br />for educators
                </h3>
                <p className="text-white/60 text-sm leading-relaxed mb-6">
                  Teacher&apos;s PET is an innovative EdTech solution that transforms and modernises administrative processes within the education sector. Built with educators in mind, it addresses one of the biggest challenges in schools — the burden of manual administration.
                </p>
                <p className="text-white/60 text-sm leading-relaxed mb-8">
                  From record-keeping and reporting to communication and data management, Teacher&apos;s PET streamlines these processes into a single, user-friendly platform — enabling educators and institutions to operate more efficiently and effectively.
                </p>
                {isLoggedIn ? (
                  <Link
                    href="/dashboard"
                    className="inline-flex items-center gap-2 bg-primary text-white font-semibold px-6 py-3 rounded-xl hover:bg-primary/80 transition-colors text-sm"
                  >
                    Open dashboard →
                  </Link>
                ) : (
                  <div className="flex flex-wrap gap-3">
                    <Link
                      href="/register"
                      className="inline-flex items-center gap-2 bg-primary text-white font-semibold px-6 py-3 rounded-xl hover:bg-primary/80 transition-colors text-sm"
                    >
                      Get started free
                    </Link>
                    <Link
                      href="/login"
                      className="inline-flex items-center gap-2 border border-white/20 text-white font-medium px-6 py-3 rounded-xl hover:bg-white/10 transition-colors text-sm"
                    >
                      Log in
                    </Link>
                  </div>
                )}
              </div>

              {/* Impact list */}
              <div className="relative mt-8 md:mt-0 flex flex-col justify-center">
                <p className="text-white/40 text-xs uppercase tracking-widest mb-5 font-semibold">What it delivers</p>
                <ul className="space-y-3">
                  {IMPACT.map((item) => (
                    <li key={item} className="flex items-start gap-3">
                      <CheckCircle className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                      <span className="text-white/70 text-sm">{item}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-8 rounded-xl bg-white/5 border border-white/10 p-5">
                  <p className="text-white/40 text-xs mb-1">Vision</p>
                  <p className="text-white/80 text-sm leading-relaxed italic">
                    &ldquo;To become a leading digital companion for educators across Africa and beyond, revolutionising school administration and enabling education systems to thrive in the digital age.&rdquo;
                  </p>
                </div>
              </div>
            </div>

            {/* More coming soon */}
            <div className="rounded-2xl border border-white/10 border-dashed p-8 flex flex-col items-start justify-between min-h-[180px]">
              <p className="text-white/30 text-sm font-medium">More solutions</p>
              <div>
                <p className="text-white/50 text-lg font-semibold">Coming soon</p>
                <p className="text-white/30 text-sm mt-1">Innobuntu is building more tools rooted in Ubuntu.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── FEATURES ────────────────────────────────────────────────── */}
      <section className="py-24 bg-white">
        <div className="max-w-6xl mx-auto px-6">
          <p className="text-primary text-sm font-semibold uppercase tracking-widest mb-3">Why Teacher&apos;s PET</p>
          <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-4 max-w-2xl leading-tight">
            Everything your school needs — in one platform
          </h2>
          <p className="text-gray-500 mb-12 max-w-xl text-base">
            One of the biggest advantages is time-saving automation. Teachers often spend hours on repetitive admin work. Teacher&apos;s PET reduces this burden — allowing educators to focus more on actual teaching.
          </p>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map(({ icon: Icon, title, body }) => (
              <div key={title} className="rounded-2xl border border-gray-100 p-7 hover:border-primary/30 hover:shadow-sm transition-all">
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center mb-5">
                  <Icon className="w-5 h-5 text-primary" />
                </div>
                <h3 className="font-bold text-gray-900 mb-2">{title}</h3>
                <p className="text-gray-500 text-sm leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FAQ ─────────────────────────────────────────────────────── */}
      <section id="faq" className="py-24 bg-gray-50">
        <div className="max-w-3xl mx-auto px-6">
          <p className="text-primary text-sm font-semibold uppercase tracking-widest mb-3">FAQ</p>
          <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-10 leading-tight">
            Questions about Teacher&apos;s PET
          </h2>
          <div className="divide-y divide-gray-200 border-y border-gray-200">
            {FAQS.map(({ q, a }) => (
              <details key={q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-gray-900">
                  <h3>{q}</h3>
                  <span aria-hidden className="text-primary text-xl leading-none transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-gray-500 text-sm leading-relaxed">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA BAND ────────────────────────────────────────────────── */}
      <section className="py-20 bg-primary">
        <div className="max-w-6xl mx-auto px-6 text-center">
          <h2 className="text-3xl md:text-4xl font-extrabold text-white mb-4">
            Ready to transform your school?
          </h2>
          <p className="text-white/70 text-lg mb-8 max-w-xl mx-auto">
            Join educators already using Teacher&apos;s PET to reclaim their time and focus on what matters — teaching.
          </p>
          {isLoggedIn ? (
            <Link
              href="/dashboard"
              className="inline-flex items-center bg-white text-primary font-bold px-8 py-4 rounded-xl hover:bg-white/90 transition-colors text-sm"
            >
              Open your dashboard →
            </Link>
          ) : (
            <Link
              href="/register"
              className="inline-flex items-center bg-white text-primary font-bold px-8 py-4 rounded-xl hover:bg-white/90 transition-colors text-sm"
            >
              Get started free →
            </Link>
          )}
        </div>
      </section>

      {/* ── FOOTER / CONTACT ────────────────────────────────────────── */}
      <footer id="contact" className="bg-[oklch(0.18_0.04_250)] text-white">
        <div className="max-w-6xl mx-auto px-6 py-16 grid md:grid-cols-3 gap-12">
          {/* Brand */}
          <div>
            <div className="flex items-center gap-2.5 mb-4">
              <Logo className="h-12" />
              <p className="text-[10px] text-white/50 self-end mb-0.5">by Innobuntu Group</p>
            </div>
            <p className="text-white/40 text-sm leading-relaxed max-w-xs">
              Teacher&apos;s PET is more than a system — it is a complete ecosystem designed to empower educators, strengthen school management, and unlock the full potential of teaching and learning.
            </p>
          </div>

          {/* Quick links */}
          <div>
            <p className="text-white/40 text-xs uppercase tracking-widest font-semibold mb-4">Navigation</p>
            <ul className="space-y-2.5 text-sm">
              {[
                { label: 'About Innobuntu', href: '#about' },
                { label: 'Products', href: '#products' },
                { label: 'FAQ', href: '#faq' },
                { label: 'Log in', href: '/login' },
                { label: 'Create account', href: '/register' },
              ].map(({ label, href }) => (
                <li key={label}>
                  <a href={href} className="text-white/50 hover:text-white transition-colors">{label}</a>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <p className="text-white/40 text-xs uppercase tracking-widest font-semibold mb-4">Contact us</p>
            <ul className="space-y-3 text-sm">
              <li className="flex items-center gap-3 text-white/50">
                <Phone className="w-4 h-4 shrink-0 text-primary" />
                <span>
                  <a href="tel:+27658404432" className="hover:text-white transition-colors">065 840 4432</a>
                  {' | '}
                  <a href="tel:+27692199227" className="hover:text-white transition-colors">069 219 9227</a>
                </span>
              </li>
              <li className="flex items-center gap-3 text-white/50">
                <Mail className="w-4 h-4 shrink-0 text-primary" />
                <a href="mailto:info@innobuntu.co.za" className="hover:text-white transition-colors">info@innobuntu.co.za</a>
              </li>
              <li className="flex items-center gap-3 text-white/50">
                <Globe className="w-4 h-4 shrink-0 text-primary" />
                <a href="https://www.innobuntu.co.za" className="hover:text-white transition-colors">www.innobuntu.co.za</a>
              </li>
              <li className="flex items-center gap-3 text-white/50">
                <MapPin className="w-4 h-4 shrink-0 text-primary" />
                <span>Rustenburg, South Africa</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-white/10 max-w-6xl mx-auto px-6 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-white/30">
          <p>&copy; {new Date().getFullYear()} Innobuntu Group. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <Link href="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link>
            <p>Built with purpose. Guided by Ubuntu.</p>
          </div>
        </div>
      </footer>

    </div>
  )
}
