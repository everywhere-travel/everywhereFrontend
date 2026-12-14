import { Injectable, OnInit, OnDestroy, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { Subscription, Observable, of, forkJoin } from 'rxjs';
import { catchError, finalize, tap } from 'rxjs/operators';

// Services
import { LoadingService } from '../../core/service/loading.service';
import { PersonaJuridicaService } from '../../core/service/juridica/persona-juridica.service';
import { NaturalJuridicoService } from '../../core/service/NaturalJuridico/natural-juridico.service';
import { CorreoPersonaService } from '../../core/service/CorreoPersona/correo-persona.service';
import { TelefonoPersonaService } from '../../core/service/TelefonoPersona/telefono-persona.service';
import { MenuConfigService, ExtendedSidebarMenuItem } from '../../core/service/menu/menu-config.service';
import { AuthServiceService } from '../../core/service/auth/auth.service';
import { ConfirmService } from '../../core/service/confirm/confirm.service';
import { ToastService } from '../../core/service/toast.service';
import { ConsultaPeruService } from '../../core/service/consulta-peru/consulta-peru.service';
import { Location } from '@angular/common';

// Models
import { PersonaNaturalResponse } from '../../shared/models/Persona/personaNatural.model';
import { PersonaJuridicaResponse, PersonaJuridicaRequest } from '../../shared/models/Persona/personaJuridica.models';
import { CorreoPersonaResponse, CorreoPersonaRequest } from '../../shared/models/CorreoPersona/correoPersona.model';
import { TelefonoPersonaResponse, TelefonoPersonaRequest } from '../../shared/models/TelefonoPersona/telefonoPersona.models';
import { NaturalJuridicaResponse } from '../../shared/models/NaturalJuridica/naturalJuridica.models';

// Components
import { EmpresaBusquedaStore, EmpresaSeleccion } from './empresa-busqueda.store';


interface CodigoPais {
  code: string;
  name: string;
  dialCode: string;
}

function atLeastOneRequired(fieldNames: string[]) {
  return (formGroup: AbstractControl): ValidationErrors | null => {
    const form = formGroup as FormGroup;
    const hasValue = fieldNames.some(fieldName => {
      const control = form.get(fieldName);
      return control && control.value && control.value.trim().length > 0;
    });

    return hasValue ? null : { atLeastOneRequired: true };
  };
}

@Injectable()
export class DetalleJuridicoStore implements OnInit, OnDestroy {

  // Services injection
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private loadingService = inject(LoadingService);
  private personaJuridicaService = inject(PersonaJuridicaService);
  private naturalJuridicoService = inject(NaturalJuridicoService);
  private correoPersonaService = inject(CorreoPersonaService);
  private telefonoPersonaService = inject(TelefonoPersonaService);
  private authService = inject(AuthServiceService);
  private confirmService = inject(ConfirmService);
  private toastService = inject(ToastService);
  private consultaPeruService = inject(ConsultaPeruService);
  private location = inject(Location);
  private fb = inject(FormBuilder);

  // Data properties
  personaId: number | null = null;
  personaJuridica: PersonaJuridicaResponse | null = null;
  clientesAsociados: PersonaNaturalResponse[] = [];
  telefonos: TelefonoPersonaResponse[] = [];
  correos: CorreoPersonaResponse[] = [];
  personaJuridicaForm!: FormGroup;
  showPersonaJuridicaModal = false;
  isCreating: boolean = false;
  isSaving: boolean = false;
  isSearchingRuc: boolean = false;


  codigosPaises: CodigoPais[] = [
    { code: 'PE', name: 'Perú', dialCode: '+51' },
    { code: 'US', name: 'Estados Unidos', dialCode: '+1' },
    { code: 'MX', name: 'México', dialCode: '+52' },
    { code: 'CO', name: 'Colombia', dialCode: '+57' },
    { code: 'AR', name: 'Argentina', dialCode: '+54' },
    { code: 'CL', name: 'Chile', dialCode: '+56' },
    { code: 'EC', name: 'Ecuador', dialCode: '+593' },
    { code: 'BO', name: 'Bolivia', dialCode: '+591' },
    { code: 'VE', name: 'Venezuela', dialCode: '+58' },
    { code: 'BR', name: 'Brasil', dialCode: '+55' },
    { code: 'PY', name: 'Paraguay', dialCode: '+595' },
    { code: 'UY', name: 'Uruguay', dialCode: '+598' },
    { code: 'PA', name: 'Panamá', dialCode: '+507' },
    { code: 'CR', name: 'Costa Rica', dialCode: '+506' },
    { code: 'ES', name: 'España', dialCode: '+34' },
    { code: 'GB', name: 'Reino Unido', dialCode: '+44' },
    { code: 'FR', name: 'Francia', dialCode: '+33' },
    { code: 'DE', name: 'Alemania', dialCode: '+49' },
    { code: 'IT', name: 'Italia', dialCode: '+39' },
    { code: 'CN', name: 'China', dialCode: '+86' },
    { code: 'JP', name: 'Japón', dialCode: '+81' },
    { code: 'KR', name: 'Corea del Sur', dialCode: '+82' },
    { code: 'AU', name: 'Australia', dialCode: '+61' },
    { code: 'CA', name: 'Canadá', dialCode: '+1' }
  ];

  tiposTelefono = [
    { value: 'PRINCIPAL', label: 'Principal' },
    { value: 'SECUNDARIO', label: 'Secundario' }
  ];

  tiposCorreo = [
    { value: 'PRINCIPAL', label: 'Principal' },
    { value: 'SECUNDARIO', label: 'Secundario' }
  ];

  // UI State
  isLoading = false;
  error: string | null = null;
  sidebarCollapsed = false;
  activeTab: 'info' | 'clientes' | 'contacto' = 'info';

  // Forms
  telefonoForm!: FormGroup;
  correoForm!: FormGroup;
  clienteForm!: FormGroup;

  // Modal states
  showTelefonoModal = false;
  showCorreoModal = false;
  showClienteModal = false;
  editingTelefonoId: number | null = null;
  editingCorreoId: number | null = null;

  // Sidebar Configuration
  sidebarMenuItems: ExtendedSidebarMenuItem[] = [];

  private subscriptions = new Subscription();

  private menuConfigService = inject(MenuConfigService);
  readonly busquedaEmpresa = inject(EmpresaBusquedaStore);

  seleccionarEmpresa(empresa: EmpresaSeleccion): void {
    if (empresa.localId) {
      if (this.authService.hasPermission('CLIENTES', 'READ')) {
        this.router.navigate(['/legal/detalle', empresa.localId]);
      } else {
        this.toastService.showWarning('La empresa ya está registrada. Solicita acceso a su ficha.', 'Empresa existente');
      }
      return;
    }
    if (this.isSearchingRuc || this.isSaving) return;
    this.personaJuridicaForm.patchValue({ ruc: empresa.ruc, razonSocial: empresa.razonSocial, direccion: '' });
    this.buscarRuc();
  }

  constructor() {
    this.initializeForms();
  }

  ngOnInit(): void {
    this.sidebarMenuItems = this.menuConfigService.getMenuItems('/legal/detalle/:id');
    this.loadPersonaFromRoute();
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  private initializeForms(): void {
    this.personaJuridicaForm = this.fb.group({
      ruc: [''],
      razonSocial: [''],
      direccion: [''],
      observacion: [''],
    }, {
      validators: atLeastOneRequired(['ruc', 'razonSocial'])
    });

    this.telefonoForm = this.fb.group({
      numero: [''],
      codigoPais: ['+51', [Validators.required]],
      tipo: ['PRINCIPAL', [Validators.required]],
      descripcion: ['']
    });

    this.correoForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      tipo: ['PRINCIPAL', [Validators.required]]
    });

    this.clienteForm = this.fb.group({
      clienteIds: [[], [Validators.required]]
    });
  }

  private loadPersonaFromRoute(): void {
    const idParam = this.route.snapshot.paramMap.get('id');

    if (idParam === 'nuevo') {
      this.isCreating = true;
      this.personaId = null;
      this.isLoading = false;
      this.personaJuridicaForm.reset();
      return;
    }

    if (!idParam || isNaN(Number(idParam))) {
      this.error = 'ID de persona inválido';
      return;
    }

    this.personaId = Number(idParam);
    this.loadPersonaData();
  }

  private loadPersonaData(): void {
    if (!this.personaId) return;

    this.isLoading = true;
    this.loadingService.setLoading(true);


    const subscription = this.personaJuridicaService.getDetalle(this.personaId)
      .pipe(
        tap(data => {
          this.personaJuridica = data.personaJuridica;
          this.telefonos = this.personaJuridica.persona?.telefonos ?? [];
          this.correos = this.personaJuridica.persona?.correos ?? [];
          this.clientesAsociados = data.clientesAsociados;
        }),
        catchError(error => {
          this.error = 'Error al cargar los datos de la persona';
          return of(null);
        }),
        finalize(() => {
          this.isLoading = false;
          this.loadingService.setLoading(false);
        })
      )
      .subscribe();

    this.subscriptions.add(subscription);
  }

  private extractClientesAsociados(naturalJuridicaResponses: NaturalJuridicaResponse[]): PersonaNaturalResponse[] {
    const clientes: PersonaNaturalResponse[] = [];

    naturalJuridicaResponses.forEach(njResponse => {
      if (njResponse.personaNatural) {
        clientes.push(njResponse.personaNatural);
      }
    });

    return clientes;
  }

  private modoCrear(): void {
    this.isCreating = true;
    this.personaId = null;
    this.isLoading = false;

    // Inicializar formularios vacíos
    this.personaJuridicaForm.reset();

  }

  // Navigation methods
  volverAPersonas(): void {
    this.router.navigate(['/people']);
  }

  // Tab management
  setActiveTab(tab: 'info' | 'clientes' | 'contacto'): void {
    this.activeTab = tab;
  }

  setActiveTabFromString(tab: string): void {
    this.setActiveTab(tab as 'info' | 'clientes' | 'contacto');
  }

  // =================================================================
  // SIDEBAR EVENTS
  // =================================================================
  onToggleSidebar(): void {
    this.sidebarCollapsed = !this.sidebarCollapsed;
  }

  onSidebarItemClick(item: ExtendedSidebarMenuItem): void {
    if (item.route) {
      this.router.navigate([item.route]);
    }
  }

  // Utility methods
  getEmpresaNombre(): string {
    if (!this.personaJuridica) return '';
    return `${this.personaJuridica.razonSocial || ''}`.trim();
  }

  getTelefonoCompleto(telefono: TelefonoPersonaResponse): string {
    return `${telefono.codigoPais} ${telefono.numero}`;
  }

  getPaisNombre(dialCode: string): string {
    const pais = this.codigosPaises.find(p => p.dialCode === dialCode);
    return pais ? pais.name : dialCode;
  }

  getTipoTelefonoLabel(tipo: string): string {
    const tipoObj = this.tiposTelefono.find(t => t.value === tipo);
    return tipoObj ? tipoObj.label : tipo;
  }

  getTipoCorreoLabel(tipo: string): string {
    const tipoObj = this.tiposCorreo.find(t => t.value === tipo);
    return tipoObj ? tipoObj.label : tipo;
  }

  buscarRuc(): void {
    if (this.isSearchingRuc || this.isSaving) return;
    const ruc = this.personaJuridicaForm.get('ruc')?.value?.trim();
    if (!ruc) {
      this.toastService.showWarning('Por favor ingrese un número de RUC para consultar.', 'Campo requerido');
      return;
    }
    if (!/^\d{11}$/.test(ruc)) {
      this.toastService.showError('El número de RUC debe contener exactamente 11 dígitos numéricos.', 'RUC Inválido');
      return;
    }

    this.isSearchingRuc = true;
    this.subscriptions.add(this.consultaPeruService.consultarRuc(ruc).pipe(
      finalize(() => this.isSearchingRuc = false)
    ).subscribe({
      next: (res) => {
        if (this.personaJuridicaForm.get('ruc')?.value?.trim() !== ruc) return;
        if (res.encontrado) {
          if (res.razonSocial) {
            this.personaJuridicaForm.patchValue({ razonSocial: res.razonSocial });
          }
          if (res.direccion) {
            this.personaJuridicaForm.patchValue({ direccion: res.direccion });
          }
          if (res.origen === 'LOCAL') {
            this.toastService.showInfo('La empresa ya se encuentra registrada en el sistema local.', 'Datos Locales');
          if (this.isCreating && res.personaJuridicaId && this.authService.hasPermission('CLIENTES', 'READ')) {
            this.router.navigate(['/legal/detalle', res.personaJuridicaId]);
          }
          } else {
            const estadoCondicion = [res.estado, res.condicion].filter(Boolean).join(' - ');
            const info = estadoCondicion ? ` (${estadoCondicion})` : '';
            this.toastService.showSuccess(`Razón social obtenida de SUNAT${info}.`, 'Consulta SUNAT Exitosa');
          }
        } else {
          this.toastService.showWarning(res.mensaje || 'No se encontraron datos para el RUC ingresado.', 'RUC no encontrado');
        }
      },
      error: (err) => {
        const msg = err.error?.detail || err.error?.message || 'Error al conectar con el servicio de consulta.';
        this.toastService.showError(msg, 'Error de Consulta');
      }
    }));
  }

  crearPersonaJuridica(): void {
    if (!this.personaJuridicaForm.valid || this.isSaving || this.isSearchingRuc) {
      if (!this.isSaving) this.markFormGroupTouched(this.personaJuridicaForm);
      return;
    }

    this.isSaving = true;
    this.loadingService.setLoading(true);

    const formValue = this.personaJuridicaForm.value;
    const personaJuridicaData: PersonaJuridicaRequest = {
      ruc: formValue.ruc,
      razonSocial: formValue.razonSocial,
      persona: {
        direccion: formValue.direccion,
        observacion: formValue.observacion
      }
    };

    const subscription = this.personaJuridicaService.save(personaJuridicaData)
      .pipe(
        tap((response) => {
          this.isCreating = false;
          this.personaId = response.id;

          if (this.authService.hasPermission('CLIENTES', 'READ')) {
            // Actualizar la URL sin recargar el componente
            this.router.navigate(['/legal/detalle', response.id], { replaceUrl: true });
            // Cargar los datos de la persona recién creada
            this.loadPersonaData();
          } else {
            this.location.back();
          }
        }),
        catchError(error => {
          this.error = error.status === 409
            ? 'Ya existe una empresa con ese RUC. Búscala en los registros locales.'
            : 'Error al crear la empresa. Por favor intente nuevamente.';
          this.toastService.showError(this.error, 'No se pudo guardar');
          return of(null);
        }),
        finalize(() => {
          this.isSaving = false;
          this.loadingService.setLoading(false);
        })
      )
      .subscribe();

    this.subscriptions.add(subscription);
  }

  private markFormGroupTouched(formGroup: FormGroup): void {
    Object.keys(formGroup.controls).forEach(key => {
      const control = formGroup.get(key);
      control?.markAsTouched();

      if (control instanceof FormGroup) {
        this.markFormGroupTouched(control);
      }
    });
  }

  // Informacion general management
  abrirModalPersonaNatural(): void {
    if (!this.personaJuridica) return;

    this.personaJuridicaForm.patchValue({
      ruc: this.personaJuridica.ruc || '',
      razonSocial: this.personaJuridica.razonSocial || '',
      direccion: this.personaJuridica.persona?.direccion || '',
      observacion: this.personaJuridica.persona?.observacion || '',
    });

    this.showPersonaJuridicaModal = true;
  }

  cerrarModalPersonaJuridica(): void {
    this.showPersonaJuridicaModal = false;
    this.personaJuridicaForm.reset();
  }

  guardarPersonaJuridica(): void {
    if (!this.personaJuridicaForm.valid || !this.personaId || this.isSaving) return;
    this.isSaving = true;

    this.loadingService.setLoading(true);

    const formValue = this.personaJuridicaForm.value;

    // Preparar datos de persona juridica
    const personaJuridicaData: PersonaJuridicaRequest = {
      ruc: formValue.ruc,
      razonSocial: formValue.razonSocial,
      persona: {
        direccion: formValue.direccion,
        observacion: formValue.observacion
      }
    };

    // Actualizar persona juridica
    const updatePersonaJuridica$ = this.personaJuridicaService.update(this.personaId, personaJuridicaData);

    // Ejecutar las operaciones
    const subscription = forkJoin({
      per: updatePersonaJuridica$,
    })
      .pipe(
        tap(() => {
          this.loadPersonaData();
          this.cerrarModalPersonaJuridica();
        }),
        catchError(error => {
          console.error('Error al actualizar:', error);
          this.error = 'Error al actualizar la información';
          return of(null);
        }),
        finalize(() => {
          this.isSaving = false;
          this.loadingService.setLoading(false);
        })
      )
      .subscribe();

    this.subscriptions.add(subscription);
  }

  // Teléfonos management
  abrirModalTelefono(telefono?: TelefonoPersonaResponse): void {
    this.editingTelefonoId = telefono?.id || null;

    if (telefono) {
      this.telefonoForm.patchValue({
        numero: telefono.numero,
        codigoPais: telefono.codigoPais,
        tipo: telefono.tipo,
        descripcion: telefono.descripcion || ''
      });
    } else {
      this.telefonoForm.reset({
        codigoPais: '+51',
        tipo: 'PRINCIPAL'
      });
    }

    this.showTelefonoModal = true;
  }

  cerrarModalTelefono(): void {
    this.showTelefonoModal = false;
    this.editingTelefonoId = null;
    this.telefonoForm.reset({
      codigoPais: '+51',
      tipo: 'PRINCIPAL'
    });
  }

  guardarTelefono(): void {
    if (!this.telefonoForm.valid || !this.personaId || this.isSaving) return;
    this.isSaving = true;

    const telefonoData: TelefonoPersonaRequest = this.telefonoForm.value;

    let operation$: Observable<TelefonoPersonaResponse>;

    const personaBaseId = this.personaJuridica?.persona?.id || this.personaId;

    if (this.editingTelefonoId) {
      operation$ = this.telefonoPersonaService.update(personaBaseId, this.editingTelefonoId, telefonoData);
    } else {
      operation$ = this.telefonoPersonaService.create(personaBaseId, telefonoData);
    }

    const subscription = operation$
      .pipe(
        tap(() => {
          this.loadTelefonos();
          this.cerrarModalTelefono();
        }),
        catchError(error => {
          this.error = 'Error al guardar el teléfono';
          return of(null);
        }),
        finalize(() => {
          this.isSaving = false;
        })
      )
      .subscribe();

    this.subscriptions.add(subscription);
  }

  eliminarTelefono(telefono: TelefonoPersonaResponse): void {
    if (!this.personaId) return;

    this.confirmService.confirm({
      title: 'Eliminar Teléfono',
      message: '¿Está seguro de eliminar este teléfono?',
      type: 'danger'
    }).subscribe(confirmed => {
      if (confirmed) {
        const personaBaseId = this.personaJuridica?.persona?.id || this.personaId;

        const subscription = this.telefonoPersonaService.delete(personaBaseId!, telefono.id)
          .pipe(
            tap(() => this.loadTelefonos()),
            catchError(error => {
              this.error = 'Error al eliminar el teléfono';
              return of(null);
            })
          )
          .subscribe();

        this.subscriptions.add(subscription);
      }
    });
  }

  private loadTelefonos(): void {
    if (!this.personaId) return;

    const personaBaseId = this.personaJuridica?.persona?.id || this.personaId;

    const subscription = this.telefonoPersonaService.findByPersonaId(personaBaseId)
      .subscribe(telefonos => {
        this.telefonos = telefonos;
      });

    this.subscriptions.add(subscription);
  }

  // Correos management
  abrirModalCorreo(correo?: CorreoPersonaResponse): void {
    this.editingCorreoId = correo?.id || null;

    if (correo) {
      this.correoForm.patchValue({
        email: correo.email,
        tipo: correo.tipo
      });
    } else {
      this.correoForm.reset({
        tipo: 'PRINCIPAL'
      });
    }

    this.showCorreoModal = true;
  }

  cerrarModalCorreo(): void {
    this.showCorreoModal = false;
    this.editingCorreoId = null;
    this.correoForm.reset({
      tipo: 'PRINCIPAL'
    });
  }

  guardarCorreo(): void {
    if (!this.correoForm.valid || !this.personaId || this.isSaving) return;
    this.isSaving = true;

    const correoData: CorreoPersonaRequest = this.correoForm.value;

    let operation$: Observable<CorreoPersonaResponse>;

    const personaBaseId = this.personaJuridica?.persona?.id || this.personaId;

    if (this.editingCorreoId) {
      operation$ = this.correoPersonaService.update(personaBaseId, this.editingCorreoId, correoData);
    } else {
      operation$ = this.correoPersonaService.create(personaBaseId, correoData);
    }

    const subscription = operation$
      .pipe(
        tap(() => {
          this.loadCorreos();
          this.cerrarModalCorreo();
        }),
        catchError(error => {
          this.error = 'Error al guardar el correo';
          return of(null);
        }),
        finalize(() => {
          this.isSaving = false;
        })
      )
      .subscribe();

    this.subscriptions.add(subscription);
  }

  eliminarCorreo(correo: CorreoPersonaResponse): void {
    this.confirmService.confirm({
      title: 'Eliminar Correo',
      message: '¿Está seguro de eliminar este correo?',
      type: 'danger'
    }).subscribe(confirmed => {
      if (confirmed) {
        const personaBaseId = this.personaJuridica?.persona?.id || this.personaId;

        const subscription = this.correoPersonaService.delete(correo.id)
          .pipe(
            tap(() => this.loadCorreos()),
            catchError(error => {
              this.error = 'Error al eliminar el correo';
              return of(null);
            })
          )
          .subscribe();

        this.subscriptions.add(subscription);
      }
    });
  }

  private loadCorreos(): void {
    if (!this.personaId) return;

    const personaBaseId = this.personaJuridica?.persona?.id || this.personaId;

    const subscription = this.correoPersonaService.findByPersonaId(personaBaseId)
      .subscribe(correos => {
        this.correos = correos;
      });

    this.subscriptions.add(subscription);
  }

  // Clientes management
  abrirModalCliente(): void {
    this.showClienteModal = true;
  }

  cerrarModalCliente(): void {
    this.showClienteModal = false;
    this.clienteForm.reset({ empresaIds: [] });
    this.error = null;
  }

  private recargarClientesAsociados(): void {
    if (!this.personaId) return;

    const subscription = this.naturalJuridicoService.findByPersonaJuridicaId(this.personaId)
      .pipe(
        tap(result => {
          this.clientesAsociados = this.extractClientesAsociados(result);
        }),
        catchError(error => {
          return of([]);
        })
      )
      .subscribe();

    this.subscriptions.add(subscription);
  }
}
