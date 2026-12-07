import { Component, HostListener, inject, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TitleCasePipe } from '@angular/common';
import { ImagenProducto, Producto } from '../../interface/product.interface';
import { ProductService } from '../../../../api/services/productService/productService.service';
import { environment } from '../../../../../environments/environment';
import { LoginService } from '../../../../api/services/loginService/loginService.service';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Toast } from "primeng/toast";
import { ConfirmDialog } from "primeng/confirmdialog";
import { CarritoService } from '../../../../api/services/carritoService/carritoService.service';
import { FavoritoService } from '../../../../api/services/favoritoService/favoritoService.service';
import { CompraService } from '../../../../api/services/compraService/compra.service';
import { Compra } from '../../interface/compra.interface';
import { FormsModule } from '@angular/forms';
import { RatingModule } from 'primeng/rating';
import { ReseniaService } from '../../../../api/services/reseniaService/resenia.service';
import { Resenia } from '../../interface/resenia.interface';
import { Variante } from '../../interface/variante.interface';
import { EnvioService } from '../../../../api/services/envioService/envio.service';
import { ProductoCarrito } from '../../interface/productoCarrito.interface';

/** Lee el mensaje de error que manda el backend ({ message } o { error }). */
function mensajeError(err: any, porDefecto: string): string {
  return err?.error?.message || err?.error?.error || porDefecto;
}

@Component({
  selector: 'app-view-product-component',
  imports: [Toast, ConfirmDialog, FormsModule, RatingModule, RouterLink, TitleCasePipe],
  templateUrl: './view-product-component.html',
  styleUrl: './view-product-component.css',
  standalone: true,
  providers: [ConfirmationService, MessageService],
})

export class ViewProductComponent implements OnInit, OnDestroy{

  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private productoService = inject(ProductService);
  private loginService = inject(LoginService);
  private messageService = inject(MessageService);
  private envioService = inject(EnvioService);
  /** Se actualiza con lo que configura la administradora (por defecto, el valor inicial). */
  montoEnvioGratis = 50000;
  private confirmationService = inject(ConfirmationService);
  private carritoService = inject(CarritoService);
  private favoritoService = inject(FavoritoService);
  private compraService = inject(CompraService);
  private reseniaService = inject(ReseniaService);

  productoSeleccionado?: Producto;
  cargando = true;
  imagenesProducto: ImagenProducto[] = [];
  img_url = environment.img_url;
  imagenSeleccionada: ImagenProducto | null = null;
  favorito: boolean = false;
  cantidadSeleccionada: number = 1;
  sinStock: boolean = false;
  colorState: string = '';
  messageState: string = '';
  iconState: string = '';
  comentario: string = '';
  calificacion: number = 0;
  comentarios: Resenia[] = [];
  yaPuntuado: boolean = false;
  puntuacionPromedio: number = 0;
  procesando = false;

  /** Una variante por aroma: cada una tiene su propio precio y stock. */
  variantesDelProducto: Variante[] = [];
  varianteSeleccionada?: Variante;

  ngOnInit(): void {
    this.envioService.config().subscribe({ next: c => this.montoEnvioGratis = c.montoEnvioGratis, error: () => {} });
    this.route.paramMap.subscribe(params => {
      const id = Number(params.get('id'));
      if(!id){
        this.cargando = false;
        return;
      }
      this.cargarProducto(id);
    });
  }

  private cargarProducto(id: number){
    this.cargando = true;

    this.productoService.getProduct(id).subscribe({
      next: (producto) => {
        this.aplicarProducto(producto);
        this.cargando = false;

        this.cargarComentarios();

        if(this.isLogged() && !this.isAdmin()){
          this.favoritoService.productoEnFavoritos(producto.id!).subscribe({
            next: (res) => this.favorito = Boolean(res)
          });
        }
      },
      error: () => {
        this.productoSeleccionado = undefined;
        this.cargando = false;
      }
    });
  }

  private aplicarProducto(producto: Producto){
    this.productoSeleccionado = producto;
    this.imagenesProducto = producto.ImagenProducto ?? [];
    this.imagenSeleccionada = this.imagenesProducto[0] ?? null;

    const variantes = producto.VarianteProducto ?? [];
    // Los clientes no ven los aromas desactivados (el admin sí, marcados).
    this.variantesDelProducto = this.isAdmin()
      ? variantes
      : variantes.filter(v => v.estado !== 'INACTIVO');

    // Aroma inicial: el de la URL (?aroma=ID), si no el primero con stock, si no el primero.
    const idAromaUrl = Number(this.route.snapshot.queryParamMap.get('aroma'));
    const previa = this.varianteSeleccionada?.idAroma;
    const inicial =
      this.variantesDelProducto.find(v => v.idAroma === (previa ?? idAromaUrl)) ??
      this.variantesDelProducto.find(v => v.stock > 0 && v.estado !== 'INACTIVO') ??
      this.variantesDelProducto[0];

    this.seleccionarVariante(inicial, false);
  }

