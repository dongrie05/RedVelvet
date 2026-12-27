import 'server-only'

export function checkoutAvailable() {
  const key = process.env.MOLLIE_API_KEY || ''
  if (process.env.VERCEL_ENV === 'production') {
    return key.startsWith('live_') && !!process.env.NEXT_PUBLIC_BUSINESS_LEGAL_NAME?.trim()
      && /^\d{9}$/.test(process.env.NEXT_PUBLIC_BUSINESS_NIF || '')
  }
  return key.startsWith('test_') && (process.env.NODE_ENV === 'development' || process.env.CHECKOUT_TEST_ENABLED === 'true')
}
