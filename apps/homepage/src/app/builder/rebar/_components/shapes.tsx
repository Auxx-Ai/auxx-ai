// apps/homepage/src/app/builder/rebar/_components/shapes.tsx

import { Section, SectionHead } from '../../_components/section'
import { REBAR_COLOR } from '../_data'
import { ShapeChart } from './shape-chart'

/** Nominal diameters in millimeters, from the app's bar catalogs. */
const CATALOGS: { name: string; standard: string; bars: [size: string, mm: number][] }[] = [
  {
    name: 'US',
    standard: 'ASTM A615 and A706, Grades 60 and 80',
    bars: [
      ['#3', 9.5],
      ['#4', 12.7],
      ['#5', 15.9],
      ['#6', 19.1],
      ['#7', 22.2],
      ['#8', 25.4],
      ['#9', 28.7],
      ['#10', 32.3],
      ['#11', 35.8],
      ['#14', 43],
      ['#18', 57.3],
    ],
  },
  {
    name: 'Canada',
    standard: 'CSA G30.18, 400W',
    bars: [
      ['10M', 11.3],
      ['15M', 16],
      ['20M', 19.5],
      ['25M', 25.2],
      ['30M', 29.9],
      ['35M', 35.7],
      ['45M', 43.7],
      ['55M', 56.4],
    ],
  },
  {
    name: 'Metric',
    standard: 'EN 10080, B500B',
    bars: [
      ['Ø6', 6],
      ['Ø8', 8],
      ['Ø10', 10],
      ['Ø12', 12],
      ['Ø14', 14],
      ['Ø16', 16],
      ['Ø20', 20],
      ['Ø25', 25],
      ['Ø28', 28],
      ['Ø32', 32],
      ['Ø40', 40],
    ],
  },
]

/** The shape chart and the bar sizes of the three catalogs, drawn at one scale. */
export default function Shapes() {
  return (
    <Section id='shapes' muted>
      <SectionHead
        title='The bend chart is built in.'
        lead='Pick a shape by its code and set its legs. Hooks and bend diameters follow the bar size.'
        className='mb-12'
      />
      <ShapeChart />
      <div className='mt-14 border-t'>
        {CATALOGS.map((catalog) => (
          <div
            key={catalog.name}
            className='grid items-end gap-x-8 gap-y-5 border-b py-6 lg:grid-cols-[14rem_1fr]'>
            <div>
              <h3 className='font-semibold'>{catalog.name}</h3>
              <p className='text-muted-foreground text-sm'>{catalog.standard}</p>
            </div>
            <ul className='flex flex-wrap items-end gap-x-4 gap-y-4'>
              {catalog.bars.map(([size, mm]) => (
                <li key={size} className='flex min-w-8 flex-col items-center gap-2'>
                  <span
                    className='rounded-full'
                    style={{ width: mm, height: mm, backgroundColor: REBAR_COLOR }}
                  />
                  <span className='text-muted-foreground text-xs tabular-nums'>{size}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <p className='text-muted-foreground mt-3 text-xs'>
          All three catalogs drawn at one scale. Check bend diameters against the edition your
          project uses.
        </p>
      </div>
    </Section>
  )
}
