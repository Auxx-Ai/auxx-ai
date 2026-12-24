// apps/homepage/src/app/builder/mep/_components/sleeves.tsx

import { AppIcon } from '../../_components/app-icon'
import { Section, SectionHead } from '../../_components/section'
import { SYSTEM_COLORS } from '../_data'

/** Builder's starter sleeve rule: outside diameter plus 1″, up to the next ½″, at least 2″. */
const sleeve = (outside: number) => Math.max(2, Math.ceil((outside + 1) * 2 - 1e-6) / 2)

/** Published outside diameters: ASTM B88 copper and Schedule 40 PVC. */
const PIPES = [
  { name: '½″ copper', outside: 0.625, color: SYSTEM_COLORS.cold },
  { name: '1″ copper', outside: 1.125, color: SYSTEM_COLORS.hot },
  { name: '2″ PVC', outside: 2.375, color: SYSTEM_COLORS.sanitary },
  { name: '3″ PVC', outside: 3.5, color: SYSTEM_COLORS.sanitary },
  { name: '4″ PVC', outside: 4.5, color: SYSTEM_COLORS.sanitary },
].map((pipe) => ({ ...pipe, sleeve: sleeve(pipe.outside) }))

const inches = (value: number) => {
  const whole = Math.floor(value)
  const fraction = { 0: '', 0.125: '⅛', 0.375: '⅜', 0.5: '½', 0.625: '⅝' }[value - whole] ?? ''
  return `${whole || ''}${fraction}″`
}

const SCALE = 12
const PITCH = 128
const HEIGHT = 184
const SLAB = { top: 44, bottom: 44 + 8 * SCALE }

/** Slab penetrations: a cut through an 8″ slab at one scale, over the sizes the rule gives. */
export default function Sleeves() {
  return (
    <Section id='sleeves'>
      <div className='grid gap-8 lg:grid-cols-2 lg:gap-16'>
        <SectionHead title='Sleeves on the plan before the pour.' />
        <p className='text-muted-foreground text-pretty text-lg lg:pt-2'>
          Select pipes that pass through a floor or roof and add their sleeves. Each is sized from
          the pipe by your rule and follows the pipe when it moves. For a cluster, add one blockout
          and edit its outline.
        </p>
      </div>

      <div className='bg-background ring-foreground/10 mt-12 overflow-x-auto rounded-2xl ring-1'>
        <div className='min-w-[640px]'>
          <svg
            viewBox={`0 0 ${PITCH * PIPES.length} ${HEIGHT}`}
            className='block w-full'
            role='img'
            aria-label='Five pipes passing through an 8 inch slab, each in its sleeve, drawn to one scale'>
            <defs>
              <pattern id='mep-concrete' width='26' height='26' patternUnits='userSpaceOnUse'>
                <circle cx='5' cy='6' r='1' className='fill-foreground/40' />
                <circle cx='17' cy='15' r='1.4' className='fill-foreground/30' />
                <path
                  d='M 9 20 l 4 -3 l 1 5 z M 20 4 l 3 3 l -4 1 z'
                  fill='none'
                  className='stroke-foreground/30'
                  strokeWidth='0.8'
                />
              </pattern>
            </defs>
            {[
              [0, SLAB.top],
              [0, SLAB.bottom],
            ].map(([, y]) => (
              <line
                key={y}
                x1={0}
                x2={PITCH * PIPES.length}
                y1={y}
                y2={y}
                className='stroke-foreground'
                strokeWidth={1.5}
              />
            ))}
            <rect
              x={0}
              y={SLAB.top}
              width={PITCH * PIPES.length}
              height={SLAB.bottom - SLAB.top}
              className='fill-muted'
            />
            <rect
              x={0}
              y={SLAB.top}
              width={PITCH * PIPES.length}
              height={SLAB.bottom - SLAB.top}
              fill='url(#mep-concrete)'
            />
            {PIPES.map((pipe, index) => {
              const x = PITCH * (index + 0.5)
              const hole = pipe.sleeve * SCALE
              const width = pipe.outside * SCALE
              return (
                <g key={pipe.name}>
                  <rect
                    x={x - hole / 2}
                    y={SLAB.top - 3}
                    width={hole}
                    height={SLAB.bottom - SLAB.top + 6}
                    className='fill-background'
                  />
                  <path
                    d={`M ${x - hole / 2} ${SLAB.top - 8} V ${SLAB.bottom + 1} M ${x + hole / 2} ${SLAB.top - 8} V ${SLAB.bottom + 1}`}
                    className='stroke-foreground'
                    strokeWidth={2.5}
                  />
                  <g className='dark:brightness-125'>
                    <rect
                      x={x - width / 2}
                      y={0}
                      width={width}
                      height={HEIGHT}
                      fill={pipe.color}
                      fillOpacity={0.16}
                    />
                    <path
                      d={`M ${x - width / 2 + 1.25} 0 V ${HEIGHT} M ${x + width / 2 - 1.25} 0 V ${HEIGHT}`}
                      stroke={pipe.color}
                      strokeWidth={2.5}
                    />
                  </g>
                </g>
              )
            })}
          </svg>
          <table className='w-full table-fixed border-t text-center text-sm'>
            <caption className='sr-only'>Sleeve sizes by the starter rule</caption>
            <thead>
              <tr>
                {PIPES.map((pipe) => (
                  <th key={pipe.name} scope='col' className='px-2 pt-4 font-medium'>
                    {pipe.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                {PIPES.map((pipe) => (
                  <td key={pipe.name} className='text-muted-foreground px-2 pt-1 tabular-nums'>
                    {inches(pipe.outside)} outside
                  </td>
                ))}
              </tr>
              <tr>
                {PIPES.map((pipe) => (
                  <td key={pipe.name} className='px-2 pt-1 pb-5 text-lg font-semibold tabular-nums'>
                    {inches(pipe.sleeve)} sleeve
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <p className='text-muted-foreground mt-4 text-sm'>
        The starter rule: outside diameter plus 1″, up to the next ½″, never under 2″. Change all
        three on the sleeve type. For floors and roofs; walls are not covered.
      </p>

      <ul className='mt-12 grid gap-8 sm:grid-cols-3'>
        {[
          ['tag', 'Tags read the sleeve size, type and top elevation.'],
          ['schedule', 'A sleeve schedule lists every one for the layout crew.'],
          ['issues', 'A locked sleeve that no longer fits its pipe raises a warning.'],
        ].map(([icon, text]) => (
          <li key={icon} className='flex items-center gap-4'>
            <AppIcon id={icon ?? ''} className='size-9' />
            <span className='text-sm'>{text}</span>
          </li>
        ))}
      </ul>
    </Section>
  )
}
