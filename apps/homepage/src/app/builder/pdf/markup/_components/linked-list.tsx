// apps/homepage/src/app/builder/pdf/markup/_components/linked-list.tsx
'use client'

import { useState } from 'react'
import { TapeBand } from '~/components/tape-mark'
import { cn } from '~/lib/utils'
import { SAMPLE_MARKUPS, type SampleMarkup, STATUSES, type Status } from '../_data'
import { cloudPath, PlanLines, px, py } from './plan'
import { StatusDot } from './status-dot'

const GROUPINGS = [
  { id: 'trade', label: 'Trade' },
  { id: 'status', label: 'Status' },
  { id: 'author', label: 'Author' },
] as const
type Grouping = (typeof GROUPINGS)[number]['id']

/** One markup as it is drawn on the sheet. */
function Mark({ markup }: { markup: SampleMarkup }) {
  const { shape, color } = markup
  if (shape.kind === 'cloud') {
    return <path d={cloudPath(...shape.box)} fill={color} fillOpacity={0.05} />
  }
  if (shape.kind === 'tag') {
    const width = shape.text.length > 2 ? 27 : 19
    return (
      <>
        <rect
          x={px(shape.x) - width / 2}
          y={py(shape.y) - 6.5}
          width={width}
          height={13}
          rx={1}
          fill={color}
        />
        <text
          x={px(shape.x)}
          y={py(shape.y) + 3.2}
          fontSize={9}
          fontWeight={700}
          textAnchor='middle'
          stroke='none'
          fill='#fff'>
          {shape.text}
        </text>
      </>
    )
  }
  const [x, y, w, h] = shape.box
  return (
    <>
      {shape.tips.map(([tx, ty]) => (
        <path
          key={`${tx}-${ty}`}
          d={`M ${px(shape.from[0])} ${py(shape.from[1])} L ${px(tx)} ${py(ty)}`}
          markerEnd={`url(#markup-tip-${color.slice(1)})`}
        />
      ))}
      <rect x={px(x)} y={py(y)} width={px(w)} height={px(h)} className='fill-background' />
      {shape.lines.map((line, i) => (
        <text
          key={line}
          x={px(x) + 5}
          y={py(y) + 11 + i * 10}
          fontSize={7.6}
          fontWeight={i === shape.lines.length - 1 ? 700 : 500}
          stroke='none'
          fill={color}>
          {line}
        </text>
      ))}
    </>
  )
}

/**
 * A marked-up plan over its Markups List. Pointing at a mark or a row lights the other; a click on
 * a status sets the next one; the list groups by three of its columns.
 */
