import { defineStore } from "pinia";
import { markRaw } from "vue";
import { PAGE_TYPES} from "../../constants";
import { type FeedFilter, filtersKey, matchesFilters } from "../../lib/feed-filters/feed-filters";
import { logger } from "../../lib/logger";
import {useSettings} from "../../lib/use-settings";
import {
  type EventId,
  type EventType,
  type ServerEvent,
  type PageEventTypes,
  type TProjects,
  EventTypes,
  isEventType
} from '../../types';
import {useSettingsStore} from "../settings";
import {
  getStoredLockedIds,
  setStoredLockedIds,
  setStoredProject, removeStoredProject, getStoredProject,
  getStoredPeriod, setStoredPeriod, getStoredSearch
} from "./local-storage-actions";

const MAX_EVENTS_COUNT = 500;

// A list request in flight, and what changed here since it started: its reply
// is older than these changes and must not undo them.
type TListLoad = {
  seq: number
  project: string | undefined
  period: string
  filters: string
  added: EventId[]
  removed: EventId[]
  pins: Record<EventId, boolean>
}

// A «Clear» or a «Delete» whose request has not left yet (use-clear.ts): its
// events are off
// the screen, and no list of the server brings them back.
export type PendingClear = {
  type?: EventType
  project: string | undefined
  ids: Set<EventId>
  // «Delete»: these events and no others.
  isByIds?: boolean
  // The server's time of the click; null until it is known.
  until: number | null
  // The time of the newest event that went, for a page that is left at once.
  newest: number | undefined
  // The list as it was, to give it back.
  before: ServerEvent<unknown>[]
  question: string
  pause?: { keptIds: EventId[] | null, keptFor: string, storedWhilePaused: number }
}

// The selection that shows every project. Not a project of the server:
// requests leave `project` out instead (activeProjectKey is undefined then).
export const ALL_PROJECTS = '*';

const ALL_PROJECTS_ENTRY: TProjects['data'][number] = { key: ALL_PROJECTS, name: 'All projects', is_default: false };

// Selectable periods. The value is passed to the API as-is: "24h", "7d", "all".
export const PERIOD_OPTIONS = [
  { value: '1h', label: 'Last hour' },
  { value: '3h', label: 'Last 3 hours' },
  { value: '6h', label: 'Last 6 hours' },
  { value: '12h', label: 'Last 12 hours' },
  { value: '24h', label: 'Last 24 hours' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: 'all', label: 'All time' },
] as const;

// All time by default: a debugger must not hide older events after a reload
// unless the person narrows the period themselves.
export const DEFAULT_PERIOD = 'all';

// What the feed holds: every type this UI knows, and a newer type the server
// lists (#320). The server's list is its enabled modules, not a filter: proxy
// calls are stored as http-dump with that module off, and events stored before
// a module was switched off stay (#6012 review).
const feedFilter = () => {
  const { availableEvents } = useSettingsStore();
  return (type: string) => isEventType(type) || availableEvents.includes(type);
};

