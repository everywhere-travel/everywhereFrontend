import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { SidebarComponent, SidebarMenuItem } from './sidebar.component';
import { AuthServiceService } from '../../../core/service/auth/auth.service';
import { ExchangeService } from '../../../core/service/exchange/exchange.service';

describe('Sidebar navigation regression', () => {
  let fixture: ComponentFixture<SidebarComponent>;
  let component: SidebarComponent;
  let navigate: jasmine.Spy;
  const leaf: SidebarMenuItem = {id:'test',title:'Destino de prueba',icon:'',route:'/profile'};
  const group: SidebarMenuItem = {id:'group',title:'Grupo de prueba',icon:'',children:[leaf]};
  beforeEach(async () => {
    await TestBed.configureTestingModule({imports:[SidebarComponent],providers:[provideRouter([]),
      {provide:AuthServiceService,useValue:{getUser:()=>null}},
      {provide:ExchangeService,useValue:{getExchangeRates:()=>of(null)}}]}).compileComponents();
    navigate=spyOn(TestBed.inject(Router),'navigate').and.resolveTo(true);
    fixture=TestBed.createComponent(SidebarComponent);
    component=fixture.componentInstance;
    fixture.detectChanges();
  });
  it('navigates a leaf link without a parent click callback', () => {
    component.menuItems=[leaf]; fixture.detectChanges();
    fixture.nativeElement.querySelector('nav button').click();
    expect(navigate).toHaveBeenCalledOnceWith([leaf.route]);
  });
  it('navigates a collapsed leaf link exactly once', () => {
    component.isCollapsed=true; component.menuItems=[leaf]; fixture.detectChanges();
    const event=spyOn(component.itemClick,'emit');
    fixture.nativeElement.querySelector('nav button').click();
    expect(navigate).toHaveBeenCalledOnceWith([leaf.route]);
    expect(event).not.toHaveBeenCalled();
  });
  it('expands the sidebar and reveals a collapsed group including active groups', () => {
    component.isCollapsed=true; component.expandedItems.add(group.id);
    component.menuItems=[group];
    component.toggleSidebar.subscribe(()=>component.isCollapsed=false);
    fixture.detectChanges();
    fixture.nativeElement.querySelector('nav button').click(); fixture.detectChanges();
    expect(component.isCollapsed).toBeFalse();
    expect(component.isExpanded(group.id)).toBeTrue();
    expect(fixture.nativeElement.querySelector('nav a').textContent).toContain(leaf.title);
    expect(navigate).not.toHaveBeenCalled();
  });
  it('opens and closes groups in the expanded sidebar', () => {
    component.onItemClick(group); expect(component.isExpanded(group.id)).toBeTrue();
    component.onItemClick(group); expect(component.isExpanded(group.id)).toBeFalse();
    expect(navigate).not.toHaveBeenCalled();
  });
  it('retains callbacks for actions without a route', () => {
    const event=spyOn(component.itemClick,'emit');
    const action={id:'action',title:'Acción',icon:''};
    component.onItemClick(action);
    expect(event).toHaveBeenCalledOnceWith(action);
    expect(navigate).not.toHaveBeenCalled();
  });
  it('emits toggle from the menu control', () => {
    const event=spyOn(component.toggleSidebar,'emit');
    fixture.nativeElement.querySelector('button[aria-label="Expandir o contraer menú"]').click();
    expect(event).toHaveBeenCalledTimes(1);
  });
});
