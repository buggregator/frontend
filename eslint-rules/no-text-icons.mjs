import { findCssIcons, findSignIcon, findTextIcon } from './text-icons.mjs'

// Only text fits there: a tooltip, a name for screen readers.
const TEXT_ONLY_ATTRS = new Set(['title', 'aria-label', 'placeholder', 'alt'])

const isTag = (node, name) => node?.type === 'VElement' && node.rawName === name
const isTextOnlyAttr = (node) =>
  node.type === 'VAttribute' && TEXT_ONLY_ATTRS.has(node.directive ? node.key.argument?.name : node.key.name)

const hasAncestor = (node, test) => {
  for (let n = node.parent; n; n = n.parent) if (test(n)) return true
  return false
}

// `caps: ['↓']` of the shortcuts list: what is printed on the key.
const isKeyCaps = (node) => node.type === 'Property' && node.key.name === 'caps'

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
      const beside = [siblings[at - 1], siblings[at + 1]]
      // «{{ hits }}×», «×{{ count }}», «{{ total }}+»: part of a number.
      const besideValue = beside.some((n) => n?.type === 'VExpressionContainer')
      const text = besideValue ? node.value.replace(/^×|×$/g, '') : node.value
      const char = findTextIcon(text)
      if (char) return report(node, char)
      // <kbd>Ctrl</kbd>+<kbd>C</kbd>
      if (!besideValue && !beside.some((n) => isTag(n, 'kbd'))) report(node, findSignIcon(text))
    }

    const checkString = (node, text) => {
      if (hasAncestor(node, (n) => isTextOnlyAttr(n) || isKeyCaps(n))) return
      report(node, findTextIcon(text))
    }

    const strings = {
      Literal: (node) => typeof node.value === 'string' && checkString(node, node.value),
      // `${label} ×${count}`: a multiplier.
      TemplateElement: (node) =>
        checkString(node, node.tail ? node.value.cooked : node.value.cooked.replace(/×$/, ''))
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
      VLiteral: (node) => !isTextOnlyAttr(node.parent) && report(node, findTextIcon(node.value))
    }
    return sourceCode.parserServices.defineTemplateBodyVisitor?.(template, script) ?? script
  }
}
