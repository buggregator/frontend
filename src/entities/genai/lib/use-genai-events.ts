import { onLiveNotice } from '@/shared/lib/live-notice'

// Calls back after the server stored calls to models: an agent makes several a
// second, and the notice names only the project.
export const onGenAIStored = (callback: () => void, project?: () => string | undefined) =>
  onLiveNotice(['genai.stored'], callback, project)
