// apps/homepage/src/app/builder/estimator/_components/price-trace.tsx

import { TAPE_RAMPS } from '~/components/tape-mark'
import { Section, SectionHead } from '../../_components/section'

const RAMP = TAPE_RAMPS.estimator

/** The slab concrete line of the film's estimate, one row per step. */
const STEPS = [
  {
    name: 'Drawing',
    value: '2,400 sf',
    detail: 'The slab on sheet S1, 60 by 40 ft, drawn as the condition Floor slab.',
  },
  {
    name: 'Formula',
    value: '2,400 sf × 6.2 in',
    detail: 'Area times 5 in of slab plus 1.2 in of waste depth, from the assembly.',
  },
  {
    name: 'Quantity',
    value: '45.926 cy',
    detail: 'Cubic feet over 27, the unit the item is priced in.',
  },
  {
    name: 'Unit cost',
    value: '× $170.00',
    detail: 'Concrete, 4,000 psi, furnish and place. Material and labor from the cost book.',
  },
  {
    name: 'Line total',
    value: '$7,807.41',
    detail: 'On the sheet under 200 Concrete, and in the bid after overhead and fee.',
  },
]

const ROW = 96

/** The drawn slab at the head of the chain. */
function SlabSketch() {
  return (
    <svg viewBox='0 0 300 218' role='img' aria-label='A 60 by 40 foot slab' className='w-full'>
      <rect x='34' y='30' width='240' height='160' fill={RAMP[2]} fillOpacity='0.12' />
      <g className='stroke-foreground/25' strokeDasharray='6 4'>
        <path d='M114 30V190M194 30V190M34 110H274' />
      </g>
      <rect x='34' y='30' width='240' height='160' fill='none' stroke={RAMP[2]} strokeWidth='2.5' />
      {[
        [34, 30],
        [274, 30],
        [34, 190],
        [274, 190],
      ].map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x - 4} y={y - 4} width='8' height='8' fill={RAMP[2]} />
      ))}
      <g className='fill-foreground' textAnchor='middle' fontSize='13'>
        <text x='154' y='20'>
          60&apos;-0&quot;
        </text>
        <text transform='translate(20 110) rotate(-90)'>40&apos;-0&quot;</text>
        <text x='154' y='106' fontSize='20' fontWeight='600' paintOrder='stroke'>
          2,400 sf
        </text>
      </g>
    </svg>
  )
}

/** One line's price followed back to the drawing, on a rail in the Estimator's tape colors. */
export default function PriceTrace() {
  const height = ROW * STEPS.length
  return (
    <Section id='trace'>
      <div className='grid gap-12 lg:grid-cols-[1fr_1.35fr] lg:gap-20'>
        <div>
          <SectionHead
            title='Where did that number come from?'
            lead='Follow any line back. Every line keeps its drawing, its formula and its unit cost.'
          />
          <div className='mt-10 max-w-sm'>
            <SlabSketch />
          </div>
        </div>
        <div className='relative'>
          <svg
            aria-hidden
            viewBox={`0 0 40 ${height}`}
            className='absolute top-0 left-0 w-10'
            style={{ height }}>
            {STEPS.map((step, i) => (
              <g key={step.name}>
                {i < STEPS.length - 1 && (
                  <rect x='17' y={i * ROW + 24} width='6' height={ROW} fill={RAMP[i]} />
                )}
              </g>
            ))}
            {STEPS.map((step, i) => (
              <circle
                key={step.name}
                cx='20'
                cy={i * ROW + 24}
                r='11'
                fill={RAMP[i]}
                className='stroke-background'
                strokeWidth='4'
              />
            ))}
          </svg>
          <ol>
            {STEPS.map((step) => (
              <li key={step.name} className='pl-14' style={{ minHeight: ROW }}>
                <div className='flex flex-wrap items-baseline justify-between gap-x-4 pt-2'>
                  <span className='text-lg font-semibold'>{step.name}</span>
                  <span className='font-mono text-base tabular-nums'>{step.value}</span>
                </div>
                <p className='text-muted-foreground mt-1 max-w-md text-sm'>{step.detail}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </Section>
  )
}
