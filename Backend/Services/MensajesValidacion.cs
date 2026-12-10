using Microsoft.AspNetCore.Mvc.ModelBinding;

namespace Backend.Services;

// Convierte los errores de validación en un mensaje en español. Los
// DTOs traen su propio ErrorMessage; acá se cubre lo que falla antes
// (JSON o parámetros con un valor que no entra en el tipo del campo).
public static class MensajesValidacion
{
    public static string Primero(ModelStateDictionary estado)
    {
        var conError = estado.Where(e => e.Value?.Errors.Count > 0).ToList();

        // Claves "$.campo": el JSON no se pudo convertir.
        if (conError.Any(e => e.Value!.Errors.Any(x => x.ErrorMessage == MontoJsonConverter.Mensaje)))
            return MontoJsonConverter.Mensaje;

        var json = conError.Select(e => e.Key).FirstOrDefault(k => k.StartsWith('$'));
        if (json is not null)
            return Generico(json.TrimStart('$', '.'));

        foreach (var (campo, entrada) in conError)
        {
            var mensaje = entrada!.Errors[0].ErrorMessage;

            // Los textos por defecto del framework vienen en inglés.
            if (string.IsNullOrWhiteSpace(mensaje)
                || mensaje.StartsWith("The ") || mensaje.StartsWith("A "))
                return Generico(campo);

            return mensaje;
        }

        return "Datos inválidos";
    }

    private static string Generico(string campo)
        => string.IsNullOrWhiteSpace(campo)
            ? "Datos inválidos"
            : $"Revisá el campo «{campo}»: el valor no es válido o es demasiado grande";
}
