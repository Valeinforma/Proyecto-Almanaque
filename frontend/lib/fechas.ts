// Hoy en hora local, con el formato de <input type="date"> (AAAA-MM-DD).
export function hoyISO(): string {
  return new Date().toLocaleDateString('en-CA');
}
