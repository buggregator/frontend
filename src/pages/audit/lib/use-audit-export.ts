import { ref } from 'vue'
import { describeLoadError } from '@/shared/lib/io/request-result'
import { auditCsv } from './audit-csv'
import type { AuditEntry } from './use-audit-log'

const saveFile = (name: string, text: string) => {
  // The mark in front tells Excel that it is UTF-8.
  const url = URL.createObjectURL(new Blob([`\uFEFF${text}`], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

// «Save as CSV»: the whole log, asked from the server at the click.
export const useAuditExport = (fetchAll: () => Promise<AuditEntry[]>) => {
  const saving = ref(false)
  const saveError = ref('')

  const save = async () => {
    if (saving.value) return
    saving.value = true
    saveError.value = ''
    try {
      const day = new Date().toISOString().slice(0, 10)
      saveFile(`buggregator-audit-${day}.csv`, auditCsv(await fetchAll()))
    } catch (e) {
      saveError.value = describeLoadError(e)
    } finally {
      saving.value = false
    }
  }

  return { saving, saveError, save }
}
