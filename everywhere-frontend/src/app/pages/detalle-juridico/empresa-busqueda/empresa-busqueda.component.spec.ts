import { TestBed, ComponentFixture } from '@angular/core/testing';
import { EmpresaBusquedaComponent } from './empresa-busqueda.component';

describe('EmpresaBusquedaComponent', () => {
  let fixture: ComponentFixture<EmpresaBusquedaComponent>;
  beforeEach(async () => {
    await TestBed.configureTestingModule({imports: [EmpresaBusquedaComponent]}).compileComponents();
    fixture = TestBed.createComponent(EmpresaBusquedaComponent);
    fixture.detectChanges();
  });
  it('requires an explicit external search click', () => {
    const emitted = jasmine.createSpy('search');
    fixture.componentInstance.buscar.subscribe(emitted);
    const buttons: HTMLButtonElement[] = Array.from(fixture.nativeElement.querySelectorAll('button'));
    buttons.find(b => b.textContent?.includes('fuente externa'))!.click();
    expect(emitted).toHaveBeenCalledOnceWith(true);
  });
  it('renders selectable results and emits the selected company', () => {
    const empresa = {ruc:'0'.repeat(11), razonSocial:'Empresa de prueba'};
    fixture.componentRef.setInput('resultados', [empresa]);
    fixture.detectChanges();
    const emitted = jasmine.createSpy('selected');
    fixture.componentInstance.seleccionar.subscribe(emitted);
    fixture.nativeElement.querySelector('li button').click();
    expect(emitted).toHaveBeenCalledOnceWith(empresa);
  });
  it('shows accessible loading and no-results states', () => {
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[aria-busy="true"]')).not.toBeNull();
    fixture.componentRef.setInput('loading', false);
    fixture.componentRef.setInput('searched', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No se encontraron coincidencias');
  });
});
