// apps/homepage/src/app/builder/_data/library.ts

import { ESTIMATE_FILM } from '../estimator/_data'
import { SYSTEMS_FILM } from '../mep/_data'
import { GARDEN_FILM, RIDGE_FILM } from '../modeling/_data'
import { MARKUP_FILM } from '../pdf/markup/_data'
import { TAKEOFF_FILM } from '../pdf/takeoff/_data'
import { CORE_WALL_FILM } from '../rebar/_data'
import { STEEL_FILM } from '../structure/_data'
import type { BuilderFilm } from './videos'

/** Every full film, in shelf order. Each page owns its film; this only collects them. */
export const FILMS: BuilderFilm[] = [
  STEEL_FILM,
  TAKEOFF_FILM,
  ESTIMATE_FILM,
  RIDGE_FILM,
  CORE_WALL_FILM,
  MARKUP_FILM,
  SYSTEMS_FILM,
  GARDEN_FILM,
]
