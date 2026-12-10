// Small-database, read-only snapshot backup. No service suspension or production restore.
require('dotenv').config({ quiet: true })
const fs = require('node:fs/promises'), path = require('node:path'), crypto = require('node:crypto')
const mongoose = require('mongoose')
const { encrypt, decrypt } = require('../utils/backupEncryption')
const { EJSON } = mongoose.mongo.BSON

async function main() {
  const args = process.argv.slice(2)
  const get = flag => args[args.indexOf(flag) + 1]
  if (!args.includes('--directory') || !args.includes('--key-file')) throw new Error('Supply --directory PRIVATE_DIRECTORY --key-file PRIVATE_KEY')
  const directory = path.resolve(get('--directory')), keyPath = path.resolve(get('--key-file'))
  const repo = path.resolve(__dirname, '../..').toLowerCase()
  for (const target of [directory, keyPath]) {
    if (target.toLowerCase() === repo || target.toLowerCase().startsWith(repo + path.sep)) throw new Error('Keep backups and keys outside the repository')
  }
  const key = await fs.readFile(keyPath)
  if (key.length !== 32) throw new Error('Expected a 32-byte backup key')
  await fs.mkdir(directory, { recursive: true, mode: 0o700 })
  const stem = path.join(directory, `handart-snapshot-${new Date().toISOString().replace(/[:.]/g, '-')}`)
  const plain = stem + '.ejson', verified = stem + '.verify', encrypted = plain + '.enc'
  try {
    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000, maxPoolSize: 2 })
    const db = mongoose.connection.db
    const metadata = (await db.listCollections({}, { nameOnly: false }).toArray()).filter(c => !c.name.startsWith('system.'))
    if (metadata.some(c => c.type !== 'collection' || Object.keys(c.options || {}).length)) throw new Error('Special collection options require a mongodump backup')
    const indexes = {}
    for (const c of metadata) indexes[c.name] = await db.collection(c.name).listIndexes().toArray()
    const session = await mongoose.startSession()
    let snapshot
    try {
      await session.withTransaction(async () => {
        snapshot = { format: 'handart-ejson-snapshot-v1', database: db.databaseName, createdAt: new Date(), collections: [] }
        let bytes = 0
        for (const c of metadata) {
          const documents = []
          // Preserve BSON numeric types in canonical Extended JSON.
          for await (const doc of db.collection(c.name).find({}, { session, promoteValues: false })) {
            bytes += Buffer.byteLength(EJSON.stringify(doc, { relaxed: false }))
            if (bytes > 32 * 1024 * 1024) throw new Error('Use mongodump for databases above this tool’s 32 MB limit')
            documents.push(doc)
          }
          snapshot.collections.push({ name: c.name, indexes: indexes[c.name], documents })
        }
      }, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' }, maxCommitTimeMS: 10000 })
    } finally { await session.endSession() }
    // DDL during export invalidates the backup rather than silently losing collections/indexes.
    const after = (await db.listCollections().toArray()).filter(c => !c.name.startsWith('system.'))
    if (JSON.stringify(metadata.map(c => c.name).sort()) !== JSON.stringify(after.map(c => c.name).sort())) throw new Error('Collections changed; retry backup')
    for (const c of after) if (EJSON.stringify(await db.collection(c.name).listIndexes().toArray()) !== EJSON.stringify(indexes[c.name])) throw new Error('Indexes changed; retry backup')
    const content = EJSON.stringify(snapshot, { relaxed: false })
    await fs.writeFile(plain, content, { flag: 'wx', mode: 0o600 })
    await encrypt(plain, encrypted, key)
    await decrypt(encrypted, verified, key)
    if (content !== await fs.readFile(verified, 'utf8')) throw new Error('Encryption verification failed')
    const manifest = { createdAt: new Date().toISOString(), format: snapshot.format, database: snapshot.database,
      collections: snapshot.collections.map(c => ({ name: c.name, count: c.documents.length })),
      encryptedSha256: crypto.createHash('sha256').update(await fs.readFile(encrypted)).digest('hex'),
      snapshotRead: true, encryptionRoundTripVerified: true, databaseRestoreVerified: false, offDeviceCopy: false }
    await fs.writeFile(stem + '.manifest.json', JSON.stringify(manifest, null, 2), { flag: 'wx', mode: 0o600 })
    console.log(JSON.stringify({ backup: encrypted, collections: manifest.collections, databaseRestoreVerified: false }))
  } finally {
    key.fill(0)
    await fs.unlink(plain).catch(() => {})
    await fs.unlink(verified).catch(() => {})
    await mongoose.disconnect()
  }
}
main().catch(() => { console.error('Snapshot backup failed. Check private configuration, database access and tool limits.'); process.exitCode = 1 })
