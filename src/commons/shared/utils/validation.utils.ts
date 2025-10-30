export function isValidTIN(tin: string): boolean {
  return /^[0-9]{9}$/.test(tin);
}
