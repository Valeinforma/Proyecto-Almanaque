using Backend.Dtos;
using Microsoft.EntityFrameworkCore;

namespace Backend.Services;

public static class Paginacion
{
    public const int PorDefecto = 8;
    private const int Maximo = 100;

    // Acota lo que pide el cliente: una página pasada del final
    // devuelve la última, para no responder listas vacías.
    public static (int Pagina, int PorPagina, int TotalPaginas, int Saltar) Calcular(
        int total, int pagina, int porPagina)
    {
        porPagina = Math.Clamp(porPagina, 1, Maximo);
        var totalPaginas = Math.Max(1, (int)Math.Ceiling(total / (double)porPagina));
        pagina = Math.Clamp(pagina, 1, totalPaginas);

        return (pagina, porPagina, totalPaginas, (pagina - 1) * porPagina);
    }

    // La consulta tiene que venir ordenada: trae solo la página pedida.
    public static async Task<PaginaDto<T>> PaginarAsync<T>(
        this IQueryable<T> consulta, int pagina, int porPagina)
    {
        var total = await consulta.CountAsync();
        var p = Calcular(total, pagina, porPagina);
        var items = await consulta.Skip(p.Saltar).Take(p.PorPagina).ToListAsync();

        return new PaginaDto<T>(items, total, p.Pagina, p.PorPagina, p.TotalPaginas);
    }
}
