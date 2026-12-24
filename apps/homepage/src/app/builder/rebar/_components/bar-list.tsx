// apps/homepage/src/app/builder/rebar/_components/bar-list.tsx

import { TapeBand } from '~/components/tape-mark'
import { ClipRow } from '../../_components/clip-card'
import { Section, SectionHead } from '../../_components/section'
import { BAR_LIST, BAR_TOTAL, COPY_CLIP, COPY_OPTIONS, MAT_ROW, REBAR_COLOR } from '../_data'

const count = (value: number) => value.toLocaleString('en-US')

const HEAD = 'px-3 py-3 font-medium first:pl-6 last:pr-6'
const CELL = 'px-3 py-2.5 first:pl-6 last:pr-6'
const NUMBER = `${CELL} text-right tabular-nums whitespace-nowrap`

/** The copy up the building, then the film's real bar list. */
export default function BarList() {
  return (
    <Section id='bar-list'>
      <SectionHead
        title='Detail one level. Copy it up.'
        lead='The film’s core has the same steel on four levels. It was drawn once.'
        className='mb-12'
      />
      <ClipRow clip={COPY_CLIP} flip>
        <ul className='mt-6 border-t text-sm'>
          {COPY_OPTIONS.map((line) => (
            <li key={line} className='border-b py-3'>
              {line}
            </li>
          ))}
        </ul>
      </ClipRow>

      <div className='mt-16 md:mt-20'>
        <h3 className='text-2xl font-semibold'>
          {count(BAR_TOTAL.quantity)} bars, 14 marks, one list
        </h3>
        <p className='text-muted-foreground mt-2 max-w-2xl'>
          The bar list of that core, read from the model. A Structural Rebar schedule can show these
          columns and dozens more, put a bending diagram in every row and go on a sheet.
        </p>
        <div className='bg-background ring-foreground/10 mt-8 overflow-hidden rounded-2xl ring-1'>
          <TapeBand className='h-1.5' />
          <div className='overflow-x-auto'>
            <table className='w-full min-w-[52rem] text-sm'>
              <caption className='sr-only'>Bar list of the four-level core wall by mark</caption>
              <thead className='bg-muted/60 border-b text-left'>
                <tr>
                  <th scope='col' className={HEAD}>
                    Mark
                  </th>
                  <th scope='col' className={HEAD}>
                    Shape
                  </th>
                  <th scope='col' className={HEAD}>
                    Bar size
                  </th>
                  {['Quantity', 'A', 'B', 'Bar length', 'Total length', 'Weight'].map((name) => (
                    <th key={name} scope='col' className={`${HEAD} text-right`}>
                      {name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className='divide-y'>
                {BAR_LIST.map((row) => (
                  <tr key={row.mark}>
                    <th scope='row' className={`${CELL} text-left font-mono font-medium`}>
                      {row.mark}
                    </th>
                    <td className={CELL}>
                      <span className='flex items-center gap-3'>
                        <svg viewBox='4 4 56 34' aria-hidden className='h-7 w-12'>
                          <path
                            d={row.d}
                            fill='none'
                            stroke={REBAR_COLOR}
                            strokeWidth={2.6}
                            strokeLinecap='round'
                            strokeLinejoin='round'
                          />
                        </svg>
                        <span className='text-muted-foreground font-mono text-xs'>{row.shape}</span>
                      </span>
                    </td>
                    <td className={CELL}>{row.size}</td>
                    <td className={NUMBER}>{count(row.quantity)}</td>
                    <td className={NUMBER}>{row.a}</td>
                    <td className={NUMBER}>{row.b}</td>
                    <td className={NUMBER}>{row.length}</td>
                    <td className={NUMBER}>{count(row.feet)} ft</td>
                    <td className={NUMBER}>{count(row.pounds)} lb</td>
                  </tr>
                ))}
                <tr>
                  <th scope='row' className={`${CELL} text-left font-mono font-medium`}>
                    {MAT_ROW.marks}
                  </th>
                  <td className={`${CELL} text-muted-foreground`}>Wall mats</td>
                  <td className={CELL}>#4</td>
                  <td className={NUMBER}>{count(MAT_ROW.quantity)}</td>
                  <td colSpan={3} className={`${NUMBER} text-muted-foreground`}>
                    7′-10 1/2″ to 28′-10 1/2″
                  </td>
                  <td className={NUMBER}>{count(MAT_ROW.feet)} ft</td>
                  <td className={NUMBER}>{count(MAT_ROW.pounds)} lb</td>
                </tr>
              </tbody>
              <tfoot className='border-t font-semibold'>
                <tr>
                  <th scope='row' colSpan={3} className={`${CELL} py-3 text-left font-semibold`}>
                    All bars
                  </th>
                  <td className={NUMBER}>{count(BAR_TOTAL.quantity)}</td>
                  <td colSpan={3} />
                  <td className={NUMBER}>{count(BAR_TOTAL.feet)} ft</td>
                  <td className={NUMBER}>{count(BAR_TOTAL.pounds)} lb</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>
    </Section>
  )
}
