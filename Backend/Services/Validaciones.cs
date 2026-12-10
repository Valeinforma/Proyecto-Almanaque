using System.Text.RegularExpressions;

namespace Backend.Services;

// Normalización y validación del lado del servidor, compartida por los ABM.
// El type="email" del navegador se saltea llamando a la API: la regla vive acá.
public static partial class Validaciones
{
    public const string MensajeEmail = "El email no es válido (ejemplo: nombre@dominio.com)";

    public const string MensajeTelefono =
        "El teléfono solo admite números, espacios y guiones, y debe tener entre 7 y 15 dígitos";

    [GeneratedRegex(@"^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[^\s@.]{2,}$")]
    private static partial Regex FormatoEmail();

    // Sin espacios sobrantes; vacío o solo espacios pasa a null.
    public static string? Limpiar(string? texto)
        => string.IsNullOrWhiteSpace(texto) ? null : texto.Trim();

    // Email opcional en minúsculas. Devuelve false si el formato es inválido.
    public static bool Email(string? texto, out string? email)
    {
        email = Limpiar(texto)?.ToLowerInvariant();
        return email is null || FormatoEmail().IsMatch(email);
    }

    // Teléfono opcional: se guarda solo con dígitos.
    public static bool Telefono(string? texto, out string? telefono)
    {
        var limpio = Limpiar(texto);
        telefono = null;

        if (limpio is null)
            return true;

        if (!limpio.All(c => char.IsAsciiDigit(c) || c is ' ' or '-'))
            return false;

        var digitos = new string(limpio.Where(char.IsAsciiDigit).ToArray());

        if (digitos.Length is < 7 or > 15)
            return false;

        telefono = digitos;
        return true;
    }
}
