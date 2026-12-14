import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { Observable, Subscription, map, finalize } from 'rxjs';
import { ConsultaPeruService, EmpresaCoincidencia } from '../../core/service/consulta-peru/consulta-peru.service';
import { PersonaJuridicaService } from '../../core/service/juridica/persona-juridica.service';

export interface EmpresaSeleccion extends EmpresaCoincidencia {
  localId?: number;
}

@Injectable()
export class EmpresaBusquedaStore {
  private readonly consultas = inject(ConsultaPeruService);
  private readonly juridicas = inject(PersonaJuridicaService);
  private request?: Subscription;

  readonly query = signal('');
  readonly loading = signal(false);
  readonly resultados = signal<EmpresaSeleccion[]>([]);
  readonly error = signal('');
  readonly searched = signal(false);
  readonly origen = signal<'LOCAL' | 'EXTERNO'>('LOCAL');

  constructor() {
    inject(DestroyRef).onDestroy(() => this.request?.unsubscribe());
  }

  cambiarQuery(value: string): void {
    this.request?.unsubscribe();
    this.query.set(value);
    this.resultados.set([]);
    this.error.set('');
    this.searched.set(false);
  }

  buscar(externa: boolean): void {
    if (this.loading()) return;
    const query = this.query().trim();
    if (query.length < 3 || query.length > 80) {
      this.error.set('Escribe una razón social de 3 a 80 caracteres.');
      return;
    }
    this.request?.unsubscribe();
    this.loading.set(true);
    this.error.set('');
    this.searched.set(false);
    this.resultados.set([]);
    this.origen.set(externa ? 'EXTERNO' : 'LOCAL');
    const source: Observable<EmpresaSeleccion[]> = externa
      ? this.consultas.buscarRazonSocial(query).pipe(map(response => response.resultados))
      : this.juridicas.getDropdown(query).pipe(map(empresas => empresas.map(empresa => ({
          localId: empresa.id, ruc: empresa.ruc ?? '', razonSocial: empresa.razonSocial ?? ''
        }))));
    this.request = source.pipe(finalize(() => this.loading.set(false))).subscribe({
      next: resultados => {
        this.resultados.set(resultados);
        this.searched.set(true);
      },
      error: err => {
        const status = err.status;
        const message = status === 429 ? 'Se alcanzó el límite de consultas. Intenta más tarde.'
          : status === 401 || status === 403 ? 'No tienes acceso a esta consulta.'
          : status === 504 ? 'El servicio no respondió a tiempo. Puedes completar el formulario manualmente.'
          : 'No se pudo realizar la búsqueda. Puedes completar el formulario manualmente.';
        this.error.set(status === 503 && typeof err.error?.detail === 'string' ? err.error.detail : message);
      }
    });
  }
}
