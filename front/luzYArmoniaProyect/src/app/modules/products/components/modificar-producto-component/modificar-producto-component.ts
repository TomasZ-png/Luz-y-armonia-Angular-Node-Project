import { Component, inject, OnInit } from '@angular/core';
import { Toast } from "primeng/toast";
import { FormProductsComponent } from "../form-products-component/form-products-component";
import { ProductService } from '../../../../api/services/productService/productService.service';
import { MessageService } from 'primeng/api';
import { Producto } from '../../interface/product.interface';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-modificar-producto-component',
  imports: [Toast, FormProductsComponent],
  providers: [MessageService],
  templateUrl: './modificar-producto-component.html',
  styleUrl: './modificar-producto-component.css',
})
export class ModificarProductoComponent implements OnInit {

  private productoService = inject(ProductService);
  private messageService = inject(MessageService);
  private route = inject(ActivatedRoute);
  productoSeleccionado!: Producto;
  guardando = false;

  private get id(){
    return Number(this.route.snapshot.paramMap.get('id'));
  }

  ngOnInit(): void {
    this.productoService.getProduct(this.id).subscribe(producto => {
      this.productoSeleccionado = producto;
    })
  }

  modificarProducto(formData: FormData){
    if(this.guardando) return;
    this.guardando = true;

    this.productoService.updateProduct(this.id, formData).subscribe({
      next: (producto) => {
        this.guardando = false;
        // Recarga el formulario con lo guardado (ids de aromas nuevos, imágenes, etc.).
        this.productoSeleccionado = producto;
        this.messageService.add({
          severity: 'success',
          summary: 'Exito',
          detail: 'Producto modificado exitosamente'
        })
      },
      error: err => {
        this.guardando = false;
        this.messageService.add({
          severity: 'error',
          summary: 'No se pudo modificar',
          detail: err?.error?.message || err?.error?.error || 'Error inesperado'
        })
      }
    });
  }

}
