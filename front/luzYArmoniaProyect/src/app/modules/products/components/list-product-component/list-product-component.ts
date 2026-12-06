import { Component, inject, Input, OnInit } from '@angular/core';
import { Producto } from '../../interface/product.interface';
import { Variante } from '../../interface/variante.interface';
import { CommonModule } from '@angular/common';
import { Button } from 'primeng/button';
import { Router } from '@angular/router';
import { environment } from '../../../../../environments/environment';
import { CarouselModule } from 'primeng/carousel';

@Component({
  selector: 'app-list-product-component',
  imports: [CommonModule, Button, CarouselModule],
  templateUrl: './list-product-component.html',
  styleUrl: './list-product-component.css',
  standalone: true
})

export class ListProductComponent implements OnInit{
    router = inject(Router);
    backImageUrl = environment.img_url

    responsiveOptions: any[] | undefined;

    @Input() titulo: string = '';
    @Input() productos: Producto[] = [];
    @Input() tipo: 'carousel' | 'grid' = 'grid';
    @Input() admin: boolean = false;
    /** Texto buscado: si coincide con un aroma, el producto se abre con ese aroma ya elegido. */
    @Input() busqueda: string = '';

  ngOnInit(){
    this.responsiveOptions = [
            {
                breakpoint: '1300px',
                numVisible: 3,
                numScroll: 1
            },
            {
                breakpoint: '690px',
                numVisible: 2,
                numScroll: 1
            },

        ];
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