export default function LinkedList() {
  const [active, setActive] = useState<string | null>(null)
  const [grouping, setGrouping] = useState<Grouping>('trade')
  const [statuses, setStatuses] = useState<Record<string, Status>>(() =>
    Object.fromEntries(SAMPLE_MARKUPS.map((markup) => [markup.id, markup.status]))
  )

  const statusOf = (markup: SampleMarkup) => statuses[markup.id] ?? markup.status
  const groupOf = (markup: SampleMarkup) =>
    grouping === 'status' ? statusOf(markup) : markup[grouping]
  const order =
    grouping === 'status'
      ? STATUSES.map((status) => status.name)
      : [...new Set(SAMPLE_MARKUPS.map(groupOf))]
  const groups = order
    .map((name) => ({ name, rows: SAMPLE_MARKUPS.filter((markup) => groupOf(markup) === name) }))
    .filter((group) => group.rows.length > 0)

  const cycle = (markup: SampleMarkup) => {
    const index = STATUSES.findIndex((status) => status.name === statusOf(markup))
    const next = STATUSES[(index + 1) % STATUSES.length]
    if (next) setStatuses((current) => ({ ...current, [markup.id]: next.name }))
  }

  return (
    <div className='bg-background ring-foreground/10 overflow-hidden rounded-2xl shadow-lg shadow-black/5 ring-1'>
      <div className='grid lg:grid-cols-[1.12fr_1fr]'>
        <div className='flex items-center border-b p-4 sm:p-6 lg:border-r lg:border-b-0'>
          <svg
            viewBox='-8 -8 416 330'
            role='img'
            aria-label='A workshop floor plan with clouds, callouts and safety tags'
            className='w-full'>
            <defs>
              {['#dc2626', '#2563eb'].map((color) => (
                <marker
                  key={color}
                  id={`markup-tip-${color.slice(1)}`}
                  viewBox='0 0 10 10'
                  refX={9}
                  refY={5}
                  markerWidth={7}
                  markerHeight={7}
                  orient='auto-start-reverse'>
                  <path d='M 1 1 L 9 5 L 1 9' fill='none' stroke={color} strokeWidth={1.6} />
                </marker>
              ))}
            </defs>
            <PlanLines />
            {SAMPLE_MARKUPS.map((markup) => (
              <g
                key={markup.id}
                fill='none'
                stroke={markup.color}
                strokeWidth={active === markup.id ? 2.6 : 1.5}
                opacity={active && active !== markup.id ? 0.25 : 1}
                onPointerEnter={() => setActive(markup.id)}
                onPointerLeave={() => setActive(null)}
                className='cursor-pointer transition-opacity duration-150 motion-reduce:transition-none'>
                <Mark markup={markup} />
              </g>
            ))}
          </svg>
        </div>
        <div>
          <div className='flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-3 text-sm'>
            <span className='font-semibold'>Markups List</span>
            <div className='ml-auto flex items-center gap-1'>
              <span className='text-muted-foreground mr-1 text-xs'>Group by</span>
              {GROUPINGS.map((option) => (
                <button
                  key={option.id}
                  type='button'
                  aria-pressed={grouping === option.id}
                  onClick={() => setGrouping(option.id)}
                  className='text-muted-foreground hover:text-foreground aria-pressed:bg-muted aria-pressed:text-foreground focus-visible:ring-ring cursor-pointer rounded-md px-2 py-1 text-xs font-medium focus-visible:ring-1 focus-visible:outline-none'>
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <table className='w-full text-left text-sm'>
            <thead className='text-muted-foreground text-xs'>
              <tr className='border-b'>
                <th className='py-2 pl-4 font-medium'>Subject</th>
                <th className='py-2 font-medium'>Status</th>
                <th className='py-2 font-medium max-sm:hidden'>Author</th>
                <th className='py-2 pr-4 font-medium'>Trade</th>
              </tr>
            </thead>
            {groups.map((group) => (
              <tbody key={group.name}>
                <tr className='bg-muted/60 border-b'>
                  <th colSpan={4} className='px-4 py-1.5 text-left text-xs font-semibold'>
                    {group.name} ({group.rows.length})
                  </th>
                </tr>
                {group.rows.map((markup) => (
                  <tr
                    key={markup.id}
                    onPointerEnter={() => setActive(markup.id)}
                    onPointerLeave={() => setActive(null)}
                    className={cn('border-b', active === markup.id && 'bg-[#3b82f6]/10')}>
                    <td className='py-2 pl-4'>
                      <span className='flex items-center gap-2'>
                        <span
                          aria-hidden
                          className='size-2.5 shrink-0 rounded-[3px]'
                          style={{ backgroundColor: markup.color }}
                        />
                        {markup.subject}
                      </span>
                    </td>
                    <td className='py-1'>
                      <button
                        type='button'
                        onClick={() => cycle(markup)}
                        onFocus={() => setActive(markup.id)}
                        onBlur={() => setActive(null)}
                        aria-label={`Status of ${markup.subject}: ${statusOf(markup)}. Set the next status`}
                        className='hover:bg-muted focus-visible:ring-ring -ml-1.5 inline-flex cursor-pointer items-center gap-1.5 rounded-md px-1.5 py-1 focus-visible:ring-1 focus-visible:outline-none'>
                        <StatusDot status={statusOf(markup)} />
                        {statusOf(markup)}
                      </button>
                    </td>
                    <td className='text-muted-foreground py-2 max-sm:hidden'>{markup.author}</td>
                    <td className='text-muted-foreground py-2 pr-4'>{markup.trade}</td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      </div>
      <TapeBand apps={['pdf']} className='h-1.5' />
    </div>
  )
}
