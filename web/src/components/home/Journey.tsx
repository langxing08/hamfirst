import { COMING_SOON } from '../../data/pricing'

const STEPS: { n: string; title: string; body: string; entry?: { label: string; href: string } }[] = [
  {
    n: 'Step 1 · Curious',
    title: 'Hear it',
    body: 'Morse code by ear from minute one.',
  },
  {
    n: 'Step 2 · Licensed',
    title: 'Pass the exam',
    body: 'Exam-style runs, 10 free to start.',
  },
  {
    n: 'Step 3 · First contact',
    title: 'Key up',
    body: 'First repeater, first QSO.',
  },
  {
    n: 'Step 4 · Logging',
    title: 'Log it once',
    body: `One logbook — LoTW and QRZ sync ${COMING_SOON}.`,
  },
  {
    n: 'Step 5 · DX',
    title: 'Chase the rare ones',
    body: `DXCC and WAS progress — ${COMING_SOON}.`,
  },
]

/** 五步旅程（v8 终稿：Step 3 高亮=当前转化焦点） */
export function Journey() {
  return (
    <section className="journey" aria-label="Five steps, one journey">
      <h2>Five steps, one journey. Find yours.</h2>
      <div className="journey-grid">
        {STEPS.map((s, i) => (
          <div className={`jnode ${i === 2 ? 'jn-hot' : ''}`.trim()} key={s.n}>
            <span className="jn-n">{s.n}</span>
            <h3>{s.title}</h3>
            <p>{s.body}</p>
          </div>
        ))}
      </div>
    </section>
  )
}
