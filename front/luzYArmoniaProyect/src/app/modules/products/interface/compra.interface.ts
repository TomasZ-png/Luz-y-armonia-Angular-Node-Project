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
  subtotal?: number,
  costoEnvio?: number | null,
  tipoEnvio?: string | null,
  estadoEnvio?: string | null,
  direccionEnvio?: string | null,
  telefonoEnvio?: string | null,
  empresaEnvio?: string | null,
  numeroSeguimiento?: string | null,
  notaEnvio?: string | null,
  fechaDespacho?: string | null,
  fechaRetiro?: string | null,
  datosRetiro?: { direccion: string | null, horario: string | null, instrucciones: string | null } | null,
  feria?: { id: number, nombre: string, direccion: string, localidad: string | null, horario: string | null } | null,
  productos?: CompraProducto[]
}
