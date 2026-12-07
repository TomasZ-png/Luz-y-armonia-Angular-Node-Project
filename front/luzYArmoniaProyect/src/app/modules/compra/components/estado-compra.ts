/**
 * Texto, ícono y clase de chip (ver styles.css) de cada estado de compra.
 * (Antes "CREADA" se mostraba como "Pagado").
 */
export function estadoCompraVisual(estado: string): { texto: string, clase: string, icono: string } {
  switch (estado) {
    case 'PAGADA':
      return { texto: 'Pagado', clase: 'chip-exito', icono: 'check_circle' };
    case 'ESPERANDO_ENVIO':
      return { texto: 'Calculando tu envío', clase: 'chip-aviso', icono: 'local_shipping' };
    case 'CREADA':
    case 'PENDIENTE_PAGO':
      return { texto: 'Pago pendiente', clase: 'chip-aviso', icono: 'history_toggle_off' };
    case 'PAGADA_SIN_STOCK':
    case 'REVISAR_PAGO':
      return { texto: 'Pago recibido: lo estamos revisando y te vamos a contactar', clase: 'chip-aviso', icono: 'support_agent' };
    case 'CANCELADA':
      return { texto: 'Cancelada', clase: 'chip-error', icono: 'cancel' };
    case 'EXPIRADA':
      return { texto: 'Expirada', clase: 'chip-arena', icono: 'hourglass_disabled' };
    default:
      return { texto: estado, clase: 'chip-arena', icono: 'info' };
  }
}
