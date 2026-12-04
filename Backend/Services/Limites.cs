namespace Backend.Services;

public static class Limites
{
    // Las columnas de importe de la orden son numeric(10,2).
    public const int ImporteMaximo = 99_999_999;
    public const int TextoCorto = 1000;
    public const int TextoLargo = 2000;
}
