// A value of a list or of a group of chips. No count: nobody counted it, so
// no number shows. hint: a quiet second text (who sends the field).
export type FieldOption = {
  value: string
  label?: string
  count?: number | null
  hint?: string
}

// sm: bars, panels, popovers (28 px); md: forms (36 px). Phones: 44 px both.
export type FieldSize = 'sm' | 'md'

export type ListStatus = 'ready' | 'loading' | 'error'

export const optionLabel = (o: FieldOption) => o.label ?? o.value

export const formatCount = (n: number) => n.toLocaleString('en-US')
