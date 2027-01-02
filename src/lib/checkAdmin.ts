export async function checkAdmin(token?: string) {
  if (!token) return false
  try {
    const response = await fetch('/api/admin/access/', {
      headers: { Authorization: 'Bearer ' + token },
      cache: 'no-store', signal: AbortSignal.timeout(7000)
    })
    return response.ok && (await response.json()).allowed === true
  } catch { return false }
}
