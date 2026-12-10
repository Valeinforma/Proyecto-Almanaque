using System.Globalization;

namespace Backend.Services;

public static class Formato
{
    // Separadores es-AR fijos: no dependen de la cultura del servidor.
    private static readonly NumberFormatInfo Argentina = new()
    {
        NumberDecimalSeparator = ",",
        NumberGroupSeparator = "."
    };

    public static string Pesos(decimal monto) => "$ " + monto.ToString("N2", Argentina);
}