  /** Cambia el producto mostrado al aroma elegido: precio, stock y lo que se agrega al carrito. */
  seleccionarVariante(variante: Variante | undefined, actualizarUrl = true){
    this.varianteSeleccionada = variante;
    this.cantidadSeleccionada = 1;
    this.actualizarEstadoStock();

    if(actualizarUrl && variante){
      // Queda en la URL para poder compartir el link con el aroma ya elegido.
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { aroma: variante.idAroma },
        queryParamsHandling: 'merge',
        replaceUrl: true
      });
    }
  }

  get precioDesde(): number | null {
    const precios = this.variantesDelProducto.filter(v => v.estado !== 'INACTIVO').map(v => v.precio);
    return precios.length ? Math.min(...precios) : null;
  }

  get hayPreciosDistintos(): boolean {
    return new Set(this.variantesDelProducto.map(v => v.precio)).size > 1;
  }

  private actualizarEstadoStock(){
    const variante = this.varianteSeleccionada;
    const productoInactivo = this.productoSeleccionado?.estadoProducto === 'INACTIVO';
    const stock = variante?.stock ?? 0;

    this.sinStock = !variante || stock <= 0 || variante.estado === 'INACTIVO' || productoInactivo;

    if(this.sinStock){
      this.colorState = 'var(--texto-suave)';
      this.messageState = productoInactivo || variante?.estado === 'INACTIVO' ? 'No disponible' : 'Sin stock';
      this.iconState = 'block';
    } else if(stock === 1){
      this.colorState = 'var(--error)';
      this.messageState = 'Última unidad';
      this.iconState = 'warning';
    } else if(stock <= 5){
      this.colorState = 'var(--aviso)';
      this.messageState = 'Stock limitado';
      this.iconState = 'info';
    } else {
      this.colorState = 'var(--exito)';
      this.messageState = 'En stock';
      this.iconState = 'check_circle';
    }
  }

  // ---------- Visor de fotos en grande ----------

  /** Posición de la foto abierta en el visor (null = cerrado). */
  visor: number | null = null;
  private toqueX = 0;

  abrirVisor(): void {
    if(!this.imagenesProducto.length) return;
    const i = this.imagenesProducto.findIndex(img => img.id === this.imagenSeleccionada?.id);
    this.visor = i >= 0 ? i : 0;
    document.body.style.overflow = 'hidden';
  }

  cerrarVisor(): void {
    if(this.visor !== null) this.imagenSeleccionada = this.imagenesProducto[this.visor] ?? this.imagenSeleccionada;
    this.visor = null;
    document.body.style.overflow = '';
  }

  siguienteFoto(evento?: Event): void {
    evento?.stopPropagation();
    if(this.visor === null) return;
    this.visor = (this.visor + 1) % this.imagenesProducto.length;
  }

  anteriorFoto(evento?: Event): void {
    evento?.stopPropagation();
    if(this.visor === null) return;
    this.visor = (this.visor - 1 + this.imagenesProducto.length) % this.imagenesProducto.length;
  }

  tocarInicio(e: TouchEvent): void {
    this.toqueX = e.changedTouches[0].clientX;
  }

  /** Deslizar el dedo hacia los costados cambia de foto. */
  tocarFin(e: TouchEvent): void {
    const diferencia = e.changedTouches[0].clientX - this.toqueX;
    if(Math.abs(diferencia) < 50) return;
    if(diferencia < 0) this.siguienteFoto(); else this.anteriorFoto();
  }

  @HostListener('document:keydown', ['$event'])
  teclado(e: KeyboardEvent): void {
    if(this.visor === null) return;
    if(e.key === 'Escape') this.cerrarVisor();
    else if(e.key === 'ArrowRight') this.siguienteFoto();
    else if(e.key === 'ArrowLeft') this.anteriorFoto();
  }

  ngOnDestroy(): void {
    document.body.style.overflow = '';
  }

  mostrarImagenSeleccionada(id:number){
    this.imagenSeleccionada = this.imagenesProducto.find(img => img.id === id) || null;
  }

  isAdmin(){
    return this.loginService.isAdmin();
  }

  isLogged(){
    return this.loginService.isLoggedIn();
  }

  redirectToUpdate(id:number | undefined){
    this.router.navigate([`/producto/modificar/${id}`]);
  }

  private requiereLogin(): boolean {
    if(!this.isLogged()){
      this.router.navigate(['/login']);
      return true;
    }
    return false;
  }

  /** Baja hasta la sección de reseñas (el href="#..." mandaba al inicio por el router). */
  irAResenias(): void {
    document.getElementById('resenias')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  agregarProductoAlCarrito(){
    const variante = this.varianteSeleccionada;
    if(this.requiereLogin() || !variante?.id || this.procesando) return;

    this.procesando = true;
    this.carritoService.obtenerCarritoPorUsuario().subscribe({
      next: (carritoData) => {
        const items: ProductoCarrito[] = carritoData?.Mi_Carrito_Producto ?? [];
        const enCarrito = items.find(item => item.idVariante === variante.id)?.cantidad ?? 0;

        if(enCarrito + this.cantidadSeleccionada > variante.stock){
          this.procesando = false;
          this.messageService.add({
            severity: 'error',
            summary: 'Sin stock suficiente',
            detail: `Ya tenés ${enCarrito} en el carrito y quedan ${variante.stock} de este aroma`
          });
          return;
        }

        this.carritoService.agregarProductoAlCarrito(variante.id!, { cantidad: this.cantidadSeleccionada }).subscribe({
          next: () => {
            this.procesando = false;
            this.messageService.add({
              severity: 'success',
              summary: 'Agregado',
              detail: `${this.productoSeleccionado?.nombre} (${variante.Aroma?.aroma}) se agregó al carrito`
            });
          },
          error: (err) => {
            this.procesando = false;
            this.messageService.add({ severity: 'error', summary: 'Error', detail: mensajeError(err, 'No se pudo agregar al carrito') });
          }
        });
      },
      error: () => {
        this.procesando = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: 'No se pudo leer el carrito' });
      }
    });
  }

  agregarAFavoritos(id:number){
    if(this.requiereLogin()) return;

    this.favoritoService.agregarAFavoritos(id).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: this.favorito ? 'Eliminado' : 'Agregado',
          detail: this.favorito ? 'Producto eliminado de favoritos' : 'Producto agregado a favoritos'
        });
        this.favorito = !this.favorito;
      },
      error: (err) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: mensajeError(err, 'No se pudo agregar a favoritos') });
      }
    })
  }

  comprarProducto(){
    const variante = this.varianteSeleccionada;
    if(this.requiereLogin() || !variante?.id || this.procesando) return;

    if(this.cantidadSeleccionada < 1 || this.cantidadSeleccionada > variante.stock){
      this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: 'La cantidad seleccionada excede el stock actual del producto'
      })
      return
    }

    this.procesando = true;
    this.compraService.comprarProducto(variante.id, this.cantidadSeleccionada).subscribe({
      next: (res: Compra) => {
        this.procesando = false;
        this.router.navigate([`compra/procesar-comprar/${res.id}`]);
      },
      error: (err) => {
        this.procesando = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: mensajeError(err, 'Error al comprar el producto') });
      }
    })
  }

  // ---- Administración: desactivar en lugar de eliminar ----

  cambiarEstadoProducto(){
    const producto = this.productoSeleccionado;
    if(!producto?.id) return;

    const activar = producto.estadoProducto === 'INACTIVO';

    this.confirmationService.confirm({
      header: activar ? 'Reactivar producto' : 'Desactivar producto',
      message: activar
        ? `"${producto.nombre}" vuelve a mostrarse en la tienda.`
        : `"${producto.nombre}" deja de mostrarse y no se puede comprar. Las compras anteriores no se modifican. Podés reactivarlo cuando quieras.`,
      acceptLabel: activar ? 'Reactivar' : 'Desactivar',
      rejectLabel: 'Cancelar',
      acceptButtonStyleClass: activar ? 'p-button-success' : 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary',
      accept: () => {
        this.productoService.cambiarEstado(producto.id!, activar).subscribe({
          next: (actualizado) => {
            this.aplicarProducto(actualizado);
            this.messageService.add({ severity: 'success', summary: 'Listo', detail: activar ? 'Producto reactivado' : 'Producto desactivado' });
          },
          error: (err) => this.messageService.add({ severity: 'error', summary: 'Error', detail: mensajeError(err, 'No se pudo cambiar el estado') })
        });
      }
    });
  }

  cambiarEstadoVariante(){
    const variante = this.varianteSeleccionada;
    if(!variante?.id) return;

    const activar = variante.estado === 'INACTIVO';

    this.productoService.cambiarEstadoVariante(variante.id, activar).subscribe({
      next: (actualizado) => {
        this.aplicarProducto(actualizado);
        this.messageService.add({
          severity: 'success',
          summary: 'Listo',
          detail: `Aroma ${variante.Aroma?.aroma} ${activar ? 'reactivado' : 'desactivado'}`
        });
      },
      error: (err) => this.messageService.add({ severity: 'error', summary: 'Error', detail: mensajeError(err, 'No se pudo cambiar el estado del aroma') })
    });
  }

  formatearFecha(fecha: Date) {
    const product_date = new Date(fecha).getTime();
    const diferencia = Date.now() - product_date;

    const segundos = Math.floor(diferencia / 1000);
    const minutos = Math.floor(segundos / 60);
    const horas = Math.floor(minutos / 60);
    const dias = Math.floor(horas / 24);
    const semanas = Math.floor(dias / 7);
    const meses = Math.floor(dias / 30);
    const anios = Math.floor(dias / 365);

    if(segundos < 60) return 'hace unos segundos'
    if(minutos < 60) return `hace ${minutos} ${minutos === 1 ? 'minuto' : 'minutos'}`;
    if(horas < 24) return `hace ${horas} ${horas === 1 ? 'hora' : 'horas'}`;
    if(dias < 7) return `hace ${dias} ${dias === 1 ? 'dia' : 'dias'}`;
    if(semanas < 5) return `hace ${semanas} ${semanas === 1 ? 'semana' : 'semanas'}`;
    if(meses < 12) return `hace ${meses} ${meses === 1 ? 'mes' : 'meses'}`;

    return `hace ${anios} ${anios === 1 ? 'año' : 'años'}`;
  }

  disminuirCantidad(){
    if(this.cantidadSeleccionada > 1) {
      this.cantidadSeleccionada--
    }
  }

  aumentarCantidad(){
    if(this.cantidadSeleccionada < (this.varianteSeleccionada?.stock ?? 0)) {
      this.cantidadSeleccionada++
    }
  }

  private esYaPuntuado(){
    const idUser = this.loginService.getUsuarioEnSession()?.id;
    this.yaPuntuado = !!idUser && this.comentarios.some(c => c.Usuario?.id === idUser);
  }

  comentar(){
    if(this.yaPuntuado || !this.productoSeleccionado?.id || this.requiereLogin()){
      return
    }

    if(this.calificacion < 1){
      this.messageService.add({ severity: 'warn', summary: 'Falta la calificación', detail: 'Elegí de 1 a 5 estrellas' });
      return;
    }

    const data = {
      calificacion: this.calificacion,
      comentario: this.comentario
    }

    this.reseniaService.createResenia(this.productoSeleccionado.id, data).subscribe({
      next: () => {
        this.comentario = ''
        this.calificacion = 0;
        this.messageService.add({
            severity: 'success',
            summary: 'Calificado',
            detail: 'Calificaste este producto'
        })
        // Recarga el producto para actualizar el promedio.
        this.cargarProducto(this.productoSeleccionado!.id!);
      },
      error: (err) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: mensajeError(err, 'No se pudo calificar este producto') })
      },
    })
  }

  cargarComentarios(){
    if(!this.productoSeleccionado?.id) return;

    this.puntuacionPromedio = Number((this.productoSeleccionado.puntuacionTotal ?? 0).toFixed(1));

    this.reseniaService.getAllReseniasFromProducts(this.productoSeleccionado.id).subscribe({
      next: (res: Resenia[]) => {
        this.comentarios = res;
        this.esYaPuntuado();
      },
      error: () => {
        this.comentarios = [];
      },
    })
  }

  /** Cuántas reseñas hay de 5, 4, 3, 2 y 1 estrellas (para las barritas del resumen). */
  get distribucion(): { estrellas: number, cantidad: number, porcentaje: number }[] {
    const total = this.comentarios.length;
    return [5, 4, 3, 2, 1].map(estrellas => {
      const cantidad = this.comentarios.filter(c => c.calificacion === estrellas).length;
      return { estrellas, cantidad, porcentaje: total ? Math.round(cantidad / total * 100) : 0 };
    });
  }

  inicial(nombre?: string): string {
    return (nombre ?? '?').charAt(0).toUpperCase();
  }

}
