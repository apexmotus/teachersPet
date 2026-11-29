import { ImageResponse } from 'next/og'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

export const alt = "Teacher's PET — the digital companion for educators, by Innobuntu Group"
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

const NAVY = '#111b2b'
const ORANGE = '#FF914D'

export default async function OpenGraphImage() {
  const logo = await readFile(join(process.cwd(), 'public/logo.png'))
  const logoSrc = `data:image/png;base64,${logo.toString('base64')}`

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: NAVY,
          padding: '64px 80px',
          color: 'white',
        }}
      >
        <img src={logoSrc} width={296} height={160} alt="" />
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 60, lineHeight: 1.1, maxWidth: 1040 }}>
            The digital companion for educators
          </div>
          <div style={{ fontSize: 28, marginTop: 20, color: 'rgba(255,255,255,0.7)', maxWidth: 950 }}>
            Attendance, lesson plans, learner records and staff — school admin in one platform.
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', fontSize: 26, color: 'rgba(255,255,255,0.55)' }}>
          <div style={{ width: 14, height: 14, borderRadius: 7, background: ORANGE, marginRight: 14 }} />
          www.innobuntu.co.za · by Innobuntu Group
        </div>
      </div>
    ),
    size,
  )
}
