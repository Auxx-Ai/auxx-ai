// apps/homepage/src/app/builder/pdf/_components/saved-file.tsx

import { Check, Minus } from 'lucide-react'
import { TAPE_RAMPS } from '~/components/tape-mark'
import { Section, SectionHead } from '../../_components/section'

const PARTS: { title: string; text: string; others: boolean }[] = [
  {
    title: 'The pages',
    text: 'The drawings as you got them, in the order you put them.',
    others: true,
  },
  {
    title: 'Your markups',
    text: 'Standard annotations, with comments and statuses.',
    others: true,
  },
  { title: 'Form answers', text: 'Saved in the fields themselves.', others: true },
  {
    title: 'The takeoff',
    text: 'Conditions, quantities, zones, categories and saved scales.',
    others: false,
  },
]

function Mark({ on }: { on: boolean }) {
  return on ? (
    <Check aria-label='Yes' className='mx-auto size-5' />
  ) : (
    <Minus aria-label='No' className='text-muted-foreground mx-auto size-5' />
  )
}

/** One PDF drawn as its layers, with which app reads which. */
export default function SavedFile() {
  return (
    <Section id='file' className='grid items-center gap-12 lg:grid-cols-[1fr_1.4fr] lg:gap-16'>
      <div>
        <SectionHead
          title='One PDF holds it all.'
          lead='There is no second project file to lose. Email the PDF and the next person opens it in the app they have.'
        />
        <p className='text-muted-foreground mt-4'>
          If they open it in Auxx PDF, the takeoff is there too, ready to continue.
        </p>
      </div>
      <table className='w-full border-separate border-spacing-y-2 text-left text-sm'>
        <thead>
          <tr>
            <th scope='col' className='pb-1 pl-5 font-semibold'>
              Inside the saved file
            </th>
            <th scope='col' className='w-20 pb-1 text-center font-semibold sm:w-28'>
              Auxx PDF
            </th>
            <th scope='col' className='w-20 pb-1 text-center font-semibold sm:w-28'>
              Other PDF apps
            </th>
          </tr>
        </thead>
        <tbody>
          {PARTS.map((part, index) => (
            <tr key={part.title} className='[&>*]:border-y'>
              <th
                scope='row'
                className='bg-card rounded-l-xl border-l px-5 py-4 font-normal'
                style={{ boxShadow: `inset 6px 0 0 ${TAPE_RAMPS.pdf[index]}` }}>
                <span className='block font-semibold'>{part.title}</span>
                <span className='text-muted-foreground mt-0.5 block'>{part.text}</span>
              </th>
              <td className='bg-card'>
                <Mark on />
              </td>
              <td className='bg-card rounded-r-xl border-r'>
                <Mark on={part.others} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Section>
  )
}
