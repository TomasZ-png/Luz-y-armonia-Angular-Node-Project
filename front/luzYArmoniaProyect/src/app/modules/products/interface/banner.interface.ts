export interface Banner {
  id: number;
  imagen: string;
  titulo: string | null;
  subtitulo: string | null;
  textoBoton: string | null;
  /** Ruta interna de la tienda, por ejemplo /producto/5 */
  enlace: string | null;
  orden: number;
  activo: boolean;
  fechaCreacion?: string;
}
