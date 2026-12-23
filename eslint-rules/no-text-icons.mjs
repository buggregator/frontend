import { findCssIcons, findLabelSign, findLoneSign, findTextIcon } from './text-icons.mjs'

// Only text fits there: a tooltip, a name for screen readers.
const TEXT_ONLY_ATTRS = new Set(['title', 'aria-label', 'placeholder', 'alt'])

const isTag = (node, name) => node?.type === 'VElement' && node.rawName === name
const isValue = (node) => node?.type === 'VExpressionContainer'
const isTextOnlyAttr = (node) =>
  node.type === 'VAttribute' && TEXT_ONLY_ATTRS.has(node.directive ? node.key.argument?.name : node.key.name)

const hasAncestor = (node, test) => {
  for (let n = node.parent; n; n = n.parent) if (test(n)) return true
  return false
}

// `caps: ['↓']` of the shortcuts list: what is printed on the key.
const isKeyCaps = (node) => node.type === 'Property' && node.key.name === 'caps'

const ICON_NAME = /icon|glyph/i

// A string that is drawn as it is: `{{ open ? '−' : '+' }}`, `icon: '!'`,
// `const SEVERITY_ICON = { info: 'i' }`. Not `key === '?'` or `url + '?'`.
const isDrawn = (node) => {
  let child = node
  for (let n = node.parent; n; child = n, n = n.parent) {
    if (n.type === 'VExpressionContainer') {
      // «{{ total }}{{ more ? '+' : '' }}»: part of a number.
      const siblings = n.parent.children
      return n.parent.type === 'VElement' && !isValue(siblings[siblings.indexOf(n) - 1])
    }
    if (n.type === 'VariableDeclarator') return ICON_NAME.test(n.id.name)
    if (n.type === 'Property') {
      if (n.value !== child) return false
      if (ICON_NAME.test(n.key.name ?? n.key.value)) return true
    } else if (n.type === 'ConditionalExpression') {
      if (n.test === child) return false
    } else if (!['LogicalExpression', 'ObjectExpression', 'TSAsExpression', 'TSSatisfiesExpression'].includes(n.type)) {
      return false
    }
  }
  return false
}

const isAdded = (node) => node.parent.type === 'BinaryExpression' && node.parent.operator === '+'

/** Icons are SVG, drawn by IconSvg: no «→», «✕», «+ New» or emoji in their place. */
export default {
  meta: {
    type: 'suggestion',
    docs: { description: 'disallow text characters used as icons' },
    schema: [],
    messages: {
      icon: '«{{char}}» is a text character used as an icon. Use <IconSvg name="…" /> (src/shared/ui/icon-svg/icons.ts). If it really is text, disable this line with the reason.'
    }
  },
  create(context) {
    const { sourceCode } = context
    const report = (node, char) => char && context.report({ node, messageId: 'icon', data: { char } })

    const checkText = (node) => {
      if (hasAncestor(node, (n) => isTag(n, 'kbd'))) return
      const siblings = node.parent.children
      const at = siblings.indexOf(node)
      const [before, after] = [siblings[at - 1], siblings[at + 1]]
      // «{{ w }} × {{ h }}», «{{ hits }}×», «×{{ count }}»: part of a number.
      let text = node.value
      if (isValue(before) && isValue(after)) text = text.replace(/^\s*×\s*$/, '')
      if (isValue(before)) text = text.replace(/^×/, '')
      if (isValue(after)) text = text.replace(/×$/, '')
      const char = findTextIcon(text)
      if (char) return report(node, char)
      // <kbd>Ctrl</kbd>+<kbd>C</kbd>
      if (isTag(before, 'kbd') || isTag(after, 'kbd')) return
      // «{{ total }}+», «{{ a }} + more»: the sign belongs to the value.
      if (!isValue(before)) report(node, findLabelSign(text) ?? (isValue(after) ? undefined : findLoneSign(text)))
    }

    const checkString = (node, text, isStart = true) => {
      if (hasAncestor(node, (n) => isTextOnlyAttr(n) || isKeyCaps(n))) return
      report(
        node,
        findTextIcon(text) ?? (isStart ? findLabelSign(text) : undefined) ?? (isDrawn(node) ? findLoneSign(text) : undefined)
      )
    }

    const strings = {
      Literal: (node) => {
        if (typeof node.value !== 'string') return
        // `'×' + count`, `a + ' + b'`: part of a longer text.
        if (isAdded(node)) checkString(node, node.value.replace(/^\s*×|×\s*$/g, ''), false)
        else checkString(node, node.value)
      },
      // `${label} ×${count}`, `${w} × ${h}`: a multiplier.
      TemplateElement: (node) => {
        const isStart = node.parent.quasis[0] === node
        const text = node.value.cooked
        checkString(node, node.tail ? text : text.replace(isStart ? /×$/ : /×\s?$/, ''), isStart)
      }
    }

    const checkStyles = () => {
      for (const block of sourceCode.text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) {
        const start = block.index + block[0].indexOf('>') + 1
        for (const { index, char } of findCssIcons(block[1])) {
          context.report({ loc: sourceCode.getLocFromIndex(start + index), messageId: 'icon', data: { char } })
        }
      }
    }

    const script = { ...strings, 'Program:exit': () => context.filename.endsWith('.vue') && checkStyles() }
    const template = {
      ...strings,
      VText: checkText,
      VLiteral: (node) => !isTextOnlyAttr(node.parent) && report(node, findTextIcon(node.value) ?? findLabelSign(node.value))
    }
    return sourceCode.parserServices.defineTemplateBodyVisitor?.(template, script) ?? script
  }
}
