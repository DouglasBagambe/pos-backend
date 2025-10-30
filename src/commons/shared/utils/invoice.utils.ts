export function calculateMRC(capacity: number, ratePerMbps: number): number {
  return parseFloat((capacity * ratePerMbps).toFixed(2));
}

export function applyDiscount(amount: number, discountPercent: number): number {
  return parseFloat((amount * (1 - discountPercent / 100)).toFixed(2));
}
