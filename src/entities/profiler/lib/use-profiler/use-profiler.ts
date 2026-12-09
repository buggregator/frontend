import type {ServerEvent, NormalizedEvent, EventId} from '@/shared/types';
import type {StatBoardCost} from "../../types";
import type {ProfileFlameChart, Profiler, ProfilerCallGraph, ProfilerTopFunctions, ProfilerSummary, ProfilerComparison} from "../../types";
import { fitFlameChart } from "../flame-chart";
import type { ProfileTraits } from "../profile-traits";
import { calcStatItems } from "./calc-stat-items";
import { normalizeProfilerEvent } from "./normalize-profile-event";
import { useProfilerRequests } from "./use-profiler-requests";

type TUseProfiler = () => {
  normalizeProfilerEvent: (event: ServerEvent<Profiler>) => NormalizedEvent<Profiler>
  getTopFunctions: (id: EventId, params?: Record<string, string>) => Promise<ProfilerTopFunctions>
  getCallGraph: (id: EventId, params?: Record<string, string>) => Promise<ProfilerCallGraph>
  getFlameChart: (id: EventId, params?: Record<string, string>) => Promise<ProfileFlameChart[]>
  getSummary: (id: EventId) => Promise<ProfilerSummary>
  compareProfiles: (baseId: EventId, compareId: EventId) => Promise<ProfilerComparison>
  calcStatItems: (cost: StatBoardCost, traits?: ProfileTraits) => Array<{ title: string, value: string, percent?: number }>
}

export const useProfiler: TUseProfiler = () => {
  const { getTopFunctions, getCallGraph, getFlameChart, getSummary, compareProfiles } = useProfilerRequests();

  return {
    normalizeProfilerEvent,
    getTopFunctions,
    getCallGraph,
    getFlameChart: (id, params) => getFlameChart(id, params).then(fitFlameChart),
    getSummary,
    compareProfiles,
    calcStatItems,
}}
