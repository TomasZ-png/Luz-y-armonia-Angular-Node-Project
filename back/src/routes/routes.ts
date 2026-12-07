import { Router } from "express";
import productoRouter from './productoRouter/producto.routes';
import usuarioRouter from "./usuarioRouter/usuario.routes";
import aromaRouter from "./aromaRouter/aroma.routes";
import tipoProductoRouter from "./tipoProductosRouter/tipoProductos.routes";
import carritoRouter from "./carrito/carrito.routes";
import favoritoRouter from "./favorito/favorito.routes";
import compraRouter from "./compra/compra.routes";
import mercadoPagoRouter from "./pagoRouter/pago.routes";
import webhookRouter from "./webhookRouter/webhook.routes";
import reseniaRouter from "./resenia/resenia.routes";
import bannerRouter from "./bannerRouter/banner.routes";
import metricasRouter from "./metricasRouter/metricas.routes";
import feriaRouter from "./feriaRouter/feria.routes";
import inventarioRouter from "./inventarioRouter/inventario.routes";
import envioRouter from "./envioRouter/envio.routes";

export class AppRoutes{

    static get routes(): Router {
        const router = Router();

        router.use('/producto', productoRouter)
        router.use('/usuario', usuarioRouter)
        router.use('/aroma', aromaRouter)
        router.use('/tipoProducto', tipoProductoRouter)
        router.use('/carrito', carritoRouter)
        router.use('/favoritos', favoritoRouter)
        router.use('/compra', compraRouter)
        router.use('/pagos', mercadoPagoRouter)
        router.use('/webhook', webhookRouter)
        router.use('/resenia', reseniaRouter)
        router.use("/banner", bannerRouter)
        router.use("/metricas", metricasRouter)
        router.use("/feria", feriaRouter)
        router.use("/inventario", inventarioRouter)
        router.use("/envio", envioRouter)

        return router;
    }

}
