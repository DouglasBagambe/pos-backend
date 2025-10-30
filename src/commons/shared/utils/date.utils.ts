export function isExpired(dateString: string): boolean {
  const expiryDate = new Date(dateString);
  const today = new Date();
  return expiryDate < today;
}

export function daysUntilExpiry(dateString: string): number {
  const expiry = new Date(dateString).getTime();
  const now = new Date().getTime();
  return Math.ceil((expiry - now) / (1000 * 60 * 60 * 24));
}
