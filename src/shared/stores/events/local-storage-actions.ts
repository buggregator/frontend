import {type EventId, LocalStorageKeys, SessionStorageKeys} from "../../types";

const { sessionStorage } = window;

export const getStoredLockedIds = (): EventId[] | null => {
  const storageValue = sessionStorage?.getItem(SessionStorageKeys.LockedEvents);

  if (storageValue) {
    return JSON.parse(storageValue) as EventId[];
  }

  return null;
};

export const setStoredLockedIds = (lockedIds: EventId[]) => {
  sessionStorage?.setItem(SessionStorageKeys.LockedEvents, JSON.stringify(lockedIds));
}

export const getStoredProject = (): string | null => sessionStorage?.getItem(SessionStorageKeys.Project) || null;


export const removeStoredProject = () => {
  sessionStorage?.removeItem(SessionStorageKeys.Project);
}

export const setStoredProject = (project: string | null) => {
  if (project) {
    sessionStorage?.setItem(SessionStorageKeys.Project, project);
  } else {
    removeStoredProject()
  }
}

// The search lasts as long as the browser tab: a reload keeps the same list.
export const getStoredSearch = (): string => sessionStorage?.getItem(SessionStorageKeys.Search) ?? '';

export const setStoredSearch = (text: string) => {
  if (text) sessionStorage?.setItem(SessionStorageKeys.Search, text);
  else sessionStorage?.removeItem(SessionStorageKeys.Search);
}

// The period lives in localStorage rather than sessionStorage (where the
// project is kept): the chosen window is a user habit, not tab state.
export const getStoredPeriod = (): string | null =>
  window?.localStorage?.getItem(LocalStorageKeys.Period) || null;

export const setStoredPeriod = (period: string) => {
  window?.localStorage?.setItem(LocalStorageKeys.Period, period);
}
