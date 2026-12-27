import { spawn } from 'node:child_process'

const node = process.execPath
const vitePort = process.env.JGD_DEV_PORT || '5173'
const env = { ...process.env }
if (process.env.JGD_DEV_PORT) {
  env.APP_ORIGIN = process.env.APP_ORIGIN || `http://127.0.0.1:${vitePort}`
  env.GOOGLE_REDIRECT_URI = process.env.GOOGLE_REDIRECT_URI || `${env.APP_ORIGIN}/api/oauth/callback`
}
const children = [
  spawn(node, ['server/gmailBackend.mjs'], { stdio: 'inherit', env }),
  spawn(node, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', vitePort, '--strictPort'], { stdio: 'inherit', env }),
]
let stopping = false
function stop(code = 0) {
  if (stopping) return
  stopping = true
  for (const child of children) if (!child.killed) child.kill('SIGTERM')
  setTimeout(() => process.exit(code), 300)
}
for (const child of children) {
  child.on('error', error => { console.error(`A development service could not start: ${error.message}`); stop(1) })
  child.on('exit', code => { if (!stopping) stop(code || 0) })
}
process.on('SIGINT', () => stop(0))
process.on('SIGTERM', () => stop(0))
