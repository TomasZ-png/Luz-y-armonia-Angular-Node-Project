import { Variante } from "./variante.interface";

export interface ProductoCarrito {
  id: number,
  idCarrito: number,
  idVariante: number,
  cantidad: number,
  /** Variante (producto + aroma), con su Producto y Aroma incluidos. */
  VarianteProducto: Variante
}
