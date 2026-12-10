// Public endpoints only: no customer data, credentials, orders or email sends.
async function main() {
  for (const url of ['https://find-unique.vercel.app/', 'https://find-unique.vercel.app/api/health']) {
    let ok = false
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(60000), cache: 'no-store' })
        ok = response.ok && (!url.endsWith('/health') || (await response.json()).ok === true)
      } catch { ok = false }
      if (ok) break
      if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 10000))
    }
    console.log(`${ok ? 'PASS' : 'FAIL'} ${url}`)
    if (!ok) process.exitCode = 1
  }
}
main().catch(() => { console.error('Health check failed'); process.exitCode = 1 })
