import type { Component } from 'vue'

// One part of an event. A type of event lists its parts, the page decides where
// they stand: a tab each, a side column, or (Desk) sections one under another.
// - `top`: above the tab's content, whichever tab is open;
// - `main`: a tab;
// - `side`: beside the tabs, under them in a narrow pane.
export type EventSection = {
  id: string
  label: string
  count?: number | string | null
  component: Component
  props?: Record<string, unknown>
  place: 'top' | 'main' | 'side'
  // Built when it is opened, not before: a part that is heavy to draw.
  lazy?: boolean
  // For a part added from outside (extra-sections.ts): the part it stands before,
  // when the event has one. Otherwise it is the last.
  before?: string
}
