namespace Backend.Dtos;

// Una página de una lista larga.
public record PaginaDto<T>(
    List<T> Items,
    int Total,
    int Pagina,
    int PorPagina,
    int TotalPaginas);
