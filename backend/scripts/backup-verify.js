// Restore verification ONLY, into a new disposable loopback database. Never runs the app/workers.
const fs = require('node:fs/promises'), crypto = require('node:crypto')
const { MongoClient, BSON } = require('mongoose').mongo
const { decrypt } = require('../utils/backupEncryption')
const { EJSON } = BSON
const digest = documents => crypto.createHash('sha256').update(documents.map(d => EJSON.stringify(d, { relaxed: false })).sort().join('\n')).digest('hex')
async function main() {
  const args = process.argv.slice(2), get = flag => args[args.indexOf(flag) + 1]
  if (!['--archive', '--key-file', '--uri'].every(flag => args.includes(flag))) throw new Error('Required: --archive FILE.ejson.enc --key-file KEY --uri mongodb://127.0.0.1:PORT')
  const uri = get('--uri')
  if (!/^mongodb:\/\/127\.0\.0\.1:\d+\/?$/.test(uri)) throw new Error('Only a plain IPv4 loopback URI is permitted')
  const archive = get('--archive'), temporary = archive + '.' + crypto.randomUUID() + '.verify'
  const key = await fs.readFile(get('--key-file'))
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 })
  const name = 'handart_restore_verify_' + crypto.randomBytes(12).toString('hex')
  let created = false
  try {
    await decrypt(archive, temporary, key)
    const snapshot = EJSON.parse(await fs.readFile(temporary, 'utf8'), { relaxed: false })
    if (snapshot.format !== 'handart-ejson-snapshot-v1' || !Array.isArray(snapshot.collections)) throw new Error('Unsupported archive')
    await client.connect()
    const db = client.db(name)
    if ((await db.listCollections().toArray()).length) throw new Error('Verification database already exists')
    for (const collection of snapshot.collections) {
      if (typeof collection.name !== 'string' || collection.name.startsWith('system.') || !Array.isArray(collection.documents)) throw new Error('Invalid collection')
      await db.createCollection(collection.name); created = true
      const target = db.collection(collection.name)
      if (collection.documents.length) await target.insertMany(collection.documents)
      for (const index of collection.indexes.filter(i => i.name !== '_id_')) {
        const { key: keys, v, ns, ...options } = index
        // Index metadata uses ordinary JS numbers; BSON values belong in documents.
        await target.createIndex(EJSON.parse(EJSON.stringify(keys)), EJSON.parse(EJSON.stringify(options)))
      }
      const restored = await target.find({}, { promoteValues: false }).toArray()
      if (digest(collection.documents) !== digest(restored)) throw new Error('Restored document hash mismatch')
      const normalize = indexes => indexes.map(({ v, ns, ...rest }) => EJSON.stringify(EJSON.parse(EJSON.stringify(rest)))).sort()
      if (JSON.stringify(normalize(collection.indexes)) !== JSON.stringify(normalize(await target.listIndexes().toArray()))) throw new Error('Restored index mismatch')
    }
    const manifestPath = archive.replace(/\.ejson\.enc$/, '.manifest.json')
    if (manifestPath === archive) throw new Error('Unexpected archive filename')
    const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'))
    const hash = crypto.createHash('sha256').update(await fs.readFile(archive)).digest('hex')
    if (manifest.encryptedSha256 !== hash) throw new Error('Archive/manifest hash mismatch')
    manifest.databaseRestoreVerified = true
    manifest.restoreVerifiedAt = new Date().toISOString()
    await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2), { mode: 0o600 })
    console.log(`PASS: ${snapshot.collections.length} collections restored; all document hashes and indexes match. Temporary local database removed on exit.`)
  } finally {
    if (created) await client.db(name).dropDatabase()
    await client.close()
    key.fill(0)
    await fs.unlink(temporary).catch(() => {})
  }
}
main().catch(() => { console.error('Isolated restore verification failed. Check local MongoDB and archive format.'); process.exitCode = 1 })
