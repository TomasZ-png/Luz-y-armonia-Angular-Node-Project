import axios from 'axios';
import { CompraService } from './compra.service';

export class WebHookService {

    constructor(private compraService: CompraService){}

    /**
     * El body de la notificación no se usa como fuente de verdad: con el id se consulta
     * el pago directamente a Mercado Pago (así una notificación falsa no puede marcar nada como pagado).
     */
    async procesarEvento(req: any) {

        const type =
            req.body?.type ||
            req.query?.type ||
            req.query?.topic;

        if (type !== 'payment') {
            return;
        }

        const paymentId = String(req.body?.data?.id || req.query?.['data.id'] || req.query?.id || '');

        if (!/^\d+$/.test(paymentId)) {
            return; // id inválido: se ignora
        }

        const paymentResponse = await axios.get(
            `https://api.mercadopago.com/v1/payments/${paymentId}`,
            {
                headers: {
                    Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}`,
                },
            }
        );

        const payment = paymentResponse.data;
        const estadoPago = payment.status;
        const compraId = Number(payment.external_reference);

        if (!Number.isInteger(compraId) || compraId <= 0) {
            return;
        }

        if (estadoPago === 'approved') {
            await this.compraService.marcarCompraComoPagada(compraId, paymentId, Number(payment.transaction_amount));
        }

        // 'rejected' no cancela la compra: la clienta puede reintentar con otro medio en el mismo checkout.
        if (estadoPago === 'cancelled') {
            await this.compraService.marcarCompraComoCancelada(compraId);
        }
    }
}
