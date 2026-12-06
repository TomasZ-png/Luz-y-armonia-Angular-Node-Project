import { AfterViewInit, Component, ElementRef, HostListener, inject, Input, OnChanges, ViewChild } from '@angular/core';
import { Producto } from '../../interface/product.interface';
import { Variante } from '../../interface/variante.interface';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { environment } from '../../../../../environments/environment';

@Component({
  selector: 'app-list-product-component',
  imports: [CommonModule],
  templateUrl: './list-product-component.html',
  styleUrl: './list-product-component.css',
  standalone: true
})

export class ListProductComponent implements AfterViewInit, OnChanges {
    router = inject(Router);
    backImageUrl = environment.img_url

    @Input() titulo: string = '';
    @Input() productos: Producto[] = [];
    @Input() tipo: 'carousel' | 'grid' = 'grid';
    @Input() admin: boolean = false;
    /** Texto buscado: si coincide con un aroma, el producto se abre con ese aroma ya elegido. */
    @Input() busqueda: string = '';

  /*
   * Slider propio: es un scroll horizontal nativo con scroll-snap.
   * En el celular se desliza con el dedo; en escritorio se usan las flechas.
   */
  @ViewChild('pista') pista?: ElementRef<HTMLElement>;
  puedeIrAtras = false;
  puedeIrAdelante = false;

  ngAfterViewInit(): void {
    this.programarChequeo();
  }

  ngOnChanges(): void {
    this.programarChequeo();
  }

  @HostListener('window:resize')
  programarChequeo(): void {
    // Se mide después de que el navegador dibuja las tarjetas.
    setTimeout(() => this.actualizarFlechas());
  }

  actualizarFlechas(): void {
    const el = this.pista?.nativeElement;
    if (!el) return;
    this.puedeIrAtras = el.scrollLeft > 4;
    this.puedeIrAdelante = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
  }

  /** Avanza o retrocede casi una pantalla de tarjetas. */
  mover(direccion: 1 | -1): void {
    const el = this.pista?.nativeElement;
    if (!el) return;
    const tarjeta = el.querySelector<HTMLElement>('.slide');
    const paso = tarjeta ? tarjeta.offsetWidth + 20 : el.clientWidth;
    const cuantas = Math.max(1, Math.floor(el.clientWidth / paso));
    el.scrollBy({ left: direccion * paso * cuantas, behavior: 'smooth' });
  }

  private variantesActivas(producto: Producto): Variante[] {
    return (producto.VarianteProducto ?? []).filter(v => v.estado !== 'INACTIVO');
  }

  verProducto(producto: Producto){
    const termino = this.busqueda.trim().toLowerCase();
    const coincidencia = termino
      ? this.variantesActivas(producto).find(v => v.Aroma?.aroma.toLowerCase().includes(termino))
      : undefined;

    this.router.navigate(
      [`/producto/${producto.id}`],
      coincidencia ? { queryParams: { aroma: coincidencia.idAroma } } : {}
    );
  }

  redirectToUpdate(id:number | null | undefined){
    this.router.navigate([`producto/modificar/${id}`]);
  }

  getPrimerImagen(producto: Producto){
    return producto.ImagenProducto?.length ?
    this.backImageUrl + producto.ImagenProducto[0].url :
    'assets/no-image.png';
  }

  /** Precio más bajo entre los aromas (cada aroma puede tener su propio precio). */
  precioDesde(producto: Producto): number | null {
    const precios = this.variantesActivas(producto).map(v => v.precio);
    return precios.length ? Math.min(...precios) : null;
  }

  tienePreciosDistintos(producto: Producto): boolean {
    return new Set(this.variantesActivas(producto).map(v => v.precio)).size > 1;
  }

  aromas(producto: Producto): string {
    const nombres = this.variantesActivas(producto).map(v => v.Aroma?.aroma).filter(Boolean);
    if(nombres.length <= 2) return nombres.join(' · ');
    return `${nombres.length} aromas`;
  }

}
