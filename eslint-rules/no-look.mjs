// What tells one look of the app from another (src/shared/stores/look).
const LOOK_NAMES = new Set(['useLookStore', 'LOOKS', 'LOOK_DEFAULT', 'LOOK_SKINS', 'LOOK_PREVIEWS'])
const LOOK_ATTR = /data-(?:skin|look)\b/
// `localStorage.getItem('look')`: the stored key, past the store.
const LOOK_KEY = 'look'
const STORAGE_CALLS = new Set(['getItem', 'setItem', 'removeItem', 'useStorage', 'useLocalStorage'])

const nameOf = (node) => (node.type === 'MemberExpression' ? node.property.name : node.name)
// `LocalStorageKeys.Look`, `html.dataset.skin`, `dataset['skin']`.
const isMember = (node, object, property) =>
  nameOf(node.object) === object && (node.computed ? node.property.value : node.property.name) === property

/**
 * Only src/app, the shells and the choice in Settings know the look. All else
 * is coloured by the skin's variables: with `if (look === …)` in a component
 * every feature would be built three times.
 */
export default {
  meta: {
    type: 'suggestion',
    docs: { description: 'disallow reading the look of the app outside src/app and the shells' },
    schema: [],
    messages: {
      look: '«{{what}}»: only src/app and the shells may know the look. Use a palette class or a role variable; what differs by layout belongs to the shell.'
    }
  },
  create(context) {
    const { sourceCode } = context
    const report = (node, what) => context.report({ node, messageId: 'look', data: { what } })
    const checkText = (node, text) => {
      const found = typeof text === 'string' && text.match(LOOK_ATTR)
      if (found) report(node, found[0])
    }

    const code = {
      ImportSpecifier: ({ imported }) => LOOK_NAMES.has(imported.name) && report(imported, imported.name),
      Identifier: (node) => {
        if (LOOK_NAMES.has(node.name) && node.parent.type !== 'ImportSpecifier') report(node, node.name)
      },
      MemberExpression: (node) => {
        if (isMember(node, 'LocalStorageKeys', 'Look')) report(node, 'LocalStorageKeys.Look')
        else if (isMember(node, 'dataset', 'skin')) report(node, 'dataset.skin')
      },
      CallExpression: (node) => {
        const [key] = node.arguments
        const isKey = key?.type === 'TemplateLiteral' ? key.quasis[0].value.cooked === LOOK_KEY && !key.expressions.length : key?.value === LOOK_KEY
        if (isKey && STORAGE_CALLS.has(nameOf(node.callee))) report(key, `${nameOf(node.callee)}('${LOOK_KEY}')`)
      },
      // `const { skin } = document.documentElement.dataset`
      VariableDeclarator: ({ id, init }) => {
        if (id.type !== 'ObjectPattern' || !init || nameOf(init) !== 'dataset') return
        const skin = id.properties.find((p) => p.type === 'Property' && (p.key.name ?? p.key.value) === 'skin')
        if (skin) report(skin, 'dataset.skin')
      },
      Literal: (node) => checkText(node, node.value),
      TemplateElement: (node) => checkText(node, node.value.cooked)
    }

    // `class="[[data-skin='brand']_&]:p-4"`, `:data-skin="x"`.
    const template = {
      ...code,
      VLiteral: (node) => checkText(node, node.value),
      VAttribute: (node) => checkText(node, node.directive ? node.key.argument?.name : node.key.name)
    }

    const checkStyles = () => {
      for (const block of sourceCode.text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) {
        const start = block.index + block[0].indexOf('>') + 1
        for (const { 0: what, index } of block[1].matchAll(new RegExp(LOOK_ATTR, 'g'))) {
          context.report({ loc: sourceCode.getLocFromIndex(start + index), messageId: 'look', data: { what } })
        }
      }
    }

    const script = { ...code, 'Program:exit': () => context.filename.endsWith('.vue') && checkStyles() }
    return sourceCode.parserServices.defineTemplateBodyVisitor?.(template, script) ?? script
  }
}
