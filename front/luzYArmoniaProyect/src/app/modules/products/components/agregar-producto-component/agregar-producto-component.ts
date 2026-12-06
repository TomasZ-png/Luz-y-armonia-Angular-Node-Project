import { Component, inject, ViewChild } from '@angular/core';
import { Router } from '@angular/router';
import { ProductService } from '../../../../api/services/productService/productService.service';
import { FormProductsComponent } from "../form-products-component/form-products-component";
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';

@Component({
  selector: 'app-agregar-producto-component',
  imports: [FormProductsComponent, ToastModule],
  providers: [MessageService],
  templateUrl: './agregar-producto-component.html',
  styleUrl: './agregar-producto-component.css',
})
export class AgregarProductoComponent {

  private productoService = inject(ProductService);
  private messageService = inject(MessageService);
  private router = inject(Router);
  @ViewChild(FormProductsComponent) formulario?: FormProductsComponent;
  guardando = false;

  crearProducto(formData: FormData){
    if(this.guardando) return;
    this.guardando = true;

    this.productoService.createProduct(formData).subscribe({
      next: (res) => {
        this.guardando = false;
        this.formulario?.reiniciar();
        this.messageService.add({
          severity: 'success',
          summary: 'Exito',
          detail: 'Producto creado exitosamente'
        })
        const id = res?.producto?.id;
        if(id){
          setTimeout(() => this.router.navigate([`/producto/${id}`]), 800);
        }
      },
      error: err => {
        this.guardando = false;
        this.messageService.add({
          severity: 'error',
          summary: 'No se pudo agregar el producto',
          detail: err?.error?.message || err?.error?.error || 'Error inesperado'
        })
      }
    });
  }

}
