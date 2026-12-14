import { TestBed } from '@angular/core/testing';
import { FormBuilder } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { Location } from '@angular/common';
import { of, Subject, throwError } from 'rxjs';
import { DetalleJuridicoStore } from './detalle-juridico.store';
import { EmpresaBusquedaStore } from './empresa-busqueda.store';
import { ConsultaPeruService } from '../../core/service/consulta-peru/consulta-peru.service';
import { PersonaJuridicaService } from '../../core/service/juridica/persona-juridica.service';
import { NaturalJuridicoService } from '../../core/service/NaturalJuridico/natural-juridico.service';
import { CorreoPersonaService } from '../../core/service/CorreoPersona/correo-persona.service';
import { TelefonoPersonaService } from '../../core/service/TelefonoPersona/telefono-persona.service';
import { LoadingService } from '../../core/service/loading.service';
import { MenuConfigService } from '../../core/service/menu/menu-config.service';
import { AuthServiceService } from '../../core/service/auth/auth.service';
import { ConfirmService } from '../../core/service/confirm/confirm.service';
import { ToastService } from '../../core/service/toast.service';

describe('DetalleJuridicoStore company search integration', () => {
  let store: DetalleJuridicoStore;
  let consultas: jasmine.SpyObj<ConsultaPeruService>;
  let juridicas: jasmine.SpyObj<PersonaJuridicaService>;
  let router: jasmine.SpyObj<Router>;
  let toast: jasmine.SpyObj<ToastService>;
  beforeEach(() => {
    consultas = jasmine.createSpyObj('ConsultaPeruService', ['consultarRuc']);
    juridicas = jasmine.createSpyObj('PersonaJuridicaService', ['save']);
    router = jasmine.createSpyObj('Router', ['navigate']);
    toast = jasmine.createSpyObj('ToastService', ['showWarning', 'showError', 'showInfo', 'showSuccess']);
    TestBed.configureTestingModule({providers: [DetalleJuridicoStore, FormBuilder,
      {provide: EmpresaBusquedaStore, useValue: {}},
      {provide: ConsultaPeruService, useValue: consultas}, {provide: PersonaJuridicaService, useValue: juridicas},
      {provide: Router, useValue: router}, {provide: ActivatedRoute, useValue: {}},
      {provide: AuthServiceService, useValue: {hasPermission: () => true}},
      {provide: LoadingService, useValue: {setLoading: () => {}}},
      {provide: ToastService, useValue: toast}, {provide: Location, useValue: {}},
      {provide: MenuConfigService, useValue: {}}, {provide: ConfirmService, useValue: {}},
      {provide: NaturalJuridicoService, useValue: {}}, {provide: CorreoPersonaService, useValue: {}},
      {provide: TelefonoPersonaService, useValue: {}}]});
    store = TestBed.inject(DetalleJuridicoStore);
    store.isCreating = true;
  });
  afterEach(() => store.ngOnDestroy());

  it('selects external company and reuses RUC lookup to complete address', () => {
    consultas.consultarRuc.and.returnValue(of({ruc:'0'.repeat(11), encontrado:true, origen:'APIPERU', direccion:'Dirección de prueba'}));
    store.seleccionarEmpresa({ruc:'0'.repeat(11), razonSocial:'Empresa de prueba'});
    expect(consultas.consultarRuc).toHaveBeenCalledOnceWith('0'.repeat(11));
    expect(store.personaJuridicaForm.value.razonSocial).toBe('Empresa de prueba');
    expect(store.personaJuridicaForm.value.direccion).toBe('Dirección de prueba');
  });
  it('opens existing local company instead of creating a duplicate', () => {
    store.seleccionarEmpresa({localId:1, ruc:'0'.repeat(11), razonSocial:'Empresa de prueba'});
    expect(router.navigate).toHaveBeenCalledOnceWith(['/legal/detalle',1]);
    expect(juridicas.save).not.toHaveBeenCalled();
    expect(consultas.consultarRuc).not.toHaveBeenCalled();
  });
  it('keeps selected values when RUC lookup fails so manual entry works', () => {
    consultas.consultarRuc.and.returnValue(throwError(() => ({status:503})));
    store.seleccionarEmpresa({ruc:'0'.repeat(11), razonSocial:'Empresa de prueba'});
    expect(store.personaJuridicaForm.value.razonSocial).toBe('Empresa de prueba');
    expect(store.isSearchingRuc).toBeFalse();
    expect(store.personaJuridicaForm.valid).toBeTrue();
  });
  it('ignores stale RUC response when the user changes the field', () => {
    const response = new Subject<any>();
    consultas.consultarRuc.and.returnValue(response);
    store.seleccionarEmpresa({ruc:'0'.repeat(11), razonSocial:'Empresa de prueba'});
    store.personaJuridicaForm.patchValue({ruc:'1'.repeat(11), razonSocial:'Manual'});
    response.next({encontrado:true, razonSocial:'Obsoleta'});
    response.complete();
    expect(store.personaJuridicaForm.value.razonSocial).toBe('Manual');
  });
  it('shows duplicate conflict without logging the payload', () => {
    juridicas.save.and.returnValue(throwError(() => ({status:409})));
    store.personaJuridicaForm.patchValue({ruc:'0'.repeat(11), razonSocial:'Empresa de prueba'});
    store.crearPersonaJuridica();
    expect(store.error).toContain('Ya existe');
    expect(toast.showError).toHaveBeenCalled();
    expect(store.isSaving).toBeFalse();
  });
});
