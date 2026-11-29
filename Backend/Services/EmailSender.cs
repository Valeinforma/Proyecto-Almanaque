using System.Net.Http.Headers;
using System.Net.Http.Json;
using MailKit.Net.Smtp;
using MailKit.Security;
using MimeKit;

namespace Backend.Services;

// Envío de emails transaccionales. Dos implementaciones; Program.cs
// elige una según la configuración:
//
// - SmtpEmailSender (preferida si `Email:Smtp:User` está cargado):
//   SMTP de Gmail con una "contraseña de aplicación". Entrega a
//   CUALQUIER destinatario, sin dominio propio.
// - ResendEmailSender: API de Resend. Con el remitente de prueba
//   `onboarding@resend.dev` SOLO entrega al dueño de la cuenta de
//   Resend; para otros destinatarios hace falta un dominio verificado.
//
// Si ninguna está configurada (desarrollo), el correo NO se envía:
// el controller escribe el link en el log para poder probar el flujo.
public interface IEmailSender
{
    // true si hay credenciales para enviar de verdad.
    bool Configurado { get; }

    Task EnviarAsync(
        string destinatario,
        string asunto,
        string html,
        CancellationToken ct = default);
}

public class SmtpEmailSender(
    IConfiguration config,
    ILogger<SmtpEmailSender> logger) : IEmailSender
{
    private readonly string _host = config["Email:Smtp:Host"] is { Length: > 0 } h ? h : "smtp.gmail.com";
    private readonly int _puerto = int.TryParse(config["Email:Smtp:Port"], out var p) ? p : 587;
    private readonly string _usuario = config["Email:Smtp:User"] ?? "";
    // Gmail muestra la contraseña de aplicación en grupos con espacios.
    private readonly string _password = (config["Email:Smtp:Password"] ?? "").Replace(" ", "");
    private readonly string? _remitente = config["Email:From"];

    public bool Configurado =>
        !string.IsNullOrWhiteSpace(_usuario) && !string.IsNullOrWhiteSpace(_password);

    public async Task EnviarAsync(
        string destinatario,
        string asunto,
        string html,
        CancellationToken ct = default)
    {
        if (!Configurado)
        {
            logger.LogWarning(
                "Email:Smtp sin usuario/contraseña. No se envió el correo a {Destinatario}.",
                destinatario);
            return;
        }

        // Gmail reescribe el From si no es la propia cuenta: usamos el
        // nombre de Email:From pero SIEMPRE con la dirección autenticada.
        var nombre = "TechFix";
        if (!string.IsNullOrWhiteSpace(_remitente) &&
            MailboxAddress.TryParse(_remitente, out var desdeConfig) &&
            !string.IsNullOrWhiteSpace(desdeConfig.Name))
        {
            nombre = desdeConfig.Name;
        }

        var mensaje = new MimeMessage();
        mensaje.From.Add(new MailboxAddress(nombre, _usuario));
        mensaje.To.Add(MailboxAddress.Parse(destinatario));
        mensaje.Subject = asunto;
        mensaje.Body = new BodyBuilder { HtmlBody = html }.ToMessageBody();

        using var smtp = new SmtpClient { Timeout = 20_000 };
        var seguridad = _puerto == 465
            ? SecureSocketOptions.SslOnConnect
            : SecureSocketOptions.StartTls;

        await smtp.ConnectAsync(_host, _puerto, seguridad, ct);
        await smtp.AuthenticateAsync(_usuario, _password, ct);
        // MailKit 5: el envío recibe un ISendRequest.
        await smtp.SendAsync(new MailKit.SendRequest(mensaje), ct);
        await smtp.DisconnectAsync(true, ct);

        logger.LogInformation("Email enviado por SMTP a {Destinatario}.", destinatario);
    }
}

public class ResendEmailSender(
    HttpClient http,
    IConfiguration config,
    ILogger<ResendEmailSender> logger) : IEmailSender
{
    private readonly string _apiKey = config["Email:ApiKey"] ?? "";
    private readonly string _remitente =
        config["Email:From"] ?? "TechFix <no-reply@techfix.local>";

    public bool Configurado => !string.IsNullOrWhiteSpace(_apiKey);

    public async Task EnviarAsync(
        string destinatario,
        string asunto,
        string html,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(_apiKey))
        {
            // El link lo loguea AuthController; acá solo avisamos.
            logger.LogWarning(
                "Email:ApiKey no configurada. No se envió el correo a {Destinatario}.",
                destinatario);
            return;
        }

        using var pedido = new HttpRequestMessage(
            HttpMethod.Post, "https://api.resend.com/emails");

        pedido.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _apiKey);
        pedido.Content = JsonContent.Create(new
        {
            from = _remitente,
            to = new[] { destinatario },
            subject = asunto,
            html
        });

        using var respuesta = await http.SendAsync(pedido, ct);

        if (!respuesta.IsSuccessStatusCode)
        {
            var cuerpo = await respuesta.Content.ReadAsStringAsync(ct);
            // Se lanza para que el controller lo registre como fallo
            // (antes solo quedaba un log y parecía enviado).
            throw new InvalidOperationException(
                $"Resend rechazó el correo ({(int)respuesta.StatusCode}): {cuerpo}");
        }
    }
}
