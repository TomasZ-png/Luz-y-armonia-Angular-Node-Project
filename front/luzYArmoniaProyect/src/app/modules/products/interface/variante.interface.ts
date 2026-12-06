import { Producto } from './product.interface';
import { Aroma } from './aroma.interface';
export interface Variante{
  id?: number;
  idAroma: number;
  precio: number;
  stock: number;

  idProducto?: number;
  Producto?: Producto;
  Aroma?: Aroma;
}
