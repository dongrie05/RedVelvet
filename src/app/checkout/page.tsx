import { checkoutAvailable } from '@/lib/checkoutAvailability'
import CheckoutClient, { Reservation } from './CheckoutClient'

export const dynamic = 'force-dynamic'

export default function CheckoutPage() {
  return checkoutAvailable() ? <CheckoutClient /> : <Reservation />
}
