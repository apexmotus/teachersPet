// Shared validators — safe to use on client and server.

export function normaliseEmail(email: string): string {
  return email.trim().toLowerCase()
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
}

/**
 * South African ID number: 13 digits, YYMMDD birth date, Luhn check digit.
 * https://en.wikipedia.org/wiki/South_African_identity_card#Identity_Number
 */
export function isValidSAId(id: string): boolean {
  if (!/^\d{13}$/.test(id)) return false

  const mm = parseInt(id.slice(2, 4), 10)
  const dd = parseInt(id.slice(4, 6), 10)
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return false

  let sum = 0
  for (let i = 0; i < 13; i++) {
    let digit = parseInt(id[12 - i], 10)
    if (i % 2 === 1) {
      digit *= 2
      if (digit > 9) digit -= 9
    }
    sum += digit
  }
  return sum % 10 === 0
}
