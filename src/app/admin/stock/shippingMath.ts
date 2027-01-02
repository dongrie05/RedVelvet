export function readAmount(value: string) {
  const clean = value.trim().replace(',', '.')
  return /^\d{1,7}(\.\d{1,3})?$/.test(clean) ? Number(clean) : null
}

// NextExpress, condições de 11/11/2026. Apenas Portugal e Espanha.
export function packageInfo(weight: number, length: number, width: number, height: number) {
  if (![weight, length, width, height].every(x => Number.isFinite(x) && x > 0)) return null
  const volume = length * width * height / 6000
  return { volume, chargeable: Math.max(weight, volume), bulky: weight > 30 || Math.max(length, width, height) > 100 }
}

export function compareCosts(charged: number, quote: number, packing: number) {
  const cents = (x: number) => Math.round(x * 100)
  const total = cents(quote) + cents(packing)
  return { total: total / 100, gap: (cents(charged) - total) / 100 }
}
