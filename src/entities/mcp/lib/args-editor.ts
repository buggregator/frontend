import { computed, reactive, watch } from 'vue'
import { drawSchema, fieldText, fitsField, parseArgs, parseField, type ArgField, type ArgKind } from './schema-form'

type Args = Record<string, unknown>
// An argument may be called «constructor».
const own = (args: Args, name: string) => (Object.prototype.hasOwnProperty.call(args, name) ? args[name] : undefined)

// The arguments of one call: fields by the schema, or JSON. One value behind
// both, so nothing is lost on the way from one to the other; what a field
// cannot hold is JSON in its place, and what has no field is sent as it is.
// `start`: what it holds at first. `check`: what else is wrong with a value.
type Options = { start?: Args; check?: (value: unknown) => string }
export const createArgsEditor = (schema: () => unknown, { start = {}, check = () => '' }: Options = {}) => {
  const drawn = computed(() => drawSchema(schema()))
  const state = reactive({
    mode: 'form' as 'form' | 'json',
    value: start,
    json: '{}',
    // As typed, until the fields are filled anew.
    texts: new Map<string, string>(),
    // Fields whose value is not of their kind.
    asJson: [] as string[],
    // The person tried to send: what is missing is said from then on.
    isTried: false
  })

  const kindOf = (field: ArgField): ArgKind => (state.asJson.includes(field.name) ? 'json' : field.kind)
  const textOf = (field: ArgField) => state.texts.get(field.name) ?? fieldText(kindOf(field), own(state.value, field.name))
  const wrongIn = (field: ArgField) => parseField(kindOf(field), textOf(field)).error
  const fields = computed(() =>
    (drawn.value.fields ?? []).map((field) => {
      const isMissing = state.isTried && field.isRequired && own(state.value, field.name) === undefined
      return { ...field, kind: kindOf(field), text: textOf(field), error: wrongIn(field) || check(own(state.value, field.name)) || (isMissing ? 'This one must be there.' : '') }
    })
  )
  const jsonError = computed(() => {
    if (state.mode !== 'json') return ''
    const { value, error } = parseArgs(state.json)
    return error || check(value)
  })
  // Sent too, though no field shows them.
  const othersIn = (value: Args) => {
    const shown = drawn.value.fields?.map(({ name }) => name) ?? []
    return Object.keys(value).filter((name) => !shown.includes(name))
  }
  const others = computed(() => othersIn(state.value))
  // Wrong, and no field would show it.
  const isWrongUnseen = (value: Args) => othersIn(value).some((name) => check(own(value, name)))

  const fill = (value: Args) => {
    state.value = value
    state.texts.clear()
    state.asJson = (drawn.value.fields ?? []).filter((f) => !fitsField(f, own(value, f.name))).map((f) => f.name)
  }
  const type = (field: ArgField, text: string) => {
    state.texts.set(field.name, text)
    // What cannot be read has no value: never the one before it.
    const { value } = parseField(kindOf(field), text)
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
    if (!value || !drawn.value.fields || isWrongUnseen(value)) return false
    fill(value)
    state.mode = 'form'
    return true
  }
  /** What to send; null while something in it is wrong. */
  const read = (): Args | null => {
    state.isTried = true
    if (state.mode === 'json') return jsonError.value ? null : parseArgs(state.json).value
    return fields.value.some(({ error }) => error) ? null : state.value
  }

  // What is half typed and cannot be read yet.
  const unread = () =>
    [...state.texts].flatMap(([name, text]) => {
      const isJson = state.asJson.includes(name)
      return text.trim() && own(state.value, name) === undefined ? [{ name, text, isJson }] : []
    })
  // The list was read again with another schema: what was typed stays.
  watch(() => JSON.stringify(schema()), () => {
    if (state.mode === 'json') return
    const halves = unread()
    if (!drawn.value.fields) {
      toJson()
      // In its place as it was typed, so it is seen and not sent without it.
      const rows = halves.map(({ name, text }) => `  ${JSON.stringify(name)}: ${text}`)
      if (rows.length) state.json = `{\n${[...Object.entries(state.value).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`), ...rows].join(',\n')}\n}`
      return
    }
    fill(state.value)
    state.asJson.push(...halves.filter(({ isJson }) => isJson).map(({ name }) => name))
    halves.forEach(({ name, text }) => {
      const field = drawn.value.fields?.find((f) => f.name === name)
      if (field) type(field, text)
    })
    if (isWrongUnseen(state.value)) toJson()
  }, { immediate: true })

  return reactive({ state, drawn, fields, others, jsonError, type, setJson, switchTo, read })
}
export type ArgsEditor = ReturnType<typeof createArgsEditor>
