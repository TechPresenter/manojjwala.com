// After a build with NEXT_OUTPUT=standalone: puts the pictures, fonts, scripts and styles next to server.js, as Next.js leaves that to the hosting.
import { cpSync, existsSync } from 'node:fs'

const dist = process.env.NEXT_DIST_DIR || '.next', to = `${dist}/standalone`
if (existsSync(`${to}/server.js`)) {
  cpSync('public', `${to}/public`, { recursive: true })
  cpSync(`${dist}/static`, `${to}/${dist}/static`, { recursive: true })
  console.log('standalone: public and static files added')
}
