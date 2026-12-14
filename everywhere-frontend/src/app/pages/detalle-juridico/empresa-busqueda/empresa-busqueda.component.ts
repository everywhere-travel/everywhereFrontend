import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { EmpresaSeleccion } from '../empresa-busqueda.store';

@Component({
  selector: 'app-empresa-busqueda',
  standalone: true,
  templateUrl: './empresa-busqueda.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class EmpresaBusquedaComponent {
  readonly query = input('');
  readonly loading = input(false);
  readonly resultados = input<EmpresaSeleccion[]>([]);
  readonly error = input('');
  readonly searched = input(false);
  readonly origen = input<'LOCAL' | 'EXTERNO'>('LOCAL');
  readonly disabled = input(false);
  readonly queryChange = output<string>();
  readonly buscar = output<boolean>();
  readonly seleccionar = output<EmpresaSeleccion>();
}