export const useEventsStore = defineStore("eventsStore", {
  state: () => ({
    events: [] as ServerEvent<unknown>[],
    searchQuery: getStoredSearch(),
    countsMap: new Map<string, number>(),
    // The one pause of the app (#11898): the events on screen when it began;
    // null: live. An empty list can be paused too. Not kept over a reload.
    keptIds: null as EventId[] | null,
    // What the kept list was asked with: another project, period or filter
    // loads the list again, and that list is kept instead.
    keptFor: '',
    // What the list on screen was asked with; '' until the first one is in.
    listFor: '',
    // Traces, logs and model calls stored while paused: they make no feed event.
    storedWhilePaused: 0,
    lockedIds: getStoredLockedIds() || [],
    projects: {
      available: [] as TProjects['data'],
      activeKey: undefined as string | undefined,
      // False while the selection is ours: it may still change with the list of projects.
      chosen: false,
    },
    // Selected period. Sent to the API as ?window=<period> to bound lists by
    // time: without it the server returns everything stored for the project,
    // which on a busy instance is tens of megabytes per request.
    period: getStoredPeriod() || DEFAULT_PERIOD,
    clears: [] as PendingClear[],
    listLoadSeq: 0,
    listLoad: null as TListLoad | null,
    // The feed's load from the server: the page shows loading and error
    // states from it instead of the "waiting for events" welcome.
    listState: 'idle' as 'idle' | 'loading' | 'ready' | 'error',
    listError: '' as string,
    // Feed filters (frontend#225): sent with every list load; live events
    // that do not match are not added, only remembered in hiddenNew
    // (uuid → type): a re-broadcast of the same event counts once, and each
    // page counts only its own type (hiddenCount).
    filters: [] as FeedFilter[],
    hiddenNew: {} as Record<EventId, string>,
    // Events that came for a project that is not on screen, until that
    // project is opened: the switcher counts them. The uuid → project map is
    // not reactive (it may hold thousands); the counts per project are, so an
    // event costs the same however many are unseen.
    newElsewhere: markRaw(new Map<EventId, string>()),
    newCounts: {} as Record<string, number>,
    newTotal: 0,
  }),
  getters: {
    // Events the server updates in place (frontend#416), by uuid: their key.
    replaceKeys: ({ events }): Record<EventId, string> =>
      Object.fromEntries(events.filter((e) => e.replace_key).map((e) => [e.uuid, e.replace_key as string])),
    hiddenCount: ({ hiddenNew }) => (type?: PageEventTypes): number => {
      const types = Object.values(hiddenNew);
      return !type || type === PAGE_TYPES.ALL_EVENT_TYPES ? types.length : types.filter((t) => t === type).length;
    },
    eventsCounts: ({ countsMap, events }) => (eventType: EventTypes | undefined): number => {
      if (!eventType) {
        return events.length;
      }
      return countsMap.get(eventType) ?? 0;
    },
    // The list may show less than the project has.
    isNarrowed: ({ filters, period, searchQuery }) =>
      filters.length > 0 || period !== DEFAULT_PERIOD || searchQuery.trim() !== '',
    isPaused: ({ keptIds }) => keptIds !== null,
    // The «N new» of the pause: one number for the whole app.
    newWhilePaused: ({ events, keptIds, storedWhilePaused }): number => {
      if (!keptIds) return 0
      const kept = new Set(keptIds)
      return events.filter(({ uuid }) => !kept.has(uuid)).length + storedWhilePaused
    },
    isAllProjects: ({ projects }) => projects.activeKey === ALL_PROJECTS,
    // The project requests are limited to; undefined: every project.
    activeProjectKey: ({ projects }) => (projects.activeKey === ALL_PROJECTS ? undefined : projects.activeKey),
    activeProject: ({ projects }) => {
      if (projects.activeKey === ALL_PROJECTS && projects.available.length) {
        return ALL_PROJECTS_ENTRY
      }

      const storedProject = projects.available.find((proj) => proj.key === projects.activeKey)
      const defaultProject = projects.available.find((proj) => proj.is_default)

      return storedProject || defaultProject || projects.available[0]
    },
    availableProjects: ({ projects }) => projects.available,
    // What the switcher offers: every project at once first, then each one.
    projectChoices: ({ projects }) => (
      projects.available.length > 1 ? [ALL_PROJECTS_ENTRY, ...projects.available] : projects.available
    ),
    // The project setup samples name: an app always sends to one project.
    setupProject: ({ projects }) => (
      projects.available.find((proj) => proj.key === projects.activeKey) ||
      projects.available.find((proj) => proj.is_default) ||
      projects.available[0]
    ),
    // Project name per event, only while several projects are on screen.
    projectNames: ({ events, projects }): Record<EventId, string> => {
      if (projects.activeKey !== ALL_PROJECTS) {
        return {}
      }
      const names = new Map(projects.available.map(({ key, name }) => [key, name]))

      return Object.fromEntries(events.filter((e) => e.project).map((e) => [e.uuid, names.get(e.project!) ?? e.project!]))
    },
    newCountOf: ({ newCounts }) => (project: string): number => newCounts[project] ?? 0,
    hasNewElsewhere: ({ newTotal }) => newTotal > 0,
    isMultipleProjects: ({ projects }) => (
      projects.available.length > 1 ||
      !projects.available.some((proj) => proj.is_default)
    ),
  },
  actions: {
    rebuildCountsMap() {
      this.countsMap.clear();
      for (const event of this.events) {
        this.countsMap.set(event.type, (this.countsMap.get(event.type) ?? 0) + 1);
      }
    },
    async initialize (): Promise<void> {
      const {api: { getProjects }} = useSettings();
      this.initActiveProjectKey();

      try {
        const { data } = await getProjects();
        if (data) {
          this.setAvailableProjects(data);
        }
      } catch (e) {
        logger(['Store: Failed to fetch projects', e]);
      }
    },
    // clears
    beginClear(type?: EventType): PendingClear {
      const locked = new Set(this.lockedIds);
      const gone = this.events.filter((e) => !locked.has(e.uuid) && (!type || e.type === type));
      const times = gone.map(({ timestamp }) => timestamp).filter(Boolean);
      const clear = markRaw<PendingClear>({
        type,
        project: this.activeProjectKey,
        ids: new Set(gone.map(({ uuid }) => uuid)),
        until: null,
        newest: times.length ? Math.max(...times) : undefined,
        before: [...this.events],
        question: this.listQuestion(),
        pause: { keptIds: this.keptIds, keptFor: this.keptFor, storedWhilePaused: this.storedWhilePaused },
      });
      this.clears.push(clear);

      if (type) this.removeByType(type);
      else this.removeAll();

      return clear;
    },
    beginDelete(ids: EventId[]): PendingClear {
      const clear = markRaw<PendingClear>({
        project: this.activeProjectKey,
        ids: new Set(ids),
        isByIds: true,
        until: null,
        newest: undefined,
        before: [...this.events],
        question: this.listQuestion(),
      });
      this.clears.push(clear);
      this.removeByIds(ids);

      return clear;
    },
    endClear(clear: PendingClear) {
      this.clears = this.clears.filter((c) => c !== clear);
    },
    // Another project, period or filter is on screen by now: its list has to
    // come from the server.
    undoClear(clear: PendingClear) {
      this.endClear(clear);
      if (this.listQuestion() !== clear.question) return;

      const now = new Map(this.events.map((e) => [e.uuid, e]));
      const before = new Set(clear.before.map(({ uuid }) => uuid));
      const back = clear.before
        .filter((e) => now.has(e.uuid) || (clear.ids.has(e.uuid) && !this.isCleared(e)))
        .map((e) => now.get(e.uuid) ?? e);
      this.events = [...this.events.filter(({ uuid }) => !before.has(uuid)), ...back].slice(0, MAX_EVENTS_COUNT);
      this.rebuildCountsMap();
      if (clear.pause?.keptIds) Object.assign(this, clear.pause);
    },
    isCleared({ uuid, type, project, timestamp }: ServerEvent<unknown>): boolean {
      if (!this.clears.length || this.lockedIds.includes(uuid)) return false;

      // Later than the click: updated in place since, the server keeps it.
      return this.clears.some((c) => (c.ids.has(uuid) && !(c.until !== null && timestamp > c.until)) || (
        !c.isByIds && c.until !== null && timestamp <= c.until && (!c.type || c.type === type) && (!c.project || c.project === project)
      ));
    },
    // events
    initializeEvents (events: ServerEvent<unknown>[]): void {
      const inFeed = feedFilter();

      this.events = events
        .filter((el) => inFeed(el.type) && !this.isCleared(el))
        .slice(0, MAX_EVENTS_COUNT);

      this.rebuildCountsMap();
      this.initActiveProjectKey();
    },
    addList(events: ServerEvent<unknown>[]): void {
      const inFeed = feedFilter();
      const existingIds = new Set(this.events.map(e => e.uuid));

      events
        .filter((el) => inFeed(el.type) && !this.isCleared(el))
        .filter((el) => {
          if (existingIds.has(el.uuid) || matchesFilters(el.facets, this.filters)) {
            delete this.hiddenNew[el.uuid];
            return true;
          }
          this.hiddenNew[el.uuid] = el.type;
          return false;
        })
        .forEach((event) => {
        if (!existingIds.has(event.uuid)) {
          this.events.unshift(event);
          existingIds.add(event.uuid);
          this.listLoad?.added.push(event.uuid);
          this.countsMap.set(event.type, (this.countsMap.get(event.type) ?? 0) + 1);

          if (this.events.length > MAX_EVENTS_COUNT) {
            // The oldest unpinned event goes: a pinned (or sticky, which is
            // pinned) event stays in sight past the cap (frontend#415).
            const locked = new Set(this.lockedIds);
            let at = this.events.length - 1;
            while (at > 0 && locked.has(this.events[at].uuid)) at--;
            const [removed] = this.events.splice(at, 1);
            const count = this.countsMap.get(removed.type) ?? 1;
            this.countsMap.set(removed.type, count - 1);
          }
        } else {
          this.events = this.events.map((el) => el.uuid === event.uuid ? event : el);
        }
      });
    },
    // Clear keeps pinned events (the server keeps them too) and always ends
    // the pause: what was kept on screen no longer exists.
    removeAll() {
      const lockedSet = new Set(this.lockedIds);
      this.listLoad?.removed.push(...this.events.filter(({ uuid }) => !lockedSet.has(uuid)).map(({ uuid }) => uuid));
      this.events = this.events.filter(({ uuid }) => lockedSet.has(uuid));
      this.rebuildCountsMap();
      // The server cleared the hidden ones too.
      this.hiddenNew = {};

      this.resume();
    },
    removeByIds(eventUuids: EventId[]) {
      const lockedSet = new Set(this.lockedIds);
      const removed = new Set(eventUuids.filter((uuid) => !lockedSet.has(uuid)));
      this.listLoad?.removed.push(...removed);

      this.events = this.events.filter(({ uuid }) => !removed.has(uuid));
      this.rebuildCountsMap();
    },
    removeById(eventUuid: EventId) {
      this.removeByIds([eventUuid]);
    },
    removeByType(eventType: EventType) {
      const lockedSet = new Set(this.lockedIds);
      const removed = this.events
        .filter(({ type, uuid }) => type === eventType && !lockedSet.has(uuid))
        .map(({ uuid }) => uuid);

      this.removeByIds(removed);
      this.resume();
    },
    // The server deleted these events (in this tab or another one): they go
    // whether pinned or not.
    dropByIds(eventUuids: EventId[]) {
      const dropped = new Set(eventUuids);
      // «Undo» does not bring back what the server no longer has.
      this.clears.forEach(({ ids }) => dropped.forEach((uuid) => ids.delete(uuid)));

      if (this.lockedIds.some((uuid) => dropped.has(uuid))) {
        dropped.forEach((uuid) => this.recordPin(uuid, false));
        this.lockedIds = this.lockedIds.filter((uuid) => !dropped.has(uuid));
        setStoredLockedIds(this.lockedIds);
      }

      this.removeByIds(eventUuids);
    },
    // A clear made elsewhere, by names or by time. What came later than its
    // bound stays, and so do pinned events when it kept them.
    dropCleared(
      project: string | undefined,
      { until, uuids, type, keep_pinned: keepsPinned }: { until: number, uuids?: EventId[], type?: string, keep_pinned?: boolean },
    ) {
      const isGone = (e: ServerEvent<unknown>) => e.timestamp <= until && (!project || (e.project || 'default') === project);
      const ids = uuids
        // One that is not in the list may be open by its address.
        ? uuids.filter((uuid) => this.events.every((e) => e.uuid !== uuid || isGone(e)))
        : this.events.filter((e) => isGone(e) && (!type || e.type === type)).map(({ uuid }) => uuid);
      if (!ids.length) return;

      if (keepsPinned) this.removeByIds(ids);
      else this.dropByIds(ids);
    },
    // The server's list is the truth: after a load, a reconnect or a clear
    // made elsewhere. Pins come from the server too.
    syncFromServer(
      events: ServerEvent<unknown>[],
      lockedIds: EventId[] = events.filter((e) => e.is_pinned).map((e) => e.uuid),
    ) {
      this.lockedIds = lockedIds;
      setStoredLockedIds(this.lockedIds);

      if (!events.length) {
        this.events = [];
        this.countsMap.clear();

        return;
      }

      this.initializeEvents(events);
    },
    // list loads: only the newest reply lands, for the project and period it
    // was asked for, and on top of what changed here meanwhile.
    startListLoad(): number {
      this.listLoadSeq += 1;
      this.listLoad = {
        seq: this.listLoadSeq,
        project: this.activeProjectKey,
        period: this.period,
        filters: filtersKey(this.filters),
        added: [],
        removed: [],
        pins: {},
      };

      return this.listLoadSeq;
    },
    // false: an older or outdated reply, nothing changed.
    applyListLoad(seq: number, events: ServerEvent<unknown>[]): boolean {
      const load = this.listLoad;

      if (!load || load.seq !== seq) {
        return false;
      }
      this.listLoad = null;

      if (load.project !== this.activeProjectKey || load.period !== this.period || load.filters !== filtersKey(this.filters)) {
        return false;
      }

      const removed = new Set(load.removed);
      const base = events.filter(({ uuid }) => !removed.has(uuid));
      const baseIds = new Set(base.map(({ uuid }) => uuid));
      const added = new Set(load.added);
      const live = this.events.filter(({ uuid }) => added.has(uuid) && !baseIds.has(uuid));
      const merged = [...live, ...base];

      const locked = new Set(merged.filter((e) => e.is_pinned).map(({ uuid }) => uuid));
      Object.entries(load.pins).forEach(([uuid, pinned]) => (pinned ? locked.add(uuid) : locked.delete(uuid)));

      this.syncFromServer(merged, [...locked]);
      this.listFor = this.listQuestion();
      if (this.isPaused && this.keptFor !== this.listFor) this.keepList();

      return true;
    },
    // true when the failed request was the newest one (its error counts).
    failListLoad(seq: number): boolean {
      if (this.listLoad?.seq !== seq) {
        return false;
      }
      this.listLoad = null;

      return true;
    },
    recordPin(uuid: EventId, pinned: boolean) {
      if (this.listLoad) {
        this.listLoad.pins[uuid] = pinned;
      }
    },
    // pause
    listQuestion(): string {
      return `${this.activeProjectKey ?? ''}|${this.period}|${filtersKey(this.filters)}`;
    },
    // Also while paused, when a page loads its list again: what came until now
    // is in that list, and the number starts from 0.
    keepList() {
      this.keptIds = this.events.map(({ uuid }) => uuid);
      this.keptFor = this.listFor;
      this.storedWhilePaused = 0;
    },
    pause() {
      if (!this.isPaused) this.keepList();
    },
    resume() {
      this.keptIds = null;
      this.storedWhilePaused = 0;
    },
    togglePause() {
      if (this.isPaused) this.resume();
      else this.pause();
    },
    restartPause() {
      if (this.isPaused) this.keepList();
    },
    noteStored(project: string | null | undefined) {
      if (this.isPaused && (!project || this.isOnScreen(project))) this.storedWhilePaused += 1;
    },
    // locked ids
    removeLockedIds(eventUuid: EventId) {
      this.recordPin(eventUuid, false);
      this.lockedIds = this.lockedIds.filter((id) => id !== eventUuid);

      setStoredLockedIds(this.lockedIds);
    },
    addLockedIds(eventUuid: EventId) {
      this.recordPin(eventUuid, true);
      if (!this.lockedIds.includes(eventUuid)) {
        this.lockedIds.push(eventUuid);
      }

      setStoredLockedIds(this.lockedIds);
    },
    // projects
    initActiveProjectKey() {
      const stored = getStoredProject();

      if (stored) {
        this.projects.activeKey = stored;
        this.projects.chosen = true;
      }
    },
    setAvailableProjects(projects: TProjects['data']) {
      if (projects.length > 0) {
        this.projects.available = projects;

        // Several projects: events may be in any of them, so show them all. Also when the second one
        // appears later, and back to the only one when the others are gone.
        if (!this.projects.chosen || (this.isAllProjects && projects.length === 1)) {
          this.selectProject(projects.length > 1 ? ALL_PROJECTS : projects[0].key);
        }
      } else {
        this.resetActiveProjectKey();
      }
    },
    selectProject(project: string) {
      this.projects.activeKey = project;
      this.forgetNew(project === ALL_PROJECTS ? undefined : project);
    },
    setActiveProjectKey(project: string) {
      this.selectProject(project);
      this.projects.chosen = true;

      setStoredProject(project);
    },
    isOnScreen(project: string | null | undefined): boolean {
      return this.isAllProjects || project === this.projects.activeKey;
    },
    noteReceived({ uuid, project }: Pick<ServerEvent<unknown>, 'uuid' | 'project'>) {
      if (!project || this.isOnScreen(project) || this.newElsewhere.has(uuid)) {
        return;
      }
      this.newElsewhere.set(uuid, project);
      this.newCounts[project] = (this.newCounts[project] ?? 0) + 1;
      this.newTotal += 1;
    },
    forgetNewEvent(uuid: EventId) {
      const project = this.newElsewhere.get(uuid);
      if (project === undefined) {
        return;
      }
      this.newElsewhere.delete(uuid);
      this.newCounts[project] -= 1;
      this.newTotal -= 1;
    },
    // One project's new events, or everyone's.
    forgetNew(project?: string) {
      if (!project) {
        this.newElsewhere.clear();
        this.newCounts = {};
        this.newTotal = 0;
        return;
      }
      if (!this.newCounts[project]) {
        return;
      }
      this.newElsewhere.forEach((key, uuid) => key === project && this.newElsewhere.delete(uuid));
      this.newTotal -= this.newCounts[project];
      delete this.newCounts[project];
    },
    resetActiveProjectKey() {
      this.projects.activeKey = undefined;
      this.projects.chosen = false;

      removeStoredProject();
    },
    setListState(state: 'idle' | 'loading' | 'ready' | 'error', error = '') {
      this.listState = state;
      this.listError = error;
    },
    // The list is fetched again by whoever watches the filters (layout-base).
    setFilters(filters: FeedFilter[]) {
      if (filtersKey(filters) === filtersKey(this.filters)) {
        return;
      }
      this.filters = filters;
      this.hiddenNew = {};
    },
    // The period written to localStorage from elsewhere (settings sync, #6772).
    reloadStoredPeriod() {
      this.period = getStoredPeriod() || DEFAULT_PERIOD;
    },
    setPeriod(period: string) {
      this.period = period;

      setStoredPeriod(period);
    }
  },
});
