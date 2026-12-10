using System.Globalization;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Backend.Services;

// Importes en JSON: solo números, con hasta 2 decimales. Por defecto se
// aceptaría el texto "27.500" (o el número 27.500) y se guardaría $27,50
// cuando quien lo escribió quiso decir veintisiete mil quinientos.
public class MontoJsonConverter : JsonConverter<decimal>
{
    public const string Mensaje =
        "Monto inválido: envialo como número, sin separador de miles y con hasta 2 decimales (27500 o 27500.75)";

    public override decimal Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        if (reader.TokenType != JsonTokenType.Number)
            throw new JsonException(Mensaje);

        var texto = Encoding.UTF8.GetString(reader.ValueSpan);
        var punto = texto.IndexOf('.');

        if (texto.Contains('e') || texto.Contains('E')
            || (punto >= 0 && texto.Length - punto - 1 > 2)
            || !decimal.TryParse(texto, NumberStyles.Number, CultureInfo.InvariantCulture, out var valor))
            throw new JsonException(Mensaje);

        return valor;
    }

    public override void Write(Utf8JsonWriter writer, decimal value, JsonSerializerOptions options)
        => writer.WriteNumberValue(value);
}
