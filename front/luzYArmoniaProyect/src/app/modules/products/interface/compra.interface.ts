import { Producto } from "./product.interface";
import { Aroma } from "./aroma.interface";

export interface CompraProducto{
  id: number,
  idVariante: number,
  cantidad: number,
  producto?: Producto,
  variante?: {
    id: number,
    precio: number,
    Aroma?: Aroma
  }
}

/**
 * Estados: CREADA, PENDIENTE_PAGO, PAGADA, CANCELADA, EXPIRADA,
 * PAGADA_SIN_STOCK y REVISAR_PAGO (los dos últimos los revisa el admin).
 */
export interface Compra{
  id: number,
  idUsuario?: number,
  fecha: Date,
  total: number,
  estado: string,
  paymentId?: string,
  productos?: CompraProducto[]
}
