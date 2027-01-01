import { computed, reactive, watch } from 'vue'
import { drawSchema, fieldText, fitsField, parseArgs, parseField, type ArgField, type ArgKind } from './schema-form'

type Args = Record<string, unknown>

// The arguments of one call: fields by the schema, or JSON. One value behind
// both, so nothing is lost on the way from one to the other; what a field
// cannot hold is JSON in its place, and what has no field is sent as it is.
export const createArgsEditor = (schema: () => unknown) => {
  const drawn = computed(() => drawSchema(schema()))
  const state = reactive({
    mode: 'form' as 'form' | 'json',
    value: {} as Args,
    json: '{}',
    // As typed, until the fields are filled anew.
    texts: {} as Record<string, string>,
    // Fields whose value is not of their kind.
    asJson: [] as string[],
    // The person tried to send: what is missing is said from then on.
    isTried: false
  })

  const kindOf = (field: ArgField): ArgKind => (state.asJson.includes(field.name) ? 'json' : field.kind)
  const textOf = (field: ArgField) => state.texts[field.name] ?? fieldText(kindOf(field), state.value[field.name])
  const wrongIn = (field: ArgField) => parseField(kindOf(field), textOf(field)).error
  const fields = computed(() =>
    (drawn.value.fields ?? []).map((field) => {
      const isMissing = state.isTried && field.isRequired && state.value[field.name] === undefined
      return { ...field, kind: kindOf(field), text: textOf(field), error: wrongIn(field) || (isMissing ? 'This one must be there.' : '') }
    })
  )
  const jsonError = computed(() => (state.mode === 'json' ? parseArgs(state.json).error : ''))
  // Sent too, though no field shows them.
  const others = computed(() => {
    const shown = drawn.value.fields?.map(({ name }) => name) ?? []
    return Object.keys(state.value).filter((name) => !shown.includes(name))
  })

  const fill = (value: Args) => {
    state.value = value
    state.texts = {}
    state.asJson = (drawn.value.fields ?? []).filter((f) => !fitsField(f, value[f.name])).map((f) => f.name)
  }
  const type = (field: ArgField, text: string) => {
    state.texts[field.name] = text
    const { value, error } = parseField(kindOf(field), text)
    if (error) return
    const rest = Object.entries(state.value).filter(([name]) => name !== field.name)
    state.value = Object.fromEntries(value === undefined ? rest : [...rest, [field.name, value]])
  }

  const setJson = (text: string) => {
    state.json = text
  }
  const toJson = () => {
    state.json = JSON.stringify(state.value, null, 2)
    state.mode = 'json'
  }
  /** To the other way of writing; not while there is something that cannot be read. */
  const switchTo = (mode: 'form' | 'json') => {
    if (mode === state.mode) return true
    if (mode === 'json') {
      if (fields.value.some(wrongIn)) return false
      toJson()
      return true
    }
    const { value } = parseArgs(state.json)
    if (!value || !drawn.value.fields) return false
    fill(value)
    state.mode = 'form'
    return true
  }
  /** What to send; null while something in it is wrong. */
  const read = (): Args | null => {
    state.isTried = true
    if (state.mode === 'json') return parseArgs(state.json).value
    return fields.value.some(({ error }) => error) ? null : state.value
  }

  // The list was read again with another schema: the value stays.
  watch(() => JSON.stringify(schema()), () => {
    if (state.mode === 'json') return
    if (drawn.value.fields) fill(state.value)
    else toJson()
  }, { immediate: true })

  return reactive({ state, drawn, fields, others, jsonError, type, setJson, switchTo, read })
}
export type ArgsEditor = ReturnType<typeof createArgsEditor>
