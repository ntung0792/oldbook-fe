import { createPublicKey, generateKeyPairSync } from 'node:crypto'
import { writeFileSync } from 'node:fs'

// Makes the key of the stand-in for Google: node e2e/google-key.ts
// The tests sign with the private part. The public part is printed, and the server reads it instead of Google's keys.
const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
writeFileSync(new URL('google-key.pem', import.meta.url), privateKey.export({ type: 'pkcs8', format: 'pem' }), {
  mode: 0o600,
})
const { n, e } = createPublicKey(privateKey).export({ format: 'jwk' })
console.log(JSON.stringify({ keys: [{ kty: 'RSA', alg: 'RS256', use: 'sig', kid: 'test', n, e }] }))
