import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { EmpresaBusquedaStore } from './empresa-busqueda.store';
import { ConsultaPeruService } from '../../core/service/consulta-peru/consulta-peru.service';
import { PersonaJuridicaService } from '../../core/service/juridica/persona-juridica.service';

describe('EmpresaBusquedaStore', () => {
  let store: EmpresaBusquedaStore;
  let consultas: jasmine.SpyObj<ConsultaPeruService>;
  let juridicas: jasmine.SpyObj<PersonaJuridicaService>;
  beforeEach(() => {
    consultas = jasmine.createSpyObj('ConsultaPeruService', ['buscarRazonSocial']);
    juridicas = jasmine.createSpyObj('PersonaJuridicaService', ['getDropdown']);
    TestBed.configureTestingModule({ providers: [EmpresaBusquedaStore,
      {provide: ConsultaPeruService, useValue: consultas}, {provide: PersonaJuridicaService, useValue: juridicas}] });
    store = TestBed.inject(EmpresaBusquedaStore);
  });

  it('does not spend credits while typing or searching locally', () => {
    store.cambiarQuery('Empresa de prueba');
    expect(consultas.buscarRazonSocial).not.toHaveBeenCalled();
    juridicas.getDropdown.and.returnValue(of([{id: 1, ruc: '0'.repeat(11), razonSocial: 'Empresa de prueba'}] as any));
    store.buscar(false);
    expect(juridicas.getDropdown).toHaveBeenCalledOnceWith('Empresa de prueba');
    expect(store.resultados()[0].localId).toBe(1);
    expect(store.origen()).toBe('LOCAL');
    expect(consultas.buscarRazonSocial).not.toHaveBeenCalled();
  });

  it('validates length before any request', () => {
    for (const query of ['', 'ab', 'a'.repeat(81)]) {
      store.cambiarQuery(query);
      store.buscar(true);
      expect(store.error()).toContain('3 a 80');
    }
    expect(consultas.buscarRazonSocial).not.toHaveBeenCalled();
  });

  it('shows loading, ignores repeated clicks and maps multiple external matches', () => {
    const response = new Subject<any>();
    consultas.buscarRazonSocial.and.returnValue(response);
    store.cambiarQuery('prueba');
    store.buscar(true);
    store.buscar(true);
    expect(store.loading()).toBeTrue();
    expect(consultas.buscarRazonSocial).toHaveBeenCalledTimes(1);
    response.next({resultados: [{ruc:'0'.repeat(11), razonSocial:'Prueba A'}, {ruc:'1'.repeat(11), razonSocial:'Prueba B'}]});
    response.complete();
    expect(store.loading()).toBeFalse();
    expect(store.resultados().length).toBe(2);
    expect(store.origen()).toBe('EXTERNO');
  });

  it('clears stale results and cancels requests when query changes', () => {
    const response = new Subject<any>();
    consultas.buscarRazonSocial.and.returnValue(response);
    store.cambiarQuery('primera');
    store.buscar(true);
    store.cambiarQuery('segunda');
    response.next({resultados: [{ruc:'0'.repeat(11), razonSocial:'Obsoleta'}]});
    expect(store.resultados()).toEqual([]);
    expect(store.searched()).toBeFalse();
    expect(store.loading()).toBeFalse();
  });

  it('represents no matches without an error', () => {
    consultas.buscarRazonSocial.and.returnValue(of({resultados: []}));
    store.cambiarQuery('ausente');
    store.buscar(true);
    expect(store.searched()).toBeTrue();
    expect(store.resultados()).toEqual([]);
    expect(store.error()).toBe('');
  });

  for (const status of [0, 401, 403, 429, 503, 504]) {
    it(`keeps manual entry possible after status ${status}`, () => {
      consultas.buscarRazonSocial.and.returnValue(throwError(() => ({status})));
      store.cambiarQuery('prueba');
      store.buscar(true);
      expect(store.loading()).toBeFalse();
      expect(store.error()).not.toBe('');
      expect(store.resultados()).toEqual([]);
    });
  }
});
