using Backend.Data;
using Backend.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.EntityFrameworkCore;
using Microsoft.OpenApi;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection")));

builder.Services.AddCors(options =>
{
    options.AddPolicy("Frontend", policy =>
    {
        policy.WithOrigins(
                "http://localhost:5173",
                "http://localhost:3000",
                //3001: puerto estable de desarrollo cuando el puerto3000
                // lo ocupa otro proyecto de la máquina (Electronic Store).
                "http://localhost:3001",
                // Frontend publicado en Render. El servicio se recreó con
                // otro nombre (render.yaml), así que se aceptan las dos
                // URLs: la nueva y la vieja, que sigue viva mientras no se
                // borre el servicio anterior. Si Render le agrega un sufijo
                // al slug nuevo, hay que corregir esta línea.
                "https://sistema-reparaciones.onrender.com",
                "https://proyecto-almanaque.onrender.com")
            .AllowAnyMethod()
            .AllowAnyHeader();
    });
});

builder.Services.AddSingleton<TokenService>();
builder.Services.AddSingleton<LimiteIntentos>();

// No anunciar el servidor en las respuestas.
builder.WebHost.ConfigureKestrel(o => o.AddServerHeader = false);

builder.Services.AddAuthentication(TokenAuthenticationHandler.SchemeName)
    .AddScheme<AuthenticationSchemeOptions, TokenAuthenticationHandler>(
        TokenAuthenticationHandler.SchemeName, null);

builder.Services.AddAuthorization();

builder.Services.AddScoped<AuthService>();

// Verificación de ID tokens de Firebase (login con Google) y envío
// de emails de recuperación (Resend). Ambos usan HttpClient tipado.
builder.Services.Configure<FirebaseOptions>(
    builder.Configuration.GetSection(FirebaseOptions.Seccion));
builder.Services.AddHttpClient<FirebaseAuthService>(cliente =>
{
    cliente.Timeout = TimeSpan.FromSeconds(15);
});

// Storage de Supabase (imágenes del catálogo): options desde la
// sección "Supabase" + HttpClient tipado para la Storage API.
builder.Services.Configure<SupabaseStorageOptions>(
    builder.Configuration.GetSection(SupabaseStorageOptions.Seccion));
builder.Services.AddHttpClient<SupabaseStorageService>(cliente =>
{
    cliente.Timeout = TimeSpan.FromSeconds(30);
});

builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        // Los enums viajan como texto; un número (ej. "tipo": 99) se rechaza.
        options.JsonSerializerOptions.Converters.Add(
            new System.Text.Json.Serialization.JsonStringEnumConverter(
                namingPolicy: null, allowIntegerValues: false));
        options.JsonSerializerOptions.Converters.Add(new MontoJsonConverter());
    })
    // Los errores de validación salen con el mismo shape { mensaje }
    // que usa el resto de la API (el front muestra ese texto).
    .ConfigureApiBehaviorOptions(options =>
    {
        options.InvalidModelStateResponseFactory = contexto =>
            new Microsoft.AspNetCore.Mvc.BadRequestObjectResult(
                new { mensaje = MensajesValidacion.Primero(contexto.ModelState) });
    });
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "API TechFix Manager",
        Description = "API para la gestión de clientes, equipos y órdenes de servicio. "
            + "Obtenga el token en POST /api/auth/login y envíelo en el header Authorization: Bearer <token>.",
        Version = "v1"
    });

    // Candadito "Authorize" de Swagger UI: se registra salvo que la
    // autenticación esté desactivada (Auth:Habilitada=false).
    if (TokenAuthenticationHandler.Habilitada(builder.Configuration))
    {
        options.AddSecurityDefinition(TokenAuthenticationHandler.SchemeName, new OpenApiSecurityScheme
        {
            Type = SecuritySchemeType.Http,
            Scheme = "bearer",
            Description = "Pegue el token que devuelve POST /api/auth/login.",
        });

        // Candado en cada operación protegida del esquema. El lambda recibe
        // el documento: la referencia al scheme solo se serializa si se le
        // pasa el hostDocument (si no, el JSON sale "security": [{}]).
        options.AddSecurityRequirement(document =>
        {
            var requisito = new OpenApiSecurityRequirement();
            requisito.Add(
                new OpenApiSecuritySchemeReference(TokenAuthenticationHandler.SchemeName, document),
                new List<string>());
            return requisito;
        });
    }
});

var app = builder.Build();

// Dejar la DB al día al arrancar. En Render no hay acceso a
// `dotnet ef database update`, así que el propio contenedor aplica las
// migraciones pendientes (es idempotente: si no hay nada, no hace nada).
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

    try
    {
        var pendientes = db.Database.GetPendingMigrations().ToList();

        if (pendientes.Count > 0)
        {
            app.Logger.LogInformation(
                "Aplicando migraciones pendientes: {Migraciones}",
                string.Join(", ", pendientes));
            db.Database.Migrate();
        }
    }
    catch (Exception ex)
    {
        // Si el usuario de la DB no tiene permisos de DDL, no tumbamos
        // la API: el resto de los endpoints siguen funcionando y el log
        // explica qué pasó.
        app.Logger.LogError(
            ex,
            "No se pudieron aplicar las migraciones de la base de datos.");
    }

    try
    {
        await CuentasIniciales.AsegurarAsync(db, app.Configuration, app.Logger);
    }
    catch (Exception ex)
    {
        app.Logger.LogError(ex, "No se pudieron revisar las contraseñas iniciales.");
    }
}

// Swagger visible también en producción (Render): la documentación
// interactiva de la API está en /swagger. Con Auth:Habilitada=false
// no hay candado "Authorize": la API responde sin header.
app.UseSwagger();
app.UseSwaggerUI();

// Cabeceras de seguridad en todas las respuestas.
app.Use(async (contexto, siguiente) =>
{
    var cabeceras = contexto.Response.Headers;
    cabeceras.XContentTypeOptions = "nosniff";
    cabeceras.XFrameOptions = "DENY";
    cabeceras["Referrer-Policy"] = "no-referrer";
    cabeceras.StrictTransportSecurity = "max-age=31536000";
    await siguiente();
});

app.UseCors("Frontend");

app.UseAuthentication();
app.UseAuthorization();

// Oculto de la documentación (Swagger): es solo el health check, pero
// aparecía como un grupo "Backend" con un solo endpoint. Sigue
// respondiendo igual en "/" (Render y /api/salud lo usan).
app.MapGet("/", () => Results.Ok(new { servicio = "API TechFix Manager", estado = "OK" }))
    .ExcludeFromDescription();

app.MapControllers();

app.Run();
