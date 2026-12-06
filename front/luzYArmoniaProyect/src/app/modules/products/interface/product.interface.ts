import { TipoProducto } from "./tipoProducto.interface"
import { Variante } from './variante.interface';

/** DISPONIBLE | AGOTADO | INACTIVO (desactivado por el admin) */
export type EstadoProducto = 'DISPONIBLE' | 'AGOTADO' | 'INACTIVO' | string;

export interface Producto {
  id?: number,
  nombre: string,
  descripcion: string,
  alto: number | null,
  ancho: number | null,
  mililitros: number | null,
  fechaCreacion: Date,
  estadoProducto: EstadoProducto,
  duracion: string,
  miniDescripcion: string,
  material: string,
  premium: boolean | null,
  idTipoProducto: number,
  Tipo_de_productos?: TipoProducto,
  puntuacionTotal: number,
  cantidadResenias: number,

  /** Una variante por aroma (cada una con su precio y stock). Así lo devuelve el backend. */
  VarianteProducto?: Variante[],

  ImagenProducto?: ImagenProducto[]
}

export interface ImagenProducto{
  id: number,
  url: string
}
