// apps/homepage/src/app/builder/mep/_components/electrical.tsx

import { AppIcon } from '../../_components/app-icon'
import { Section, SectionHead } from '../../_components/section'

/** A conduit run between two boxes with its bends, in the diagram's own pixels. */
const RUN =
  'M 92 190 V 70 Q 92 46 116 46 H 216 Q 240 46 240 70 V 126 Q 240 150 264 150 H 372 Q 396 150 396 126 V 98 H 396'
const BENDS: [number, number, string][] = [
  [116, 30, '90°'],
  [246, 40, '90°'],
  [228, 172, '90°'],
  [410, 172, '90°'],
]

const LIBRARY: { icon: string; name: string; items: string }[] = [
  {
    icon: 'conduit',
    name: 'Conduit',
    items: 'EMT, RMC, IMC, PVC Schedule 40 and 80, ½″ to 4″ trade sizes',
  },
  {
    icon: 'cable-tray',
    name: 'Cable tray',
    items: 'Ladder, solid bottom, ventilated trough, channel and wire mesh',
  },
  {
    icon: 'electrical-device',
    name: 'Devices',
    items: 'Receptacles, GFCI, switches, data outlets, junction boxes, smoke detectors',
  },
  {
    icon: 'lighting-fixture',
    name: 'Lighting',
    items: 'Recessed downlights, surface fixtures, 4′ and 8′ linear LED, sconces',
  },
  {
    icon: 'electrical-equipment',
    name: 'Equipment',
    items: 'Panelboards, meter base, dry-type transformers, EV charger, disconnects',
  },
]

/** Conduit and its bend count, then what the electrical library holds. */
export default function Electrical() {
  return (
    <Section id='electrical' muted>
      <div className='grid gap-12 lg:grid-cols-2 lg:gap-16'>
        <div>
          <SectionHead
            title='Conduit that counts its bends.'
            lead='Four quarter bends between pull points is the limit. Draw a fifth and Builder warns you, with the NEC section for that conduit.'
          />
          <figure className='bg-background ring-foreground/10 mt-10 overflow-hidden rounded-2xl ring-1'>
            <svg
              viewBox='0 0 480 240'
              className='w-full p-4'
              role='img'
              aria-label='A conduit run from a panel to a junction box with four 90 degree bends, 360 degrees in total'>
              <path d={RUN} fill='none' className='stroke-foreground/60' strokeWidth={9} />
              <path d={RUN} fill='none' className='stroke-background' strokeWidth={5} />
              <rect
                x={60}
                y={150}
                width={64}
                height={78}
                rx={3}
                className='fill-muted stroke-foreground/60'
                strokeWidth={1.5}
              />
              <path d='M 97 172 L 85 192 H 94 L 89 208 L 101 187 H 92 Z' fill='#f2c14e' />
              <rect
                x={374}
                y={62}
                width={44}
                height={44}
                rx={3}
                className='fill-muted stroke-foreground/60'
                strokeWidth={1.5}
              />
              <circle cx={396} cy={84} r={11} fill='none' className='stroke-foreground/40' />
              {BENDS.map(([x, y, label]) => (
                <text
                  key={`${x}-${y}`}
                  x={x}
                  y={y}
                  textAnchor='middle'
                  className='fill-foreground text-[13px] font-medium'>
                  {label}
                </text>
              ))}
              <text x={134} y={222} className='fill-muted-foreground text-[12px]'>
                Panel
              </text>
              <text x={428} y={88} className='fill-muted-foreground text-[12px]'>
                Box
              </text>
            </svg>
            <figcaption className='divide-y border-t text-sm'>
              <div className='flex items-center gap-3 px-5 py-3'>
                <AppIcon id='check-found' className='size-6' />
                360° between pull points. No warning.
              </div>
              <div className='flex items-center gap-3 px-5 py-3'>
                <AppIcon id='issue-markers-all' className='size-6' />
                450° of bends between pull points, more than 360° (NEC 2023 358.24(B))
              </div>
            </figcaption>
          </figure>
        </div>
        <div>
          <ul className='border-t'>
            {LIBRARY.map((entry) => (
              <li key={entry.name} className='flex items-start gap-4 border-b py-5'>
                <AppIcon id={entry.icon} className='size-10' />
                <div>
                  <h3 className='font-semibold'>{entry.name}</h3>
                  <p className='text-muted-foreground mt-1 text-sm'>{entry.items}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className='text-muted-foreground mt-6 text-sm'>
            Draw a conduit into the middle of another and Builder splits it and puts a pull box
            there. Wires, circuits and loads are not modeled.
          </p>
        </div>
      </div>
    </Section>
  )
}
