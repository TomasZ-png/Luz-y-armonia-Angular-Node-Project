import { Component, inject,  OnInit } from '@angular/core';
import { ListProductComponent } from "../../modules/products/components/list-product-component/list-product-component";
import { BuscarComponent } from "../../modules/buscar-producto/components/buscar-component";
import { Producto } from '../../modules/products/interface/product.interface';
import { ProductService } from '../../api/services/productService/productService.service';
import { LoginService } from '../../api/services/loginService/loginService.service';

@Component({
  selector: 'app-home-component',
  imports: [ListProductComponent, BuscarComponent],
  templateUrl: './home-component.html',
  styleUrl: './home-component.css',
})
export class HomeComponent implements OnInit {

  private productoService = inject(ProductService);
  private loginService = inject(LoginService);

  productos: Producto[] = [];
  admin: boolean = false;
  secciones: { titulo: string, productos: Producto[], tipo: 'carousel' | 'grid' }[] = [];

  ngOnInit(): void {
    this.admin = this.loginService.isAdmin();

    this.productoService.getAll().subscribe({
      next: (res: Producto[]) => {
        this.productos = res;
        const disponibles = res.filter(x => x.estadoProducto === 'DISPONIBLE');
        const velas = disponibles.filter(x => x.Tipo_de_productos?.tipo === 'VELA');
        const difusores = disponibles.filter(x => x.Tipo_de_productos?.tipo === 'DIFUSOR');
        const recientes = disponibles.filter(x => this.esReciente(x));

        this.secciones = [
          {titulo: 'Productos recientes', productos: recientes, tipo:'carousel'},
          {titulo: 'Velas', productos: velas, tipo:'carousel'},
          {titulo: 'Difusores', productos: difusores, tipo:'carousel'},
          // El admin ve acá también los desactivados (marcados) para poder reactivarlos.
          {titulo: 'Todo', productos: this.productos, tipo:'grid'},
        ]
      }
    })
  }

  esReciente(producto: Producto){
    const fechaProducto = new Date(producto.fechaCreacion);
    return (Date.now() - fechaProducto.getTime()) <= 7 * 24 * 60 * 60 * 1000;
  }

}
