import { Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService, ConfirmationService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { BannerService } from '../../api/services/bannerService/banner.service';
import { ProductService } from '../../api/services/productService/productService.service';
import { Banner } from '../products/interface/banner.interface';
import { Producto } from '../products/interface/product.interface';
import { environment } from '../../../environments/environment';

type TipoEnlace = 'ninguno' | 'producto' | 'busqueda';

/**
 * Administración de las imágenes promocionales del inicio.
 * La admin sube una imagen, opcionalmente le pone título, texto y un botón a una página de la tienda.
 */
@Component({
  selector: 'app-promociones',
  imports: [FormsModule, ToastModule, ConfirmDialogModule],
  providers: [MessageService, ConfirmationService],
  templateUrl: './promociones.html',
  styleUrl: './promociones.css',
})
export class Promociones implements OnInit {

  private bannerService = inject(BannerService);
  private productService = inject(ProductService);
  private mensajes = inject(MessageService);
  private confirmacion = inject(ConfirmationService);

  readonly imgUrl = environment.img_url;
  readonly MAX_MB = 8;

  banners: Banner[] = [];
  productos: Producto[] = [];
  cargando = true;
  guardando = false;

  // Formulario (crear o editar)
  formularioAbierto = false;
  editando: Banner | null = null;
  archivo: File | null = null;
  vistaPrevia: string | null = null;
  titulo = '';
  subtitulo = '';
  textoBoton = '';
  tipoEnlace: TipoEnlace = 'ninguno';
  idProducto: number | null = null;
  textoBusqueda = '';
  error = '';

  ngOnInit(): void {
    this.cargar();
    this.productService.getAll().subscribe(productos => {
      this.productos = productos.filter(p => p.estadoProducto !== 'INACTIVO');
    });
  }

  cargar(): void {
    this.bannerService.getTodos().subscribe({
      next: banners => { this.banners = banners; this.cargando = false; },
      error: () => { this.cargando = false; this.avisar('error', 'No se pudieron cargar las promociones.'); },
    });
  }

  // ---------- Formulario ----------

  nuevo(): void {
    this.limpiarFormulario();
    this.formularioAbierto = true;
  }

  editar(banner: Banner): void {
    this.limpiarFormulario();
    this.editando = banner;
    this.titulo = banner.titulo ?? '';
    this.subtitulo = banner.subtitulo ?? '';
    this.textoBoton = banner.textoBoton ?? '';
    this.vistaPrevia = this.imgUrl + banner.imagen;

    const enlace = banner.enlace ?? '';
    const producto = enlace.match(/^\/producto\/(\d+)/);
    if (producto) {
      this.tipoEnlace = 'producto';
      this.idProducto = Number(producto[1]);
    } else if (enlace.startsWith('/buscar/')) {
      this.tipoEnlace = 'busqueda';
      this.textoBusqueda = decodeURIComponent(enlace.replace('/buscar/', ''));
    }
    this.formularioAbierto = true;
    setTimeout(() => document.getElementById('form-banner')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }

  cancelar(): void {
    this.limpiarFormulario();
    this.formularioAbierto = false;
  }

  elegirArchivo(evento: Event): void {
    const input = evento.target as HTMLInputElement;
    const archivo = input.files?.[0];
    input.value = '';
    if (!archivo) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(archivo.type)) {
      this.error = 'La imagen tiene que ser JPG, PNG o WEBP.';
      return;
    }
    if (archivo.size > this.MAX_MB * 1024 * 1024) {
      this.error = `La imagen pesa más de ${this.MAX_MB} MB. Probá con una más liviana.`;
      return;
    }
    this.error = '';
    this.archivo = archivo;
    if (this.vistaPrevia?.startsWith('blob:')) URL.revokeObjectURL(this.vistaPrevia);
    this.vistaPrevia = URL.createObjectURL(archivo);
  }

  get enlace(): string {
    if (this.tipoEnlace === 'producto' && this.idProducto) return `/producto/${this.idProducto}`;
    if (this.tipoEnlace === 'busqueda' && this.textoBusqueda.trim()) {
      return `/buscar/${encodeURIComponent(this.textoBusqueda.trim())}`;
    }
    return '';
  }

  guardar(): void {
    if (!this.editando && !this.archivo) {
      this.error = 'Elegí una imagen para la promoción.';
      return;
    }
    if (this.textoBoton.trim() && !this.enlace) {
      this.error = 'Si ponés un botón, elegí a qué página lleva.';
      return;
    }

    const datos = new FormData();
    if (this.archivo) datos.append('imagen', this.archivo);
    datos.append('titulo', this.titulo);
    datos.append('subtitulo', this.subtitulo);
    datos.append('textoBoton', this.enlace ? this.textoBoton : '');
    datos.append('enlace', this.enlace);

    this.guardando = true;
    this.error = '';
    const pedido = this.editando
      ? this.bannerService.modificar(this.editando.id, datos)
      : this.bannerService.crear(datos);

    pedido.subscribe({
      next: () => {
        this.avisar('success', this.editando ? 'Promoción actualizada.' : 'Promoción agregada al inicio.');
        this.guardando = false;
        this.cancelar();
        this.cargar();
      },
      error: err => {
        this.guardando = false;
        this.error = err?.error?.message || 'No se pudo guardar la promoción.';
      },
    });
  }

  // ---------- Acciones de la lista ----------

  alternarActivo(banner: Banner): void {
    this.bannerService.cambiarEstado(banner.id, !banner.activo).subscribe({
      next: actualizado => {
        banner.activo = actualizado.activo;
        this.avisar('success', actualizado.activo ? 'Promoción visible en el inicio.' : 'Promoción pausada.');
      },
      error: () => this.avisar('error', 'No se pudo cambiar el estado.'),
    });
  }

  mover(indice: number, direccion: -1 | 1): void {
    const destino = indice + direccion;
    if (destino < 0 || destino >= this.banners.length) return;
    const lista = [...this.banners];
    [lista[indice], lista[destino]] = [lista[destino], lista[indice]];
    this.banners = lista;
    this.bannerService.reordenar(lista.map(b => b.id)).subscribe({
      next: banners => this.banners = banners,
      error: () => { this.avisar('error', 'No se pudo guardar el orden.'); this.cargar(); },
    });
  }

  eliminar(banner: Banner): void {
    this.confirmacion.confirm({
      header: 'Eliminar promoción',
      message: 'Se borra la imagen y no se puede deshacer. Si solo querés ocultarla por un tiempo, usá “Pausar”.',
      acceptLabel: 'Eliminar',
      rejectLabel: 'Cancelar',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-text',
      accept: () => {
        this.bannerService.eliminar(banner.id).subscribe({
          next: () => {
            this.banners = this.banners.filter(b => b.id !== banner.id);
            this.avisar('success', 'Promoción eliminada.');
          },
          error: () => this.avisar('error', 'No se pudo eliminar.'),
        });
      },
    });
  }

  nombreProducto(enlace: string | null): string {
    const id = enlace?.match(/^\/producto\/(\d+)/)?.[1];
    if (id) return this.productos.find(p => p.id === Number(id))?.nombre ?? `Producto #${id}`;
    if (enlace?.startsWith('/buscar/')) return `Búsqueda “${decodeURIComponent(enlace.replace('/buscar/', ''))}”`;
    return enlace ?? '';
  }

  private limpiarFormulario(): void {
    if (this.vistaPrevia?.startsWith('blob:')) URL.revokeObjectURL(this.vistaPrevia);
    this.editando = null;
    this.archivo = null;
    this.vistaPrevia = null;
    this.titulo = '';
    this.subtitulo = '';
    this.textoBoton = '';
    this.tipoEnlace = 'ninguno';
    this.idProducto = null;
    this.textoBusqueda = '';
    this.error = '';
  }

  private avisar(tipo: 'success' | 'error', texto: string): void {
    this.mensajes.add({ severity: tipo, summary: tipo === 'success' ? 'Listo' : 'Error', detail: texto, life: 3000 });
  }
}
