import { useLocalStorage } from '@vueuse/core'
import { LocalStorageKeys } from '@/shared/types'

// Of this browser: one place for the stream, its foot and the settings.
const follow = useLocalStorage(LocalStorageKeys.StreamFollow, false)
const wide = useLocalStorage(LocalStorageKeys.StreamWide, false)

/** `follow`: each new request opens by itself. `wide`: the list has the whole width. */
export const useStreamPrefs = () => ({ follow, wide })
