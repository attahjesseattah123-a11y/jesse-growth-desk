import { AsyncEntry } from '@napi-rs/keyring'

if (!process.stdin.isTTY || !process.stdout.isTTY) {
  console.error('Run this command in a terminal so the client secret can be entered without echoing.')
  process.exit(1)
}

const entry = new AsyncEntry('Jesse Growth Desk Gmail', 'oauth-client-secret')
const secret = await new Promise((resolve, reject) => {
  let value = ''
  process.stdout.write('New Personal-mode OAuth Web client secret (input hidden): ')
  process.stdin.setRawMode(true)
  process.stdin.resume()
  process.stdin.on('data', chunk => {
    for (const byte of chunk) {
      if (byte === 3) { process.stdout.write('\nCanceled.\n'); process.stdin.setRawMode(false); reject(new Error('Canceled')); return }
      if (byte === 13 || byte === 10) { process.stdout.write('\n'); process.stdin.setRawMode(false); process.stdin.pause(); resolve(value); return }
      if (byte === 127 || byte === 8) value = value.slice(0, -1)
      else if (byte >= 32 && byte <= 126) value += String.fromCharCode(byte)
      if (value.length > 4096) { process.stdin.setRawMode(false); reject(new Error('The value is too long.')); return }
    }
  })
})

if (!secret.trim() || /^(your-|place-|replace-|change-me|todo)/i.test(secret.trim())) {
  console.error('A real client secret is required. No credential was saved.')
  process.exit(1)
}
try {
  await entry.setPassword(secret)
  const saved = await entry.getPassword()
  if (saved !== secret) throw new Error('Keychain read-back did not match.')
  console.log('OAuth client secret saved and read back from macOS Keychain. The secret was not written to a file.')
} catch (error) {
  console.error(`Could not store the client secret in macOS Keychain (${error.code || 'Keychain error'}). No success was reported.`)
  process.exitCode = 1
}
