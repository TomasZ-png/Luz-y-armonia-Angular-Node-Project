import { Component, inject, OnInit } from '@angular/core';
import { BuscarComponent } from "../../buscar-component";
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Producto } from '../../../../products/interface/product.interface';
import { ProductService } from '../../../../../api/services/productService/productService.service';
import { ListProductComponent } from "../../../../products/components/list-product-component/list-product-component";
import { LoginService } from '../../../../../api/services/loginService/loginService.service';

@Component({
  selector: 'app-producto-buscado-component',
  imports: [BuscarComponent, ListProductComponent, RouterLink],
  templateUrl: './producto-buscado-component.html',
  styleUrl: './producto-buscado-component.css',
  standalone: true
})
export class ProductoBuscadoComponent implements OnInit{

  private route = inject(ActivatedRoute);
  private productService = inject(ProductService);
  private loginService = inject(LoginService);
  valueSearch = '';
  admin: boolean = false;
  productosBuscados: Producto[] = [];
  cargando = true;

  ngOnInit(): void {
    this.admin = this.loginService.isAdmin();
    this.route.params.subscribe(params => {
      this.valueSearch = params['value'] ?? '';
      this.cargarProductosBuscados();
    })
  }

  cargarProductosBuscados(){
    this.cargando = true;
    this.productService.searchProduct(this.valueSearch).subscribe({
      next: (res) => {
        this.productosBuscados = res;
        this.cargando = false;
      },
      error: () => {
        this.productosBuscados = [];
        this.cargando = false;
      }
    });
  }

}
