import { Component, inject, OnInit } from '@angular/core';
import { Producto } from '../../../products/interface/product.interface';
import { Compra, CompraProducto } from '../../../products/interface/compra.interface';
import { environment } from '../../../../../environments/environment';
import { CompraService } from '../../../../api/services/compraService/compra.service';
import { Router } from '@angular/router';
import { catchError, forkJoin, map, of } from 'rxjs';
import { MessageService } from 'primeng/api';
import { Toast } from 'primeng/toast';
import { CarritoService } from '../../../../api/services/carritoService/carritoService.service';

@Component({
  selector: 'app-compra-component',
  imports: [Toast],
  providers: [MessageService],
  templateUrl: './compra-component.html',
  styleUrl: './compra-component.css',
})
export class CompraComponent implements OnInit {

  misCompras: Compra[] = [];
  private imageUrl = environment.img_url;
  private compraService = inject(CompraService);
  private routes = inject(Router);
  private carritoService = inject(CarritoService);
  private messageService = inject(MessageService);
  /** Id de la compra que se está volviendo a pedir (para deshabilitar el botón). */
  recomprando: number | null = null;
  comprasOrdenadas: Compra[] = [];
  icono: string = '';
  color: string = '';
  texto: string = '';

  ngOnInit(): void {
    this.cargarMisCompras();
    console.log(this.misCompras)
  }

  cargarMisCompras(){
    this.compraService.obtenerCompras().subscribe({
      next: (data: Compra[]) => {
        this.misCompras = data;
        this.comprasOrdenadas = [...this.misCompras].sort(
          (a, b) =>
            new Date(b.fecha).getTime() - new Date(a.fecha).getTime()
        );
      },
      error: (error) => {
        console.log('No se pudo cargar las compras', error);
      }
    })
  }

  /** Línea corta con el estado de la entrega (solo para pedidos pagados). */
  textoEntrega(compra: Compra): string {
    if(compra.estado !== 'PAGADA') return '';
    const retiro = compra.tipoEnvio === 'RETIRO_FERIA' || compra.tipoEnvio === 'RETIRO_DOMICILIO' || compra.tipoEnvio === 'PUNTO_ENCUENTRO';
    switch(compra.estadoEnvio){
      case 'ENTREGADO': return 'Entregado';
      case 'DESPACHADO': return compra.empresaEnvio ? `En camino con ${compra.empresaEnvio}` : 'En camino';
      case 'LISTO_PARA_RETIRAR': return 'Listo para retirar';
      default: return retiro ? 'Preparando tu pedido para retirar' : 'Preparando tu envío';
    }
  }

  getPrimerImagen(producto: Producto){
    return producto.ImagenProducto?.length ?
    this.imageUrl + producto.ImagenProducto[0].url :
    'assets/no-image.png';
  }

  formatearFecha(fecha: Date) {
    return new Date(fecha).toLocaleDateString('es-AR');
  }

  /**
   * Agrega al carrito los mismos productos y cantidades de una compra anterior.
   * El servidor valida stock y disponibilidad de cada uno; los que no se puedan se avisan.
   */
  comprarDeNuevo(compra: Compra): void {
    const items = (compra.productos ?? []).filter(p => p.idVariante && p.cantidad > 0);
    if (!items.length || this.recomprando !== null) return;

    this.recomprando = compra.id;
    forkJoin(items.map(item =>
      this.carritoService.agregarProductoAlCarrito(item.idVariante, { cantidad: item.cantidad }).pipe(
        map(() => ({ ok: true, item, motivo: '' })),
        catchError(err => of({ ok: false, item, motivo: err?.error?.message ?? err?.error?.error ?? '' })),
      )
    )).subscribe(resultados => {
      this.recomprando = null;
      const agregados = resultados.filter(r => r.ok).length;
      const fallidos = resultados.filter(r => !r.ok);

      if (!agregados) {
        this.messageService.add({ severity: 'error', summary: 'No se pudo repetir la compra', detail: fallidos[0]?.motivo || 'Esos productos ya no están disponibles.' });
        return;
      }
      if (fallidos.length) {
        const nombres = fallidos.map(f => f.item.producto?.nombre ?? 'un producto').join(', ');
        this.messageService.add({ severity: 'warn', summary: 'Agregamos casi todo', detail: `No pudimos agregar: ${nombres} (sin stock o ya no disponible).`, life: 6000 });
      }
      this.routes.navigate(['/carrito']);
    });
  }

  redirectToVistaCompra(idCompra:number){
    return this.routes.navigate([`compra/procesar-comprar/${idCompra}`]);
  }

  redirectToVistaProducto(producto:Producto){
    return this.routes.navigate([`producto/${producto.id}`]);
  }

  establecerEstadoCompra(compra: Compra){
    if(compra.estado === 'PENDIENTE_PAGO'){
      this.color = 'rgb(255, 174, 0)';
      this.icono = 'history_toggle_off';
      this.texto = 'Pago pendiente';
    } else if(compra.estado === 'ESPERANDO_ENVIO'){
      this.color = 'rgb(255, 174, 0)';
      this.icono = 'local_shipping';
      this.texto = 'Calculando tu envío';
    } else if(compra.estado === 'PAGADA_SIN_STOCK' || compra.estado === 'REVISAR_PAGO'){
      this.color = 'rgb(255, 174, 0)';
      this.icono = 'support_agent';
      this.texto = 'Pago recibido: lo estamos revisando';
    } else if(compra.estado === 'CANCELADA'){
      this.color = 'red';
      this.icono = 'cancel';
      this.texto = 'Cancelada';
    } else if(compra.estado === 'EXPIRADA'){
      this.color = 'rgb(114, 114, 114)';
      this.icono = 'hourglass_disabled';
      this.texto = 'Expirada';
    } else {
      this.color = 'green';
      this.icono = 'check_circle';
      this.texto = 'Pagado';
    }
  }

}
