// The first message from an app, as in the accepted page (#14591). Each of them was
// run against a server.

export type Language = 'php' | 'node' | 'python' | 'shell'

export const LANGUAGES: { value: Language; label: string }[] = [
  { value: 'php', label: 'PHP' },
  { value: 'node', label: 'Node.js' },
  { value: 'python', label: 'Python' },
  { value: 'shell', label: 'Terminal' }
]

type Sample = { title: string; language: string; code: string }

const SAMPLES: Record<Language, (host: string, port: number) => Sample> = {
  php: (host, port) => ({
    title: 'PHP, php-mqtt/client 3',
    language: 'php',
    code: `$mqtt = new \\PhpMqtt\\Client\\Mqtt5Client('${host}', ${port}, 'shop-backend');
$mqtt->connect();
$mqtt->publish('shop/orders/created', '{"number": 1042}', 1);
$mqtt->loop(true, true);
$mqtt->disconnect();`
  }),
  node: (host, port) => ({
    title: 'Node.js, mqtt',
    language: 'javascript',
    code: `import mqtt from 'mqtt';

const client = mqtt.connect('mqtt://${host}:${port}', { clientId: 'shop-backend' });
client.publish('shop/orders/created', '{"number": 1042}', { qos: 1 }, () => client.end());`
  }),
  python: (host, port) => ({
    title: 'Python, paho-mqtt',
    language: 'python',
    code: `import paho.mqtt.publish as publish

publish.single('shop/orders/created', '{"number": 1042}', qos=1,
               hostname='${host}', port=${port}, client_id='shop-backend')`
  }),
  shell: (host, port) => ({
    title: 'Terminal, mosquitto_pub',
    language: 'bash',
    code: `mosquitto_pub -h ${host} -p ${port} -i shop-backend \\
  -t shop/orders/created -q 1 -m '{"number": 1042}'`
  })
}

export const sampleOf = (language: Language, host: string, port: number) => SAMPLES[language](host, port)
