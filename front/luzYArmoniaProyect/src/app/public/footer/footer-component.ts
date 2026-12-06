import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-footer-component',
  imports: [RouterLink],
  templateUrl: './footer-component.html',
  styleUrl: './footer-component.css',
})
export class FooterComponent {

  anio = new Date().getFullYear();

  instagram = 'https://www.instagram.com/luz_.y._armonia/';
  // wa.me necesita el número en formato internacional: 54 (Argentina) + 9 (celular) + número sin el 15.
  whatsapp = 'https://wa.me/5491121931336';
  facebook = 'https://www.facebook.com/mariela.nadin';

}
