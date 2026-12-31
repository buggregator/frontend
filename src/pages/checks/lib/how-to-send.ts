// The ways to send the first run, with this server's address filled in.
export type Way = {
  id: string
  label: string
  title: string
  code: string
  hint: string
  // Words, not a command.
  isText?: boolean
  // Goes to the port of the plugin, else over HTTP.
  isPort?: boolean
  // The ready plugin that reads it.
  plugin: string
}

type Place = {
  host: string
  // Of the page itself: «https://bug.example.com», «http://127.0.0.1:8000».
  origin: string
  // Of the plugin `reports`.
  reportsPort: number
  // The port of a plugin is not open outside a container by itself.
  isContainer: boolean
}

// The example name in the address of a report.
const NAME = 'my-app'

const USUAL_PORTS: Record<string, string> = { http: '80', https: '443' }
export const originOf = (host: string, port: string, isHttps: boolean) => {
  const scheme = isHttps ? 'https' : 'http'
  return `${scheme}://${host}${port === USUAL_PORTS[scheme] ? '' : `:${port}`}`
}

export const waysToSend = ({ host, origin, reportsPort, isContainer }: Place): Way[] => {
  const reports = `${origin}/reports`
  const send = (file: string) => `curl --data-binary @${file} ${reports}/${NAME}`
  const named = `${NAME} is the name this check gets here: write that of your project.`
  const overPort = `--log-junit socket://${host}:${reportsPort}`
  return [
    {
      id: 'agent',
      label: 'AI agent',
      title: 'Say this to your AI agent',
      isText: true,
      plugin: 'reports',
      code: 'Make the test and linter runs of this project show up in Buggregator on this machine. Read over MCP how the reports plugin takes them. Add the commands for the tools this project already uses as local commands, not to phpunit.xml and not to CI: PHPUnit exits with an error when Buggregator is off. Then run them once and tell me what is red.',
      hint: 'The agent has to be connected to Buggregator over MCP.'
    },
    isContainer
      ? {
          id: 'phpunit',
          label: 'PHPUnit',
          title: 'Terminal',
          plugin: 'reports',
          code: `vendor/bin/phpunit --log-junit junit.xml; ${send('junit.xml')}`,
          hint: named
        }
      : {
          id: 'phpunit',
          label: 'PHPUnit',
          title: 'Terminal',
          plugin: 'reports',
          isPort: true,
          code: `vendor/bin/phpunit ${overPort}`,
          hint: 'Keep the option in the command, not in phpunit.xml: with Buggregator off, PHPUnit ends with an error even when every test passed.'
        },
    {
      id: 'phpstan',
      label: 'PHPStan',
      title: 'Terminal',
      plugin: 'reports',
      code: `vendor/bin/phpstan analyse src --no-progress --error-format=checkstyle | ${send('-')}`,
      hint: `${named} PHP_CodeSniffer goes the same way with --report=checkstyle.`
    },
    {
      id: 'eslint',
      label: 'ESLint',
      title: 'Terminal',
      plugin: 'eslint',
      code: `npx eslint -f json . | curl --json @- ${reports}/eslint`,
      hint: 'The address stays as it is, /reports/eslint.'
    },
    {
      id: 'file',
      label: 'A file',
      title: 'Terminal',
      plugin: 'reports',
      code: send('report.xml'),
      hint: `${named} For any tool that writes JUnit, Checkstyle XML or SARIF: save the report to a file and send it after the run.`
    }
  ]
}
