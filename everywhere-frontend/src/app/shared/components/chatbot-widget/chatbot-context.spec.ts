import { TestBed } from '@angular/core/testing';
import { of, BehaviorSubject, Subject } from 'rxjs';
import { ChatbotWidgetComponent } from './chatbot-widget.component';
import { AsistenteService } from '../../../core/service/asistente/asistente.service';
import { AuthServiceService } from '../../../core/service/auth/auth.service';

describe('EveryBot bounded conversation context', () => {
  it('sends the last twelve previous messages without mixing in the new question', () => {
    const api=jasmine.createSpyObj('AsistenteService',['sendMessage']);
    api.sendMessage.and.returnValue(of({reply:'Respuesta'}));
    TestBed.configureTestingModule({providers:[{provide:AsistenteService,useValue:api},
      {provide:AuthServiceService,useValue:{getUser:()=>null}}]});
    const widget=TestBed.runInInjectionContext(()=>new ChatbotWidgetComponent());
    for(let i=0;i<20;i++) widget.messages.push({sender:i%2?'bot':'user',text:`mensaje-${i}`,time:''});
    widget.sendMessage('y el ultimo');
    const [message,history]=api.sendMessage.calls.mostRecent().args;
    expect(message).toBe('y el ultimo');expect(history.length).toBe(12);
    expect(history[0].text).toBe('mensaje-8');expect(history[11].text).toBe('mensaje-19');
    expect(history.some((entry:{text:string})=>entry.text==='y el ultimo')).toBeFalse();
    widget.ngOnDestroy();
  });
  it('clears history and cancels pending replies when the signed-in account changes', () => {
    const users=new BehaviorSubject<any>({id:1,name:'Prueba'});
    const reply=new Subject<any>();
    const api=jasmine.createSpyObj('AsistenteService',['sendMessage']);
    api.sendMessage.and.returnValue(reply);
    TestBed.configureTestingModule({providers:[{provide:AsistenteService,useValue:api},
      {provide:AuthServiceService,useValue:{currentUser$:users.asObservable()}}]});
    const widget=TestBed.runInInjectionContext(()=>new ChatbotWidgetComponent());
    widget.ngOnInit();widget.sendMessage('pregunta anterior');
    users.next({id:2,name:'Prueba'});
    reply.next({reply:'Respuesta de la cuenta anterior'});
    expect(widget.messages.length).toBe(1);
    expect(widget.messages.some(message=>message.text.includes('cuenta anterior'))).toBeFalse();
    expect(widget.isLoading).toBeFalse();
    users.next(null);expect(widget.messages).toEqual([]);
    widget.ngOnDestroy();
  });
  it('retains the conversation when only profile data changes for the same account', () => {
    const users=new BehaviorSubject<any>({id:1,name:'Prueba'});
    TestBed.configureTestingModule({providers:[{provide:AsistenteService,useValue:{}},
      {provide:AuthServiceService,useValue:{currentUser$:users.asObservable()}}]});
    const widget=TestBed.runInInjectionContext(()=>new ChatbotWidgetComponent());
    widget.ngOnInit();widget.messages.push({sender:'user',text:'pregunta',time:''});
    users.next({id:1,name:'Actualizado'});
    expect(widget.messages.length).toBe(2);widget.ngOnDestroy();
  });

});
