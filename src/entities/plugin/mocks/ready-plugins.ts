import type { ReadyPlugin } from '../types'

const ready = (name: string, comment: string[]): ReadyPlugin => ({
  name,
  title: comment[0],
  about: comment.map((line) => line.trim()).join('\n'),
  source: `${comment.map((line) => `-- ${line}`).join('\n')}\nreturn { api = 1 }\n`,
  added: false
})

export const readyPluginsMock: ReadyPlugin[] = [
  ready('reports', [
    'Reports of tests and linters, one card a run.',
    'Over HTTP, the last part of the path is a name of yours:',
    '  curl --data-binary @junit.xml http://127.0.0.1:8000/reports/shop',
    'Over the port, PHPUnit sends by itself:',
    '  vendor/bin/phpunit --log-junit socket://127.0.0.1:4010',
    'It exits with 1 when nobody listens there, so not in CI.'
  ]),
  ready('stripe', ['Stripe webhooks: https://docs.stripe.com/api/events'])
]
