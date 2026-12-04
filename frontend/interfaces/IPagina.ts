// Respuesta de las listas paginadas del backend.
export interface IPagina<T> {
  items: T[];
  total: number;
  pagina: number;
  porPagina: number;
  totalPaginas: number;
}
