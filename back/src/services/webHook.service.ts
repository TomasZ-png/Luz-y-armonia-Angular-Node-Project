import axios from 'axios';
import crypto from 'crypto';
import { CompraService } from './compra.service';

export class FirmaInvalidaError extends Error {}

let avisoSinFirma = false;

/**
 * Verifica que la notificación venga de Mercado Pago (cabecera x-signature firmada con el secreto
 * de la integración). Si MP_WEBHOOK_SECRET no está configurado no se puede verificar: se avisa una vez.
 */
function verificarFirma(req: any, dataId: string) {
    const secreto = process.env.MP_WEBHOOK_SECRET;
    if (!secreto) {
        if (!avisoSinFirma) {
            avisoSinFirma = true;
            console.warn('MP_WEBHOOK_SECRET no está configurado: las notificaciones de pago no se verifican por firma.');
        }
        return;
    }

    const cabecera = String(req.headers?.['x-signature'] ?? '');
    const partes = Object.fromEntries(cabecera.split(',').map(p => p.trim().split('=').map(x => x.trim()) as [string, string]));
    const ts = partes['ts'];
    const v1 = partes['v1'];
    if (!ts || !v1) throw new FirmaInvalidaError('Falta la firma');

    const requestId = String(req.headers?.['x-request-id'] ?? '');
    const manifiesto = `id:${dataId.toLowerCase()};${requestId ? `request-id:${requestId};` : ''}ts:${ts};`;
    const esperada = crypto.createHmac('sha256', secreto).update(manifiesto).digest('hex');

    const a = Buffer.from(esperada);
    const b = Buffer.from(v1);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) throw new FirmaInvalidaError('Firma inválida');
}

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

        verificarFirma(req, paymentId);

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
