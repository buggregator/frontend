// An `application/x-www-form-urlencoded` body.
export const isForm = (type: string | null) => !!type?.includes('x-www-form-urlencoded')

// Takes a lone «%» and a body cut inside a %-code as they are. A name that
// repeats has the list of its values, as the server has it in `post`.
export const formFields = (body: string): Record<string, string | string[]> => {
  const read = new URLSearchParams(body)
  return Object.fromEntries(
    [...new Set(read.keys())].map((name) => {
      const values = read.getAll(name)
      return [name, values.length > 1 ? values : values[0]]
    })
  )
}
