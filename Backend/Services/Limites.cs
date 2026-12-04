namespace Backend.Services;

public static class Limites
{
    // Las columnas de importe de la orden son numeric(10,2).
    public const int ImporteMaximo = 99_999_999;
    public const int TextoCorto = 1000;
    public const int TextoLargo = 2000;
    // Las notas de cada cambio de estado se acumulan en observaciones.
    public const int ObservacionesOrden = 10000;
    public const int StockMaximo = 1_000_000;
}
