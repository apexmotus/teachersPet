import type { Metadata } from 'next'
import Link from 'next/link'
import { Logo } from '@/components/brand/logo'

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description:
    "How Innobuntu Group collects, uses and protects personal information on Teacher's PET, in line with the Protection of Personal Information Act (POPIA).",
  alternates: { canonical: '/privacy' },
}

const EFFECTIVE_DATE = '29 November 2026'
const CONTACT_EMAIL = 'info@innobuntu.co.za'

const SECTIONS = [
  { id: 'who-we-are', title: 'Who we are' },
  { id: 'roles', title: 'Our role and your school’s role' },
  { id: 'information', title: 'Information we collect' },
  { id: 'children', title: 'Children’s personal information' },
  { id: 'purpose', title: 'Why we process it' },
  { id: 'sharing', title: 'Who we share it with' },
  { id: 'cross-border', title: 'Where it is stored' },
  { id: 'security', title: 'How we protect it' },
  { id: 'retention', title: 'How long we keep it' },
  { id: 'rights', title: 'Your rights' },
  { id: 'cookies', title: 'Cookies and analytics' },
  { id: 'complaints', title: 'Complaints' },
  { id: 'changes', title: 'Changes to this policy' },
]

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24">
      <h2 className="text-xl font-bold text-gray-900 mb-3">{title}</h2>
      <div className="space-y-3 text-sm leading-relaxed text-gray-600">{children}</div>
    </section>
  )
}

