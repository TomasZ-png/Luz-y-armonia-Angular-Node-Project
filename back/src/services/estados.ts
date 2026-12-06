/**
 * Estados de productos y variantes.
 *  - DISPONIBLE: se puede comprar.
 *  - AGOTADO: visible, sin stock.
 *  - INACTIVO: desactivado por el admin (reemplaza a "eliminar"). No se muestra ni se puede comprar.
 */
export const ESTADO = {
    DISPONIBLE: 'DISPONIBLE',
    AGOTADO: 'AGOTADO',
    INACTIVO: 'INACTIVO',
} as const;

export function estadoVariante(stock: number, estadoActual?: string): string {
    if (estadoActual === ESTADO.INACTIVO) return ESTADO.INACTIVO;
    return stock > 0 ? ESTADO.DISPONIBLE : ESTADO.AGOTADO;
}

/** Una variante se puede vender si ni ella ni su producto están desactivados. */
export function varianteActiva(variante: { estado: string, Producto: { estadoProducto: string } }): boolean {
    return variante.estado !== ESTADO.INACTIVO && variante.Producto.estadoProducto !== ESTADO.INACTIVO;
}

/** Cantidad pedida por el cliente: entero entre 1 y 1000 (antes se aceptaban negativos y decimales). */
export function parsearCantidad(valor: any): number {
    const cantidad = Number(valor);
    if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 1000) {
        throw new Error('La cantidad debe ser un número entero mayor a 0.');
    }
    return cantidad;
}

/** El producto está disponible si alguna variante activa tiene stock. Si el admin lo desactivó, sigue inactivo. */
export function estadoProducto(variantes: { stock: number, estado: string }[], estadoActual?: string): string {
    if (estadoActual === ESTADO.INACTIVO) return ESTADO.INACTIVO;
    const tieneStock = variantes.some(v => v.estado !== ESTADO.INACTIVO && v.stock > 0);
    return tieneStock ? ESTADO.DISPONIBLE : ESTADO.AGOTADO;
}
