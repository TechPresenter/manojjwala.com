'use client'
import { ApiError, loadScript, publicPost } from './client'
import type { PayStart } from './types'

type RazorpayResult = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }
declare global { interface Window {
  Razorpay?: new (o: Record<string, unknown>) => { open: () => void; on: (e: string, f: (r: { error?: { description?: string } }) => void) => void }
  Cashfree?: (o: { mode: string }) => { checkout: (o: Record<string, unknown>) => Promise<{ error?: { message?: string }; paymentDetails?: unknown }> }
} }

/** Opens the gateway window and confirms the result with our server. Resolves true when the money is received. */
export async function pay(p: PayStart, about: string, siteName: string): Promise<boolean> {
  if (p.gateway === 'razorpay') {
    await loadScript('https://checkout.razorpay.com/v1/checkout.js')
    const result = await new Promise<RazorpayResult | null>((resolve) => {
      new window.Razorpay!({ key: p.key, order_id: p.order_id, amount: p.amount, currency: p.currency, name: siteName, description: about, prefill: { name: p.name, email: p.email, contact: p.phone ?? '' }, notes: { number: p.number }, theme: { color: '#00204C' }, handler: resolve, modal: { ondismiss: () => resolve(null) } }).open()
    })
    if (!result) return false
    return (await publicPost<{ status: string }>('/public/payments/verify', { gateway: 'razorpay', gateway_order_id: result.razorpay_order_id, payment_id: result.razorpay_payment_id, signature: result.razorpay_signature })).status === 'paid'
  }
  await loadScript('https://sdk.cashfree.com/js/v3/cashfree.js')
  const result = await window.Cashfree!({ mode: p.mode ?? 'sandbox' }).checkout({ paymentSessionId: p.payment_session_id, redirectTarget: '_modal' })
  if (result.error && !result.paymentDetails) return false
  const { status } = await publicPost<{ status: string }>('/public/payments/verify', { gateway: 'cashfree', gateway_order_id: p.order_id })
  if (status === 'paid') return true
  if (status === 'pending' || status === 'active') return false
  throw new ApiError('The payment was not completed.', 0)
}
