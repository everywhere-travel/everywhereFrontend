import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { SidebarComponent } from '../../shared/components/sidebar/sidebar.component';
import { EmpresaBusquedaComponent } from './empresa-busqueda/empresa-busqueda.component';
import { EmpresaBusquedaStore } from './empresa-busqueda.store';
import { DetalleJuridicoStore } from './detalle-juridico.store';

@Component({
  selector: 'app-detalle-juridico',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, SidebarComponent, EmpresaBusquedaComponent],
  providers: [EmpresaBusquedaStore],
  templateUrl: './detalle-juridico.component.html',
  styleUrls: ['./detalle-juridico.component.css']
})
export class DetalleJuridicoComponent extends DetalleJuridicoStore {}
