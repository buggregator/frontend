import type { RouteLocationRaw } from 'vue-router'

export type FrameLink = { label: string; to?: RouteLocationRaw }

// What a page says about itself; the shell of the look decides where it goes.
// Slots: #title (beside the title), #tabs (the pages of its section),
// #controls (its actions), the default one (its content).
export type PageFrameProps = {
  title: string
  // The h1. Without it, the title; '' on a page with an h1 of its own.
  heading?: string
  // The pages above this one, without Home.
  crumbs?: FrameLink[]
  // The whole title, where the header shows a short one.
  titleHint?: string
  // How many the list has: «13 of 500» while filtered.
  // `inTabs`: the tabs of the page say it too, where a look draws them.
  count?: { shown: number; total?: number | null; inTabs?: boolean } | null
  // Numbers on the tabs of its section, by the route: for a look that draws the tabs itself.
  tabCounts?: Record<string, number>
  // A second row of the header, filled by the page's parts (HeaderToolbarPortal).
  toolbar?: boolean
  // No header: the page is a screen of its own (Home with nothing in it yet).
  headless?: boolean
}
