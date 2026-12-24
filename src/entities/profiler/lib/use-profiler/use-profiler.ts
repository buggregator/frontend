import type {ServerEvent, NormalizedEvent, EventId} from '@/shared/types';
import type {ProfileFlameChart, Profiler, ProfilerCallGraph, ProfilerTopFunctions, ProfilerComparison} from "../../types";
import { fitFlameChart } from "../flame-chart";
import { normalizeProfilerEvent } from "./normalize-profile-event";
import { useProfilerRequests } from "./use-profiler-requests";

type TUseProfiler = () => {
  normalizeProfilerEvent: (event: ServerEvent<Profiler>) => NormalizedEvent<Profiler>
  getTopFunctions: (id: EventId, params?: Record<string, string>) => Promise<ProfilerTopFunctions>
  getCallGraph: (id: EventId, params?: Record<string, string>) => Promise<ProfilerCallGraph>
  getFlameChart: (id: EventId, params?: Record<string, string>) => Promise<ProfileFlameChart[]>
  compareProfiles: (baseId: EventId, compareId: EventId) => Promise<ProfilerComparison>
}

export const useProfiler: TUseProfiler = () => {
  const { getTopFunctions, getCallGraph, getFlameChart, compareProfiles } = useProfilerRequests();

  return {
    normalizeProfilerEvent,
    getTopFunctions,
    getCallGraph,
    getFlameChart: (id, params) => getFlameChart(id, params).then(fitFlameChart),
    compareProfiles,
}}
