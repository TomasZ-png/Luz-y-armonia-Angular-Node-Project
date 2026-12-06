import { Component, inject, OnInit } from '@angular/core';
import { catchError, forkJoin, of } from 'rxjs';
import { RouterLink } from '@angular/router';
import { ListProductComponent } from "../../modules/products/components/list-product-component/list-product-component";
import { BuscarComponent } from "../../modules/buscar-producto/components/buscar-component";
import { Producto } from '../../modules/products/interface/product.interface';
import { ProductService } from '../../api/services/productService/productService.service';
import { LoginService } from '../../api/services/loginService/loginService.service';
import { BannerSlider } from './banner-slider/banner-slider';
import { environment } from '../../../environments/environment';
import { MetricasService } from '../../api/services/metricasService/metricas.service';
import { FeriaService } from '../../api/services/feriaService/feria.service';
import { Feria, fechaLarga, esHoy } from '../../modules/ferias/feria.interface';

interface Seccion {
  titulo: string;
  eyebrow?: string;
  productos: Producto[];
  tipo: 'carousel' | 'grid';
}

interface Categoria {
  tipo: string;
  titulo: string;
  busqueda: string;
  cantidad: number;
  imagen: string | null;
}

/** Tipos de producto que se muestran como categoría, con su nombre "lindo". */
const CATEGORIAS = [
  { tipo: 'VELA', titulo: 'Velas', busqueda: 'vela' },
  { tipo: 'DIFUSOR', titulo: 'Difusores', busqueda: 'difusor' },
  { tipo: 'BODY SPLASH', titulo: 'Body splash', busqueda: 'body splash' },
];

@Component({
  selector: 'app-home-component',
  imports: [ListProductComponent, BuscarComponent, BannerSlider, RouterLink],
  templateUrl: './home-component.html',
  styleUrl: './home-component.css',
})
export class HomeComponent implements OnInit {

  private productoService = inject(ProductService);
  private loginService = inject(LoginService);
  private metricasService = inject(MetricasService);
  private feriaService = inject(FeriaService);

  admin = false;
  secciones: Seccion[] = [];
  categorias: Categoria[] = [];
  /** Para el aviso de ferias: la que tiene la próxima fecha (o la primera, si ninguna tiene fechas). */
  proximaFeria: Feria | null = null;
  cantidadFerias = 0;
  readonly fechaLarga = fechaLarga;
  readonly esHoy = esHoy;

  ngOnInit(): void {
    this.admin = this.loginService.isAdmin();

    // Las ferias vienen ordenadas por la fecha más próxima.
    this.feriaService.getActivas().subscribe({
      next: ferias => {
        this.cantidadFerias = ferias.length;
        this.proximaFeria = ferias[0] ?? null;
      },
      error: () => this.proximaFeria = null,
    });


    // Si fallan las listas de "más elegidos" / "mejor calificados", el inicio se muestra igual, sin esas secciones.
    forkJoin({
      productos: this.productoService.getAll(),
      masElegidos: this.metricasService.masElegidos().pipe(catchError(() => of([] as number[]))),
      mejorCalificados: this.metricasService.mejorCalificados().pipe(catchError(() => of([] as number[]))),
    }).subscribe({
      next: ({ productos, masElegidos, mejorCalificados }) => {
        // Los agotados se muestran (con su etiqueta); los desactivados solo los ve la admin, en "Todos".
        const visibles = productos.filter(p => p.estadoProducto !== 'INACTIVO');
        const porTipo = (tipo: string) => visibles.filter(p => p.Tipo_de_productos?.tipo === tipo);

        const novedades = [...visibles]
          .sort((a, b) => new Date(b.fechaCreacion).getTime() - new Date(a.fechaCreacion).getTime())
          .slice(0, 10);

        this.categorias = CATEGORIAS
          .map(c => {
            const lista = porTipo(c.tipo);
            const conFoto = lista.find(p => p.ImagenProducto?.length);
            return {
              ...c,
              cantidad: lista.length,
              imagen: conFoto ? environment.img_url + conFoto.ImagenProducto![0].url : null,
            };
          })
          .filter(c => c.cantidad > 0);

        // Según los ids que devuelve el servidor (ya ordenados), solo con productos visibles.
        const porIds = (ids: number[]) => ids
          .map(id => visibles.find(p => p.id === id))
          .filter((p): p is Producto => !!p);
        // Una fila con muy pocos productos queda vacía: se muestra desde 3.
        const elegidos = porIds(masElegidos);
        const calificados = porIds(mejorCalificados);

        this.secciones = [
          { titulo: 'Novedades', eyebrow: 'Lo último', productos: novedades, tipo: 'carousel' },
          { titulo: 'Los más elegidos', eyebrow: 'Lo que más aman', productos: elegidos.length >= 3 ? elegidos : [], tipo: 'carousel' },
          { titulo: 'Mejor calificados', eyebrow: 'Opiniones de nuestros clientes', productos: calificados.length >= 3 ? calificados : [], tipo: 'carousel' },
          { titulo: 'Velas', eyebrow: 'Para iluminar', productos: porTipo('VELA'), tipo: 'carousel' },
          { titulo: 'Difusores', eyebrow: 'Aroma todo el día', productos: porTipo('DIFUSOR'), tipo: 'carousel' },
          { titulo: 'Body splash', eyebrow: 'Para vos', productos: porTipo('BODY SPLASH'), tipo: 'carousel' },
        ];

        if (this.admin) {
          // La admin ve también los desactivados (en gris) para poder reactivarlos.
          this.secciones.push({ titulo: 'Todos los productos', eyebrow: 'Administración', productos, tipo: 'grid' });
        }
      }
    });
  }
}
