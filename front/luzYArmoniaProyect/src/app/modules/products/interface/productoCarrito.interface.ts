import { Producto } from "./product.interface";
import { Variante } from "./variante.interface";

export interface ProductoCarrito {
  id: number,
  idCarrito: number,
  idVariante: number,
  cantidad: number,
  Variante: Variante
}
