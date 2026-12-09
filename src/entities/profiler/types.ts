import type {StatsBase} from "@/shared/types";


export interface ProfilerCost {
  d_cpu: number;
  d_wt: number;
  d_mu: number;
  d_pmu: number;
  ct: number;
  wt: number;
  cpu: number;
  mu: number;
  pmu: number;
  p_cpu: number;
  p_mu: number;
  p_pmu: number;
  p_wt: number;
  excl_cpu: number,
  excl_wt: number,
  excl_pmu: number,
  excl_mu: number,
  excl_ct: number,
}

export interface Profiler {
  tags: {
    [key: string]: string | null | number
  },
  app_name: string,
  hostname: string,
  date: number,
  peaks: StatsBase,
  // #421: what the profile measures and where it came from; all optional.
  // Where it came from («sentry», …); else the format in `type`.
  source?: string,
  // XHProf, XDebug, SPX, Speedscope, Pprof, Blackfire, Phpspy, Collapsed.
  type?: string,
  // The file a profile was read from.
  filename?: string,
  // `ct` counts samples, not calls.
  sampled?: boolean,
  // What was measured; without it, the non-zero peaks.
  metrics?: Array<'wt' | 'cpu' | 'mu' | 'pmu'>,
  // What `ct` counts when it is not calls or samples (`alloc_objects`).
  count_type?: string,
  period_ns?: number,
  samples?: number,
  trace_id?: string,
  transaction_id?: string,
  transaction?: string,
}

export interface ProfilerTopFunctions {
  functions: Array<ProfilerCost & { function: string }>,
  schema: {
    description: string
    key: string
    label: string
    sortable: boolean
    values: { key: (keyof ProfilerCost), format: string, type?: 'sub' }[]
  }[],
  overall_totals: StatBoardCost
}

export interface ProfilerCallGraph {
  toolbar: Array<{
    description: string
    label: string
    metric: (keyof ProfilerCost)[number]
  }>
  nodes: Array<{ data: Record<string, unknown> }>
  edges: Array<{ data: Record<string, unknown> }>
  /**
   * How the graph shows recursion: a node per recursion level, or a node per function calling itself.
   * Sent only by servers that take the `recursion` query parameter.
   */
  recursion?: 'levels' | 'collapsed'
}

export interface ProfileFlameChart {
  children: ProfileFlameChart[],
  color: string
  cost: Partial<ProfilerCost>
  duration: number
  name: string
  start: number
  type: "task" | string
}


export type CallStackHoverData = { title: string, cost: Partial<ProfilerCost>}


export type StatBoardCost = StatsBase & {
  p_cpu?: number;
  p_wt?: number;
  p_mu?: number;
  p_pmu?: number;
}

export interface ProfilerSummary {
  overall_totals: StatBoardCost;
  slowest_function: { function: string; excl_wt: number; p_excl_wt: number } | null;
  memory_hotspot: { function: string; excl_mu: number; p_excl_mu: number } | null;
  most_called: { function: string; ct: number } | null;
}

export interface ProfilerComparisonFunction {
  function: string;
  [key: string]: string | number;
}

export interface ProfilerComparison {
  functions: ProfilerComparisonFunction[];
}
