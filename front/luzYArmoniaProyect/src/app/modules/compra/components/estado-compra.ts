/** Texto, color e ícono de cada estado de compra (antes "CREADA" se mostraba como "Pagado"). */
export function estadoCompraVisual(estado: string): { texto: string, color: string, icono: string } {
  switch (estado) {
    case 'PAGADA':
      return { texto: 'Pagado', color: 'green', icono: 'check_circle' };
    case 'CREADA':
    case 'PENDIENTE_PAGO':
      return { texto: 'Pago pendiente', color: 'rgb(255, 174, 0)', icono: 'history_toggle_off' };
    case 'PAGADA_SIN_STOCK':
    case 'REVISAR_PAGO':
      return { texto: 'Pago recibido - lo estamos revisando, te vamos a contactar', color: 'rgb(255, 140, 0)', icono: 'support_agent' };
    case 'CANCELADA':
      return { texto: 'Cancelada', color: 'red', icono: 'cancel' };
    case 'EXPIRADA':
      return { texto: 'Expirada', color: 'rgb(114, 114, 114)', icono: 'hourglass_disabled' };
    default:
      return { texto: estado, color: 'rgb(114, 114, 114)', icono: 'info' };
  }
}
