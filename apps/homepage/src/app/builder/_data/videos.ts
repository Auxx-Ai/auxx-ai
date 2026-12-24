// apps/homepage/src/app/builder/_data/videos.ts

import { videoUrl } from '~/lib/cdn'

/** A silent 16:9 product video with its still. */
export interface BuilderVideo {
  src: string
  poster: string
  /** What the video shows, for screen readers. */
  alt: string
}

/**
 * A video by file name, from the CDN's `videos/builder/<name>.mp4`. Its still is
 * `public/images/builder/video/<poster>.webp`.
 */
export const builderVideo = (name: string, alt: string, poster = name): BuilderVideo => ({
  src: videoUrl(`builder/${name}.mp4`),
  poster: `/images/builder/video/${poster}.webp`,
  alt,
})

/** A chapter of a film: `at` is its start in seconds. */
export interface Track {
  title: string
  at: number
}

/** One side of a film's track list. */
export interface TapeSide {
  side: string
  title: string
  tracks: Track[]
}

/** A full film for a `FilmPlayer` and the video library. */
export interface BuilderFilm {
  id: string
  title: string
  description: string
  /** The page the film belongs to. */
  href: string
  film: BuilderVideo
  loop: BuilderVideo
  /** Length in seconds. */
  length: number
  sides: TapeSide[]
}
