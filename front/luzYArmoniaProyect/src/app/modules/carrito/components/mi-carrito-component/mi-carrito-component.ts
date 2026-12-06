import { Component, inject, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { CarritoService } from '../../../../api/services/carritoService/carritoService.service';
import { ProductoCarrito } from '../../../products/interface/productoCarrito.interface';
import { environment } from '../../../../../environments/environment';
import { CompraService } from '../../../../api/services/compraService/compra.service';
import { MessageService } from 'primeng/api';
import { Toast } from "primeng/toast";
import { Compra } from '../../../products/interface/compra.interface';

@Component({
  selector: 'app-mi-carrito-component',
  imports: [Toast],
  templateUrl: './mi-carrito-component.html',
  styleUrl: './mi-carrito-component.css',
  providers: [MessageService],
})
export class MiCarritoComponent implements OnInit{

  private router = inject(Router);
  private carritoService = inject(CarritoService);
  private compraService = inject(CompraService);
  private imageUrl = environment.img_url;
  private messageService = inject(MessageService);
  productosCarrito: ProductoCarrito[] = [];
  precioTotal: number = 0;
  comprando = false;

  ngOnInit(): void {
    this.cargarCarrito();
  }

  cargarCarrito(){
    this.carritoService.obtenerCarritoPorUsuario().subscribe({
      next: (data) => {
        this.productosCarrito = data?.Mi_Carrito_Producto || [];
        this.calcularTotalCarrito();
      },
      error: () => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: 'No se pudo cargar el carrito' });
      }
    })
  }

  /** Un item no se puede comprar si su aroma o su producto fueron desactivados, o si no alcanza el stock. */
  disponible(item: ProductoCarrito): boolean {
    const v = item.VarianteProducto;
    return v.estado !== 'INACTIVO'
      && v.Producto?.estadoProducto !== 'INACTIVO'
      && v.stock >= item.cantidad;
  }

  get hayNoDisponibles(): boolean {
    return this.productosCarrito.some(item => !this.disponible(item));
  }

  calcularTotalCarrito(){
    this.precioTotal = this.productosCarrito.reduce(
      (total, item) => total + item.VarianteProducto.precio * item.cantidad, 0
    );
  }

  getPrimerImagen(item: ProductoCarrito){
    const imagenes = item.VarianteProducto.Producto?.ImagenProducto;
    return imagenes?.length ? this.imageUrl + imagenes[0].url : 'assets/no-image.png';
  }

  eliminarProducto(item: ProductoCarrito){
    this.carritoService.eliminarProductoAlCarrito(item.idVariante).subscribe({
      next: () => {
        this.cargarCarrito();
      },
      error: () => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: 'No se pudo quitar el producto' });
      }
    })
  }

  verProducto(item: ProductoCarrito){
    const v = item.VarianteProducto;
    this.router.navigate([`/producto/${v.idProducto}`], { queryParams: { aroma: v.idAroma } });
  }

  comprarCarrito(){
    if(this.comprando) return;

    if(this.hayNoDisponibles){
      this.messageService.add({
        severity: 'warn',
        summary: 'Revisá tu carrito',
        detail: 'Hay productos que ya no están disponibles o no tienen stock suficiente. Quitalos para continuar.'
      });
      return;
    }

    this.comprando = true;
    this.compraService.comprarCarrito().subscribe({
      next: (res:Compra) => {
        this.comprando = false;
        this.router.navigate([`compra/procesar-comprar/${res.id}`]);
      },
      error: (err) => {
        this.comprando = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.message || 'Error al comprar el carrito'
        })
        this.cargarCarrito();
      }
    })
  }
}
