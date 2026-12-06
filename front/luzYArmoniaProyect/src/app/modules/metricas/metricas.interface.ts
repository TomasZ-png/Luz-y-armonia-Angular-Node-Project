export interface ProductoMetrica {
  id: number;
  nombre: string;
  imagen: string | null;
}

export interface VariacionPeriodo {
  ingresos: number | null;
  pedidos: number | null;
  unidades: number | null;
}

export interface Metricas {
  periodo: { dias: number; desde: string; hasta: string };
  umbralStockBajo: number;
  resumen: {
    ingresos: number;
    pedidos: number;
    unidades: number;
    ticketPromedio: number;
    variacion: VariacionPeriodo;
  };
  alertas: { pedidosPorRevisar: number; variantesAgotadas: number; variantesStockBajo: number };
  totales: { productosActivos: number; clientes: number; resenias: number };
  ventasPorDia: { fecha: string; ingresos: number; pedidos: number }[];
  pedidosPorEstado: { estado: string; cantidad: number }[];
  categorias: { categoria: string; unidades: number; ingresos: number }[];
  masVendidos: (ProductoMetrica & { unidades: number; ingresos: number })[];
  aromasMasVendidos: { aroma: string; unidades: number }[];
  mejorCalificados: (ProductoMetrica & { puntuacion: number; resenias: number })[];
  masSolicitados: (ProductoMetrica & { favoritos: number; enCarritos: number })[];
  stockBajo: (ProductoMetrica & { aroma: string; stock: number })[];
  pocoVendidos: (ProductoMetrica & { unidades: number })[];
}
