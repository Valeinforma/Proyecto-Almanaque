// Espejo de Backend/Services/Validaciones.cs: el backend es quien
// manda; acá solo se avisa antes de enviar.

export const MENSAJE_EMAIL = 'El email no es válido (ejemplo: nombre@dominio.com).';

export const MENSAJE_TELEFONO =
  'El teléfono solo admite números, espacios y guiones, y debe tener entre 7 y 15 dígitos.';

// Vacío es válido: son campos opcionales.
export function emailValido(texto: string): boolean {
  const email = texto.trim();
  return !email || /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[^\s@.]{2,}$/.test(email);
}

export function telefonoValido(texto: string): boolean {
  const telefono = texto.trim();
  if (!telefono) return true;
  if (!/^[\d -]+$/.test(telefono)) return false;
  const digitos = telefono.replace(/\D/g, '').length;
  return digitos >= 7 && digitos <= 15;
}
