import type { ProxyRuleAction } from '../../types'

// Apart from the rules: a card of the feed needs only these words.
/** What the rule did, in the words of the dump page and the feed. */
export const RULE_ACTION_TEXT: Record<ProxyRuleAction, string> = {
  respond: 'answered',
  pass: 'passed on',
  reset: 'dropped',
  timeout: 'no answer'
}
