import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AromaService } from '../../../../api/services/aromaService/aroma.service';
import { MessageService } from 'primeng/api';
import { Toast } from "primeng/toast";

@Component({
  selector: 'app-agregar-aroma-component',
  imports: [ReactiveFormsModule, Toast],
  providers: [MessageService],
  templateUrl: './agregar-aroma-component.html',
  styleUrl: './agregar-aroma-component.css',
})
export class AgregarAromaComponent {

  private fb = inject(FormBuilder);
  private aromaService = inject(AromaService);
  private messageService = inject(MessageService);

  formAroma = this.fb.group ({
    aroma: ['', [Validators.required, Validators.maxLength(100)]]
  })

  agregarAroma(){
    if(this.formAroma.invalid){
      this.formAroma.markAllAsTouched();
      return;
    }

    const aroma = (this.formAroma.value.aroma!).trim().toUpperCase();

    this.aromaService.create(aroma).subscribe({
      next: () => {
        this.formAroma.reset();
        this.messageService.add({
          severity: 'success',
          summary: 'Exito',
          detail: `Aroma ${aroma} creado`
        })
      },
      error: (err) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error al crear el aroma',
          detail: err?.error?.message || err?.error?.error || 'Error inesperado'
        })
      }
    })
  }

}
