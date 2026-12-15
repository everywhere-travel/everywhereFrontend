import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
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
});
