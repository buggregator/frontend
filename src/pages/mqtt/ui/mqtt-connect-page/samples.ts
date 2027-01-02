// The first message from an app, as in the accepted page (#14591). Each of them was
// run against a server.

export type Language = 'php' | 'node' | 'python' | 'shell'

export const LANGUAGES: { value: Language; label: string }[] = [
  { value: 'php', label: 'PHP' },
  { value: 'node', label: 'Node.js' },
  { value: 'python', label: 'Python' },
  { value: 'shell', label: 'Terminal' }
]

const USER = 'app'
const PASSWORD = 'secret'

type Sample = { title: string; language: string; code: string }

// login: the broker asks for one; the words are those of the compose file.
type Broker = { host: string; port: number; login: boolean }

const SAMPLES: Record<Language, (broker: Broker) => Sample> = {
  php: ({ host, port, login }) => ({
    title: 'PHP, php-mqtt/client 3',
    language: 'php',
    code: `$mqtt = new \\PhpMqtt\\Client\\Mqtt5Client('${host}', ${port}, 'shop-backend');
$mqtt->connect(${login ? `(new \\PhpMqtt\\Client\\ConnectionSettings)
    ->setUsername('${USER}')->setPassword('${PASSWORD}')` : ''});
$mqtt->publish('shop/orders/created', '{"number": 1042}', 1);
$mqtt->loop(true, true);
$mqtt->disconnect();`
  }),
  node: ({ host, port, login }) => ({
    title: 'Node.js, mqtt',
    language: 'javascript',
    code: `import mqtt from 'mqtt';

const client = mqtt.connect('mqtt://${host}:${port}', { clientId: 'shop-backend'${login ? `, username: '${USER}', password: '${PASSWORD}'` : ''} });
client.publish('shop/orders/created', '{"number": 1042}', { qos: 1 }, () => client.end());`
  }),
  python: ({ host, port, login }) => ({
    title: 'Python, paho-mqtt',
    language: 'python',
    code: `import paho.mqtt.publish as publish

publish.single('shop/orders/created', '{"number": 1042}', qos=1,
               hostname='${host}', port=${port}, client_id='shop-backend'${login ? `,
               auth={'username': '${USER}', 'password': '${PASSWORD}'}` : ''})`
  }),
  shell: ({ host, port, login }) => ({
    title: 'Terminal, mosquitto_pub',
    language: 'bash',
    code: `mosquitto_pub -h ${host} -p ${port} -i shop-backend${login ? ` -u ${USER} -P ${PASSWORD}` : ''} \\
  -t shop/orders/created -q 1 -m '{"number": 1042}'`
  })
}

export const sampleOf = (language: Language, broker: Broker) => SAMPLES[language](broker)

/** The service for docker-compose.yml. No upstream: Buggregator is the broker itself. */
export const composeOf = ({ port, login, upstream }: { port: number; login?: boolean; upstream?: string }) => {
  const environment = [
    port !== 1883 && `MQTT_ADDR: ":${port}"`,
    login && `MQTT_USERNAME: ${USER}`,
    login && `MQTT_PASSWORD: ${PASSWORD}`,
    upstream && `MQTT_UPSTREAM: ${upstream}`
  ].filter(Boolean)
  return [
    'services:',
    '  buggregator:',
    '    image: ghcr.io/buggregator/server:latest',
    `    ports: ["8000:8000", "${port}:${port}"]`,
    ...(environment.length ? ['    environment:', ...environment.map((line) => `      ${line}`)] : [])
  ].join('\n')
}
