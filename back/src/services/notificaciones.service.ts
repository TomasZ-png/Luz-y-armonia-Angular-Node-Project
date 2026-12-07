/**
 * Único punto por donde se avisa al cliente de lo que pasa con su pedido.
 * Hoy no manda nada (el cliente ve el estado en "Mis compras"); cuando se elija un servicio de mails
 * solo hay que implementar esta función.
 */
export type EventoPedido = 'ENVIO_ELEGIDO' | 'ENVIO_COTIZADO' | 'PEDIDO_DESPACHADO' | 'LISTO_PARA_RETIRAR' | 'PEDIDO_ENTREGADO';

export function avisarPedido(_evento: EventoPedido, _idCompra: number): void {
    // Pendiente: enviar mail al cliente.
}
