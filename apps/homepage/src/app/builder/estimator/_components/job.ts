// apps/homepage/src/app/builder/estimator/_components/job.ts

/** One line of the sample job, as Auxx Estimator priced it in the film. `cost` is in cents. */
export interface JobLine {
  name: string
  quantity: number
  unit: string
  phase: string
  element: string
  cost: number
}

const line = (
  name: string,
  quantity: number,
  unit: string,
  phase: string,
  element: string,
  cost: number
): JobLine => ({ name, quantity, unit, phase, element, cost })

const FORMS = '110 Edge forms and joints'
const CONCRETE = '200 Concrete'
const FINISH = '300 Finishing and cure'
const REBAR = '400 Reinforcing'
const ACCESSORIES = '500 Accessories'
const EARTH = '600 Earthwork'

const FOOTINGS = 'Footings'
const SLAB = 'Slab on grade'
const PADS = 'Housekeeping pads'

/** A 60 by 40 ft slab, 5 in thick, on 200 ft of wall footing, plus equipment pads. */
export const JOB_LINES: JobLine[] = [
  line('Footing forms', 400, 'sf', FORMS, FOOTINGS, 310000),
  line('Slab edge forms', 200, 'lf', FORMS, SLAB, 113750),
  line('Curb and pad forms', 16, 'sf', FORMS, PADS, 15200),
  line('Footing concrete, 4,000 psi', 17.037, 'cy', CONCRETE, FOOTINGS, 293889),
  line('Slab concrete, 4,000 psi', 45.926, 'cy', CONCRETE, SLAB, 780741),
  line('Pad concrete, 4,000 psi', 0.869, 'cy', CONCRETE, PADS, 16224),
  line('Line pump, footings', 17.037, 'cy', CONCRETE, FOOTINGS, 20444),
  line('Line pump, slab', 45.926, 'cy', CONCRETE, SLAB, 55111),
  line('Steel trowel finish', 2400, 'sf', FINISH, SLAB, 281250),
  line('Spray cure', 2400, 'sf', FINISH, SLAB, 54000),
  line('Finish curbs and pads', 64, 'sf', FINISH, PADS, 12000),
  line('Footing rebar', 1481.481, 'lb', REBAR, FOOTINGS, 148148),
  line('Slab rebar', 2962.963, 'lb', REBAR, SLAB, 296296),
  line('Vapor retarder', 2400, 'sf', ACCESSORIES, SLAB, 97800),
  line('Footing fine grade', 400, 'sf', EARTH, FOOTINGS, 50000),
  line('Slab fine grade', 2400, 'sf', EARTH, SLAB, 180000),
  line('Base rock', 41.481, 'tn', EARTH, SLAB, 202222),
  line('Offhaul spoils', 19.259, 'cy', EARTH, FOOTINGS, 57778),
]

export const sumCost = (lines: JobLine[]) => lines.reduce((sum, item) => sum + item.cost, 0)

export const money = (cents: number) =>
  (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })

export const quantityText = (value: number) =>
  value.toLocaleString('en-US', { maximumFractionDigits: 3 })
