import { Producto } from './product.interface';
import { Aroma } from './aroma.interface';

export interface Variante{
  id?: number;
  idAroma: number;
  precio: number;
  stock: number;
  /** DISPONIBLE | AGOTADO | INACTIVO */
  estado?: string;
  sku?: string;

  idProducto?: number;
  Producto?: Producto;
  Aroma?: Aroma;
}
