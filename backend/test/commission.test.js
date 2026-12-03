const { test } = require('node:test')
const assert = require('node:assert/strict')
const { splitAmount } = require('../utils/commission')

test('online and COD fees leave the agreed seller share without losing paise', () => {
  assert.deepEqual(splitAmount(50000, 'online'), { commissionPaise: 5000, sellerPaise: 45000 })
  assert.deepEqual(splitAmount(50000, 'cod'), { commissionPaise: 2500, sellerPaise: 47500 })
  for (const method of ['online', 'cod']) for (const amount of [100, 101, 105, 19999, 50000]) {
    const split = splitAmount(amount, method)
    assert.equal(split.commissionPaise + split.sellerPaise, amount)
    assert.ok(Number.isInteger(split.commissionPaise) && Number.isInteger(split.sellerPaise))
    assert.ok(Math.abs(split.commissionPaise - amount * (method === 'online' ? 0.1 : 0.05)) <= 0.5)
  }
  for (const invalid of [-1, NaN, Infinity, 1.5]) assert.throws(() => splitAmount(invalid, 'online'))
  assert.throws(() => splitAmount(100, 'unknown'))
})
