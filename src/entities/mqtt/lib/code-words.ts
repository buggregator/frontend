// The codes of the protocol in words. 5.0 has one table for all its answers;
// 3.1.1 has codes only for the sign-in (1 to 5) and one for a refused
// subscription (0x80).

type Word = { text: string; help?: string }

const PASSWORD: Word = {
  text: 'Bad user name or password',
  help: 'Compare the login and the password of the app with the settings of the broker.'
}
const NOT_ALLOWED = 'Not authorized'
const SERVER: Word = { text: 'Server unavailable', help: 'The broker runs, but takes nobody now.' }
const VERSION: Word = {
  text: 'Unsupported protocol version',
  help: 'The broker does not speak this version of MQTT. Choose another one in the app.'
}
const NAME: Word = { text: 'Client name not accepted', help: 'The broker does not take this client name. Choose another one in the app.' }

const SIGN_IN_3: Record<number, Word> = {
  1: VERSION,
  2: NAME,
  3: SERVER,
  4: PASSWORD,
  5: {
    text: NOT_ALLOWED,
    help: 'The broker lets in only those it knows. Compare the login and the password of the app with the settings of the broker.'
  }
}

const CODES: Record<number, Word> = {
  0x10: { text: 'Nobody listens to this topic' },
  0x11: { text: 'There was no such subscription' },
  0x80: { text: 'Refused, no reason given' },
  0x81: { text: 'Malformed packet', help: 'The broker could not read what the app sent.' },
  0x82: { text: 'Protocol error', help: 'The app did something MQTT does not allow at that moment.' },
  0x83: { text: 'The broker does not take this', help: 'The packet is correct, but this broker does not accept it.' },
  0x84: VERSION,
  0x85: NAME,
  0x86: PASSWORD,
  0x87: { text: NOT_ALLOWED, help: 'The rights of every login are set on the broker.' },
  0x88: SERVER,
  0x89: { text: 'Server busy', help: 'The broker has too much to do. Try again later.' },
  0x8a: { text: 'Banned', help: 'The broker has this client on its list of the banned.' },
  0x8b: { text: 'Server shutting down', help: 'The broker was being stopped.' },
  0x8c: { text: 'Bad authentication method', help: 'The broker does not know this way to sign in.' },
  0x8d: { text: 'Keep alive timeout', help: 'The app was silent for longer than it had promised.' },
  0x8e: {
    text: 'Session taken over',
    help: 'Another connection came with the same client name, and a broker keeps only one. Give every app a name of its own.'
  },
  0x8f: { text: 'Topic filter not accepted' },
  0x90: { text: 'Topic name not accepted' },
  0x91: { text: 'Packet number already in use' },
  0x92: { text: 'Packet number not found' },
  0x93: { text: 'Too many messages without an answer' },
  0x94: { text: 'Topic alias not valid' },
  0x95: { text: 'Packet too large', help: 'The broker has a limit for the size of a message.' },
  0x96: { text: 'Messages come too often', help: 'The broker has a limit for the number of messages.' },
  0x97: { text: 'Quota exceeded', help: 'A limit of the broker is used up.' },
  0x98: { text: 'Closed by an administrator' },
  0x99: { text: 'Content does not have the promised format' },
  0x9a: { text: 'Retained messages are not supported' },
  0x9b: { text: 'This QoS is not supported' },
  0x9c: { text: 'Use another server', help: 'The broker sent the app to another address, past Buggregator.' },
  0x9d: { text: 'Server moved', help: 'The broker sent the app to another address, past Buggregator.' },
  0x9e: { text: 'Shared subscriptions are not supported' },
  0x9f: { text: 'Connects too often', help: 'The broker has a limit for the number of new connections.' },
  0xa0: { text: 'Maximum connect time', help: 'The broker allows a connection only for a certain time.' },
  0xa1: { text: 'Subscription numbers are not supported' },
  0xa2: { text: 'Subscriptions with + and # are not supported' }
}

const wordOf = (code: number): Word => SIGN_IN_3[code] ?? CODES[code] ?? { text: 'Unknown code' }

/** «0x87»; the codes of a 3.1.1 sign-in are written as plain numbers. */
export const codeTag = (code: number) =>
  code in SIGN_IN_3 ? `code ${code}` : `0x${code.toString(16).toUpperCase().padStart(2, '0')}`
export const codeText = (code: number) => wordOf(code).text
/** What to do about it. A wrong password has the code «not authorized» too, when it comes at the sign-in. */
export const codeHelp = (code: number, isSignIn = false) => wordOf(isSignIn && code === 0x87 ? 5 : code).help ?? ''
