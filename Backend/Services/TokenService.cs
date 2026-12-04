using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.WebUtilities;

namespace Backend.Services;

// Token de sesión firmado con HMAC-SHA256: "<datos>.<firma>", donde
// datos = "idUsuario:vencimientoUnix". El cliente no puede cambiar el
// id sin invalidar la firma. El rol y el estado activo NO van en el
// token: se leen de la base en cada request.
//
// Configuración:
//   Auth:Secreto      → clave de firma (en Render: Auth__Secreto).
//                       Sin ella se genera una al arrancar y las
//                       sesiones se cierran con cada reinicio.
//   Auth:HorasSesion  → duración del token (default 12).
public class TokenService
{
    private const int LargoMinimoSecreto = 32;

    private readonly byte[] _clave;
    private readonly TimeSpan _duracion;

    public TokenService(IConfiguration config, ILogger<TokenService> log)
    {
        var secreto = config["Auth:Secreto"];

        if (string.IsNullOrWhiteSpace(secreto) || secreto.Length < LargoMinimoSecreto)
        {
            log.LogWarning(
                "Auth:Secreto no está definido (o tiene menos de {Largo} caracteres): se usa una clave temporal y las sesiones se cierran al reiniciar.",
                LargoMinimoSecreto);
            _clave = RandomNumberGenerator.GetBytes(32);
        }
        else
        {
            _clave = Encoding.UTF8.GetBytes(secreto);
        }

        var horas = int.TryParse(config["Auth:HorasSesion"], out var h) && h > 0 ? h : 12;
        _duracion = TimeSpan.FromHours(horas);
    }

    public string Crear(int usuarioId)
    {
        var vence = DateTimeOffset.UtcNow.Add(_duracion).ToUnixTimeSeconds();
        var datos = Encoding.UTF8.GetBytes($"{usuarioId}:{vence}");

        return $"{WebEncoders.Base64UrlEncode(datos)}.{WebEncoders.Base64UrlEncode(Firmar(datos))}";
    }

    // Devuelve el id del usuario, o null si el token está mal formado,
    // la firma no coincide o ya venció.
    public int? Validar(string token)
    {
        var partes = token.Split('.');
        if (partes.Length != 2)
            return null;

        try
        {
            var datos = WebEncoders.Base64UrlDecode(partes[0]);
            var firma = WebEncoders.Base64UrlDecode(partes[1]);

            if (!CryptographicOperations.FixedTimeEquals(firma, Firmar(datos)))
                return null;

            var campos = Encoding.UTF8.GetString(datos).Split(':');

            if (campos.Length != 2
                || !int.TryParse(campos[0], out var usuarioId)
                || !long.TryParse(campos[1], out var vence)
                || DateTimeOffset.UtcNow.ToUnixTimeSeconds() >= vence)
            {
                return null;
            }

            return usuarioId;
        }
        catch (FormatException)
        {
            return null;
        }
    }

    private byte[] Firmar(byte[] datos) => HMACSHA256.HashData(_clave, datos);
}
