using Backend.Data;
using Backend.Dtos;
using Backend.Models;
using Backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Backend.Controllers;

[ApiController]
[Route("api/equipos")]
[Authorize(Roles = "Admin,Tecnico,Recepcion")]
public class EquiposController(AppDbContext db) : ControllerBase
{
    // Misma lista que frontend/types/equipos.ts.
    private static readonly string[] Tipos =
    [
        "Smartphone", "Tablet", "Notebook", "PC de escritorio", "Consola",
        "Smartwatch", "Monitor", "Televisor", "Impresora", "Otro"
    ];

    // Devuelve el tipo tal como figura en la lista, o null si no está.
    private static string? TipoValido(string? tipo)
        => Tipos.FirstOrDefault(t => t.Equals(tipo?.Trim(), StringComparison.OrdinalIgnoreCase));

    private static string? ValidarDatos(string? tipo, string? marca, string? modelo)
    {
        if (TipoValido(tipo) is null)
            return $"Elegí el tipo de equipo: {string.Join(", ", Tipos)}";

        if (Validaciones.Limpiar(marca) is null)
            return "La marca es obligatoria";

        return Validaciones.Limpiar(modelo) is null ? "El modelo es obligatorio" : null;
    }

    // IMEI: 15 dígitos. Se aceptan espacios y guiones al tipearlo.
    private static string? NormalizarImei(string? imei)
        => string.IsNullOrWhiteSpace(imei)
            ? null
            : new string(imei.Where(c => c != ' ' && c != '-').ToArray());

    private static bool ImeiInvalido(string? imei)
        => imei is not null && (imei.Length != 15 || !imei.All(char.IsAsciiDigit));

    private const string MensajeImeiInvalido = "El IMEI debe tener 15 dígitos";

    private const string MensajeImeiRepetido = "Ese IMEI ya está cargado en otro equipo";

    // Mensaje que dice en qué equipo está el IMEI; null si está libre.
    private async Task<string?> ImeiRepetidoAsync(string? imei, int? equipoId = null)
    {
        if (imei is null)
            return null;

        var otro = await db.Equipos
            .AsNoTracking()
            .Where(e => e.Imei == imei && e.Id != equipoId)
            .Select(e => new
            {
                Equipo = ((e.Marca ?? "") + " " + (e.Modelo ?? "")).Trim(),
                Cliente = e.Cliente.Nombre + " " + e.Cliente.Apellido
            })
            .FirstOrDefaultAsync();

        if (otro is null)
            return null;

        var nombre = otro.Equipo.Length > 0 ? otro.Equipo : "un equipo";
        return $"Ese IMEI ya está cargado en {nombre} de {otro.Cliente}";
    }

    // El índice único frena también dos altas simultáneas.
    private static bool EsImeiDuplicado(DbUpdateException ex)
        => ex.InnerException is PostgresException
        {
            SqlState: PostgresErrorCodes.UniqueViolation,
            ConstraintName: "ix_equipos_imei"
        };

    [HttpGet]
    public async Task<IActionResult> Listar(
        [FromQuery] string? search,
        [FromQuery] int? clienteId,
        [FromQuery] int? pagina = null,
        [FromQuery] int porPagina = Paginacion.PorDefecto)
    {
        var query = db.Equipos.AsNoTracking().AsQueryable();

        if (clienteId.HasValue)
            query = query.Where(e => e.ClienteId == clienteId);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var termino = search.Trim().ToLower();
            query = query.Where(e =>
                (e.Tipo != null && e.Tipo.ToLower().Contains(termino)) ||
                (e.Marca != null && e.Marca.ToLower().Contains(termino)) ||
                (e.Modelo != null && e.Modelo.ToLower().Contains(termino)) ||
                (e.Imei != null && e.Imei.ToLower().Contains(termino)) ||
                (e.Cliente.Nombre + " " + e.Cliente.Apellido).ToLower().Contains(termino));
        }

        var ordenados = query
            .OrderByDescending(e => e.Id)
            .Select(e => new EquipoResponseDto(
                e.Id,
                e.ClienteId,
                e.Tipo,
                e.Marca,
                e.Modelo,
                e.Imei,
                e.Descripcion,
                e.Cliente.Nombre + " " + e.Cliente.Apellido,
                db.OrdenesServicio
                    .Where(o => o.EquipoId == e.Id)
                    .OrderByDescending(o => o.Id)
                    .Select(o => o.Estado.ToString())
                    .FirstOrDefault()));

        // Sin "pagina" se devuelve la lista completa (la usan los desplegables).
        if (pagina.HasValue)
            return Ok(await ordenados.PaginarAsync(pagina.Value, porPagina));

        var equipos = await ordenados.ToListAsync();

