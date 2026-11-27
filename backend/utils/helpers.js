const isStr = (v) => typeof v === 'string'
const isId = (v) => typeof v === 'string' && /^[a-f\d]{24}$/i.test(v)
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

module.exports = { isStr, isId, escapeRegex }