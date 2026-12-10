using System.Collections.Concurrent;

namespace Backend.Services;

// Freno a la fuerza bruta en el login: 5 fallos seguidos con el mismo
// email lo bloquean 5 minutos. En memoria (una sola instancia de la API;
// un reinicio lo limpia). Se cuenta por email y no por IP porque los
// pedidos llegan a través del proxy del frontend.
public class LimiteIntentos
{
    private const int Maximo = 5;
    private static readonly TimeSpan Ventana = TimeSpan.FromMinutes(5);

    private readonly ConcurrentDictionary<string, (int Fallos, DateTime Vence)> intentos = new();

    private static string Clave(string email) => email.Trim().ToLowerInvariant();

    public bool Bloqueado(string email, out int minutos)
    {
        minutos = 0;

        if (!intentos.TryGetValue(Clave(email), out var e)
            || e.Fallos < Maximo || e.Vence <= DateTime.UtcNow)
            return false;

        minutos = (int)Math.Ceiling((e.Vence - DateTime.UtcNow).TotalMinutes);
        return true;
    }

    public void RegistrarFallo(string email)
    {
        var ahora = DateTime.UtcNow;

        // Para que probar emails al azar no haga crecer la memoria sin fin.
        if (intentos.Count > 1000)
            foreach (var par in intentos.Where(p => p.Value.Vence <= ahora))
                intentos.TryRemove(par.Key, out _);

        intentos.AddOrUpdate(
            Clave(email),
            _ => (1, ahora + Ventana),
            (_, e) => (e.Vence <= ahora ? 1 : e.Fallos + 1, ahora + Ventana));
    }

    public void Limpiar(string email) => intentos.TryRemove(Clave(email), out _);
}
