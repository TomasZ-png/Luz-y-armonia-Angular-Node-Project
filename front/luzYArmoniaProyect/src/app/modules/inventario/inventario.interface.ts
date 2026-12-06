export interface VarianteInventario {
  id: number;
  idProducto: number;
  producto: string;
  idTipo: number;
  tipo: string;
  imagen: string | null;
  aroma: string;
  precio: number;
  stock: number;
  estado: string;
  productoDesactivado: boolean;
}

export interface AjustePrecios {
  modo: 'porcentaje' | 'monto';
  valor: number;
  redondeo: number;
  alcance: {
    tipos: number[];
    productos: number[];
    excluirTipos: number[];
    excluirProductos: number[];
  };
}

export interface CambioPrecio extends VarianteInventario {
  precioNuevo: number;
}

export interface VistaPreviaPrecios {
  cantidad: number;
  cambios: CambioPrecio[];
}
