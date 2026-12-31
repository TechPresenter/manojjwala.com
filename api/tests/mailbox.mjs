// A mail server that only collects what it is given.
import { createServer } from 'node:net'
export function mailbox(port, { user, pass, refuse, limit = Infinity } = {}) {
  const got = []
  const srv = createServer((s) => {
    let data = null, step = '', buf = '', who = ''
    s.on('error', () => {}); s.write('220 test\r\n')
    s.on('data', (d) => { buf += d; let i
      while ((i = buf.indexOf('\r\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 2)
        if (data !== null) { if (l === '.') { got.push({ to: who, raw: data.join('\r\n') }); data = null; s.write('250 ok\r\n') } else data.push(l.replace(/^\.\./, '.')); continue }
        if (step === 'user') { step = Buffer.from(l, 'base64') + '' === user ? 'pass' : 'bad'; s.write('334 UGFzc3dvcmQ6\r\n'); continue }
        if (step === 'pass' || step === 'bad') { const good = step === 'pass' && Buffer.from(l, 'base64') + '' === pass; step = ''; s.write(good ? '235 ok\r\n' : '535 Username and password not accepted\r\n'); continue }
        if (/^EHLO/.test(l)) s.write('250-test\r\n250 AUTH LOGIN\r\n'); else if (l === 'AUTH LOGIN') { step = 'user'; s.write('334 VXNlcm5hbWU6\r\n') }
        else if (/^MAIL/.test(l)) s.write('250 ok\r\n'); else if (/^RCPT/.test(l)) { who = l.match(/<(.*)>/)[1]; s.write(refuse?.test(who) ? '550 no such user\r\n' : got.length >= limit ? '451 daily limit reached\r\n' : '250 ok\r\n') } else if (l === 'DATA') { data = []; s.write('354 go\r\n') } else if (l === 'QUIT') { s.end('221 bye\r\n') } else s.write('500 ?\r\n') } })
  })
  return new Promise((r) => srv.listen(port, '127.0.0.1', () => r({ got, close: () => srv.close() })))
}
