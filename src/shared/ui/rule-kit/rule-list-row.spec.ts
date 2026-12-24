import { compileString } from 'sass'
import { describe, expect, it } from 'vitest'

// RuleRow has a visually hidden word (position: absolute) for its delay. With
// no positioned ancestor inside the list it is laid out past the page: main
// gets a second scroll and the whole list leaves the screen.
describe('rule-list-row', () => {
  it('a row holds its visually hidden text', () => {
    const { css } = compileString(
      "@use 'src/shared/ui/rule-kit/rule-list-row' as *; @include rule-list-row('.rule-row');",
      { loadPaths: [process.cwd()] }
    )
    expect(css).toMatch(/\.rule-row \{[^}]*position: relative/)
  })
})