        return Ok(equipos);
    }

    // Marcas ya cargadas en equipos (sugerencias del formulario).
    [HttpGet("marcas")]
    public async Task<IActionResult> Marcas()
    {
        var marcas = await db.Equipos.AsNoTracking()
            .Where(e => e.Marca != null && e.Marca != "")
            .Select(e => e.Marca!.Trim())
            .Distinct()
            .OrderBy(m => m)
            .ToListAsync();

        return Ok(marcas);
    }

    // Modelos ya cargados para una marca (sin distinguir mayúsculas).
    // Sin marca devuelve todos los modelos.
    [HttpGet("modelos")]
    public async Task<IActionResult> Modelos([FromQuery] string? marca)
    {
        var query = db.Equipos.AsNoTracking()
            .Where(e => e.Modelo != null && e.Modelo != "");

        if (!string.IsNullOrWhiteSpace(marca))
        {
            var m = marca.Trim().ToLower();
            query = query.Where(e => e.Marca != null && e.Marca.ToLower() == m);
        }

        var modelos = await query
            .Select(e => e.Modelo!.Trim())
            .Distinct()
            .OrderBy(x => x)
            .ToListAsync();

        return Ok(modelos);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Obtener(int id)
    {
        var equipo = await db.Equipos
            .AsNoTracking()
            .Where(e => e.Id == id)
            .Select(e => new EquipoResponseDto(
                e.Id,
                e.ClienteId,
                e.Tipo,
                e.Marca,
                e.Modelo,
                e.Imei,
                e.Descripcion,
                e.Cliente.Nombre + " " + e.Cliente.Apellido,
                db.OrdenesServicio
                    .Where(o => o.EquipoId == e.Id)
                    .OrderByDescending(o => o.Id)
                    .Select(o => o.Estado.ToString())
                    .FirstOrDefault()))
            .FirstOrDefaultAsync();

        if (equipo is null)
            return NotFound(new { mensaje = "Equipo no encontrado" });

        return Ok(equipo);
    }

    [HttpPost]
    public async Task<IActionResult> Crear([FromBody] EquipoCreateDto request)
    {
        var clienteExiste = await db.Clientes.AnyAsync(c => c.Id == request.ClienteId);

        if (!clienteExiste)
            return BadRequest(new { mensaje = "El cliente indicado no existe" });

        var imei = NormalizarImei(request.Imei);

        if (ImeiInvalido(imei))
            return BadRequest(new { mensaje = MensajeImeiInvalido });

        if (ValidarDatos(request.Tipo, request.Marca, request.Modelo) is { } error)
            return BadRequest(new { mensaje = error });

        if (await ImeiRepetidoAsync(imei) is { } repetido)
            return Conflict(new { mensaje = repetido });

        var equipo = new Equipo
        {
            ClienteId = request.ClienteId,
            Tipo = TipoValido(request.Tipo),
            Marca = Validaciones.Limpiar(request.Marca),
            Modelo = Validaciones.Limpiar(request.Modelo),
            Imei = imei,
            Descripcion = Validaciones.Limpiar(request.Descripcion)
        };

        db.Equipos.Add(equipo);

        try
        {
            await db.SaveChangesAsync();
        }
        catch (DbUpdateException ex) when (EsImeiDuplicado(ex))
        {
            return Conflict(new { mensaje = MensajeImeiRepetido });
        }

        var response = new EquipoResponseDto(
            equipo.Id, equipo.ClienteId, equipo.Tipo, equipo.Marca, equipo.Modelo,
            equipo.Imei, equipo.Descripcion, "", null);

        return CreatedAtAction(nameof(Obtener), new { id = equipo.Id }, response);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Editar(int id, [FromBody] EquipoUpdateDto request)
    {
        var equipo = await db.Equipos.FindAsync(id);

        if (equipo is null)
            return NotFound(new { mensaje = "Equipo no encontrado" });

        var clienteExiste = await db.Clientes.AnyAsync(c => c.Id == request.ClienteId);

        if (!clienteExiste)
            return BadRequest(new { mensaje = "El cliente indicado no existe" });

        var imei = NormalizarImei(request.Imei);

        if (ImeiInvalido(imei))
            return BadRequest(new { mensaje = MensajeImeiInvalido });

        if (ValidarDatos(request.Tipo, request.Marca, request.Modelo) is { } error)
            return BadRequest(new { mensaje = error });

        if (await ImeiRepetidoAsync(imei, id) is { } repetido)
            return Conflict(new { mensaje = repetido });

        equipo.ClienteId = request.ClienteId;
        equipo.Tipo = TipoValido(request.Tipo);
        equipo.Marca = Validaciones.Limpiar(request.Marca);
        equipo.Modelo = Validaciones.Limpiar(request.Modelo);
        equipo.Imei = imei;
        equipo.Descripcion = Validaciones.Limpiar(request.Descripcion);

        try
        {
            await db.SaveChangesAsync();
        }
        catch (DbUpdateException ex) when (EsImeiDuplicado(ex))
        {
            return Conflict(new { mensaje = MensajeImeiRepetido });
        }

        return Ok(new { mensaje = "Equipo actualizado" });
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Eliminar(int id)
    {
        var equipo = await db.Equipos.FindAsync(id);

        if (equipo is null)
            return NotFound(new { mensaje = "Equipo no encontrado" });

        var tieneOrdenes = await db.OrdenesServicio.AnyAsync(o => o.EquipoId == id);

        if (tieneOrdenes)
            return Conflict(new { mensaje = "No se puede eliminar: el equipo tiene órdenes de servicio" });

        db.Equipos.Remove(equipo);
        await db.SaveChangesAsync();

        return Ok(new { mensaje = "Equipo eliminado" });
    }
}
