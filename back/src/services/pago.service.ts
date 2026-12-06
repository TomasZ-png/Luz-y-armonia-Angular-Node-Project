import axios from 'axios';
import { CompraRepository } from '../repository/compra.repository';

const MP_API_URL = 'https://api.mercadopago.com/checkout/preferences';

export class MercadoPagoService {

  constructor(private compraRepository: CompraRepository){}

  async crearPreferencia(compraId: number, idUsuario: number) {
    const compra = await this.compraRepository.getCompraById(compraId);

    // Solo el dueño de la compra puede generar el pago.
    if(!compra || compra.idUsuario !== idUsuario){
      throw new Error('La compra no existe');
    }

    if(!['CREADA', 'PENDIENTE_PAGO'].includes(compra.estado)){
      throw new Error('Esta compra ya no se puede pagar.');
    }

    const items = await this.compraRepository.getItemsOfCompraByCompraId(compraId);

    if (!items || items.length === 0) {
      throw new Error('La compra debe tener al menos un item');
    }

    // Si un precio cambió desde que se creó la compra, no se cobra un monto distinto al registrado.
    const totalActual = items.reduce((acc, item) => acc + item.VarianteProducto.precio * item.cantidad, 0);
    if(Math.abs(totalActual - compra.total) > 0.01){
      throw new Error('Los precios cambiaron desde que se generó la compra. Volvé a comprar el producto.');
    }

    const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:4200').split(',')[0].trim();
    const urlCompra = `${frontendUrl}/compra/procesar-comprar/${compra.id}`;

    const preference: Record<string, any> = {
      items: items.map(item => ({
        id: item.VarianteProducto.id.toString(),
        title: `${item.VarianteProducto.Producto.nombre} - ${item.VarianteProducto.Aroma.aroma}`,
        quantity: item.cantidad,
        unit_price: item.VarianteProducto.precio,
        currency_id: 'ARS',
      })),
      external_reference: compra.id.toString(),
      back_urls: {
        success: urlCompra,
        failure: urlCompra,
        pending: urlCompra,
      },
    };

    // Antes estaba fija a un túnel de ngrok. Configurala en back/.env (MP_WEBHOOK_URL).
    if(process.env.MP_WEBHOOK_URL){
      preference.notification_url = process.env.MP_WEBHOOK_URL;
    }

    const response = await axios.post(MP_API_URL, preference, {
      headers: {
        Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}`
      }
    });

    await this.compraRepository.actualizarEstadoCompra(compraId, 'PENDIENTE_PAGO');

    return {
      preferenceId: response.data.id,
      initPoint: response.data.init_point
    }
  }
}
