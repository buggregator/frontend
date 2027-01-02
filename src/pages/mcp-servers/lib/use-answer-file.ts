import { ref } from 'vue'
import { useMcpApi } from '@/entities/mcp'
import { showToast } from '@/shared/lib/use-keyboard-nav'

/** All of an answer that is kept, as a file. */
export const useAnswerFile = () => {
  const api = useMcpApi()
  const isSaving = ref(false)

  const save = async (id: string) => {
    isSaving.value = true
    try {
      const url = URL.createObjectURL(await api.answer(id))
      Object.assign(document.createElement('a'), { href: url, download: `mcp-answer-${id}.txt` }).click()
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (e) {
      showToast(`Could not load the answer. ${e instanceof Error ? e.message : ''}`)
    } finally {
      isSaving.value = false
    }
  }
  return { isSaving, save }
}
