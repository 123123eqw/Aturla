// @ts-nocheck
// Format price to Indonesian Rupiah format

export function formatPrice(amount: number): string {
  if (!amount || amount === 0) return 'Rp 0'
  return 'Rp ' + amount.toLocaleString('id-ID')
}