function List({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="list-disc pl-5 space-y-1.5">
      {items.map((item, i) => <li key={i}>{item}</li>)}
    </ul>
  )
}

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-white">
      <header className="bg-[oklch(0.18_0.04_250)]">
        <div className="max-w-3xl mx-auto px-6 py-6 flex items-center justify-between">
          <Link href="/" aria-label="Teacher's PET home">
            <Logo className="h-12" priority />
          </Link>
          <Link href="/" className="text-sm text-white/70 hover:text-white transition-colors">
            Back to home
          </Link>
        </div>
        <div className="max-w-3xl mx-auto px-6 pb-12 pt-4">
          <h1 className="text-3xl md:text-4xl font-extrabold text-white">Privacy Policy</h1>
          <p className="mt-2 text-sm text-white/50">Effective {EFFECTIVE_DATE}</p>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-12 space-y-10">
        <p className="text-sm leading-relaxed text-gray-600">
          Teacher&apos;s PET is a school administration platform built by Innobuntu Group. This policy explains
          what personal information we process, why, and the rights you have under the Protection of Personal
          Information Act 4 of 2013 (&ldquo;POPIA&rdquo;).
        </p>

        <nav aria-label="Contents" className="rounded-xl border border-gray-100 bg-gray-50 p-5">
          <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 mb-3">Contents</p>
          <ol className="grid sm:grid-cols-2 gap-x-6 gap-y-1.5 text-sm list-decimal pl-5">
            {SECTIONS.map(({ id, title }) => (
              <li key={id}>
                <a href={`#${id}`} className="text-gray-600 hover:text-primary transition-colors">{title}</a>
              </li>
            ))}
          </ol>
        </nav>

        <Section id="who-we-are" title="1. Who we are">
          <p>
            Innobuntu Group (&ldquo;Innobuntu&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;) operates Teacher&apos;s PET.
          </p>
          <List items={[
            <>Address: Rustenburg, South Africa</>,
            <>Telephone: 065 840 4432 | 069 219 9227</>,
            <>Email: <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary hover:underline">{CONTACT_EMAIL}</a></>,
            <>Website: <a href="https://www.innobuntu.co.za" className="text-primary hover:underline">www.innobuntu.co.za</a></>,
          ]} />
          {/* TODO: name the registered Information Officer once confirmed */}
          <p>
            Our Information Officer handles all privacy requests and can be reached at{' '}
            <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary hover:underline">{CONTACT_EMAIL}</a>.
          </p>
        </Section>

        <Section id="roles" title="2. Our role and your school's role">
          <p>
            <strong className="text-gray-900">For learner and parent information</strong>, the school is the
            responsible party. The school decides what is captured and why, and Innobuntu processes that
            information on the school&apos;s behalf as an <em>operator</em> under POPIA, only on the school&apos;s
            instructions.
          </p>
          <p>
            <strong className="text-gray-900">For staff account information</strong> (the details you give us
            when you register or are added by your school), Innobuntu is the responsible party.
          </p>
          <p>
            Questions about learner records should go to the school first. We will help the school respond.
          </p>
        </Section>

        <Section id="information" title="3. Information we collect">
          <p><strong className="text-gray-900">Staff (teachers, heads of department, deputy principals, principals)</strong></p>
          <List items={[
            'Name, surname, email address and phone number',
            'South African ID number (optional)',
            'Role, school membership and approval status',
            'Work you capture in the app: attendance registers, lesson plans, reflections, timetables, announcements and notes',
          ]} />
          <p><strong className="text-gray-900">Learners</strong> (captured by the school)</p>
          <List items={[
            'Name, surname, class, gender and home language',
            'South African ID number and date of birth',
            'Attendance records',
            'Behaviour and incident records (the “black book”), including notes made by school leadership',
          ]} />
          <p><strong className="text-gray-900">Parents and guardians</strong> (captured by the school)</p>
          <List items={['Name, phone number and email address']} />
          <p><strong className="text-gray-900">Schools</strong></p>
          <List items={['School name, address and EMIS number']} />
          <p><strong className="text-gray-900">Technical information</strong></p>
          <List items={[
            'Sign-in session data needed to keep you logged in',
            'Anonymous page-view statistics (see section 11)',
          ]} />
        </Section>

        <Section id="children" title="4. Children's personal information">
          <p>
            Most learners are children. POPIA allows children&apos;s personal information to be processed with the
            consent of a competent person (such as a parent or guardian) or where processing is needed to meet
            a legal obligation or for a legitimate educational purpose.
          </p>
          <p>
            Schools are responsible for having a lawful basis, and where required consent, before capturing
            learner information in Teacher&apos;s PET. We do not use learner information for marketing, we do not
            sell it, and we do not build profiles of learners for any purpose other than the school&apos;s own
            administration.
          </p>
        </Section>

        <Section id="purpose" title="5. Why we process it">
          <List items={[
            'To create and manage your account and link you to your school',
            'To let schools run administration: registers, learner records, lesson planning, timetables and communication',
            'To send service emails such as account invitations, approval updates and password links',
            'To keep the platform secure, prevent misuse and fix problems',
            'To meet our legal obligations',
          ]} />
          <p>
            We rely on the performance of our agreement with you or your school, our legitimate interest in
            running a secure service, and legal obligations. Where consent is required, we or the school will ask
            for it, and it can be withdrawn at any time.
          </p>
        </Section>

        <Section id="sharing" title="6. Who we share it with">
          <p>
            Within a school, information is visible only to staff of that school, and access depends on role.
            For example, only school leadership can see the black book.
          </p>
          <p>We use trusted service providers who process information for us under written agreements:</p>
          <List items={[
            'Supabase: database, authentication and file storage',
            'Vercel: application hosting and anonymous analytics',
            'Email delivery providers: sending service emails',
          ]} />
          <p>
            We never sell personal information. We will only disclose it to others if the law requires us to, or
            to protect the rights and safety of learners, staff or the public.
          </p>
        </Section>

        <Section id="cross-border" title="7. Where it is stored">
          <p>
            Teacher&apos;s PET data is stored in a data centre in the European Union (Frankfurt, Germany), and the
            application is served through a global hosting network. These transfers outside South Africa are
            permitted under section 72 of POPIA because the recipients are bound by data protection laws and
            agreements that give protection comparable to POPIA.
          </p>
        </Section>

        <Section id="security" title="8. How we protect it">
          <List items={[
            'All traffic is encrypted in transit (HTTPS)',
            'Database rules ensure each school can only reach its own data, and sensitive areas are limited to school leadership',
            'New members joining a school need approval from the principal or deputy principal before they can see school data',
            'Passwords are never stored in readable form',
          ]} />
          <p>
            If we become aware of a security compromise affecting your personal information, we will notify the
            Information Regulator and the people affected as required by section 22 of POPIA.
          </p>
        </Section>

        <Section id="retention" title="9. How long we keep it">
          <List items={[
            'Staff and learner records are kept while the school uses Teacher’s PET, or for as long as the school instructs us',
            'Requests to join a school that are declined are deleted, together with the account, 5 days after the decision',
            'When a school stops using the service, its data is deleted or returned at the school’s request, unless we must keep it by law',
          ]} />
        </Section>

        <Section id="rights" title="10. Your rights">
          <p>Under POPIA you may:</p>
          <List items={[
            'Ask whether we hold personal information about you, and request a copy',
            'Ask us to correct or update inaccurate information',
            'Ask us to delete information we no longer have a lawful reason to keep',
            'Object to processing on reasonable grounds',
            'Withdraw consent where processing is based on consent',
          ]} />
          <p>
            Email <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary hover:underline">{CONTACT_EMAIL}</a>{' '}
            with your request. We may need to confirm your identity first. For learner records, we will work with
            the learner&apos;s school to respond.
          </p>
        </Section>

        <Section id="cookies" title="11. Cookies and analytics">
          <p>
            We use essential cookies only to keep you signed in. We do not use advertising or tracking cookies.
            Page-view statistics are collected anonymously, without cookies, to help us improve the platform.
          </p>
        </Section>

        <Section id="complaints" title="12. Complaints">
          <p>
            Please contact us first at{' '}
            <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary hover:underline">{CONTACT_EMAIL}</a> so we
            can try to resolve your concern. You also have the right to complain to the Information Regulator
            (South Africa):
          </p>
          <List items={[
            <>Website: <a href="https://inforegulator.org.za" className="text-primary hover:underline">inforegulator.org.za</a></>,
            <>Complaints: <a href="mailto:POPIAComplaints@inforegulator.org.za" className="text-primary hover:underline">POPIAComplaints@inforegulator.org.za</a></>,
          ]} />
        </Section>

        <Section id="changes" title="13. Changes to this policy">
          <p>
            We may update this policy from time to time. The effective date at the top shows when it last
            changed. If changes are significant, we will let you know in the app or by email.
          </p>
        </Section>
      </main>

      <footer className="border-t border-gray-100">
        <div className="max-w-3xl mx-auto px-6 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-gray-400">
          <p>&copy; {new Date().getFullYear()} Innobuntu Group. All rights reserved.</p>
          <Link href="/" className="hover:text-gray-600 transition-colors">Teacher&apos;s PET</Link>
        </div>
      </footer>
    </div>
  )
}
