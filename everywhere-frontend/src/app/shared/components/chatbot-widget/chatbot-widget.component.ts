import { Component, inject, OnInit, OnDestroy, ViewChild, ElementRef, AfterViewChecked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription, distinctUntilChanged } from 'rxjs';
import { formatEveryBotMarkdown } from './everybot-markdown';
import { AsistenteService } from '../../../core/service/asistente/asistente.service';
import { AuthServiceService } from '../../../core/service/auth/auth.service';

interface Message {
  sender: 'user' | 'bot';
  text: string;
  time: string;
}

@Component({
  selector: 'app-chatbot-widget',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './chatbot-widget.component.html',
  styleUrls: ['./chatbot-widget.component.css']
})
export class ChatbotWidgetComponent implements OnInit, OnDestroy, AfterViewChecked {
  private asistenteService = inject(AsistenteService);
  protected authService = inject(AuthServiceService);
  private subscription = new Subscription();
  private pendingRequest?: Subscription;

  @ViewChild('messagesContainer') private messagesContainer!: ElementRef;

  isOpen = false;
  isExpanded = false;
  isLoading = false;
  inputMessage = '';

  messages: Message[] = [];
  private readonly initialSuggestions: string[] = [
    '💎 ¿Cuál es la cotización más cara?',
    '⏳ ¿Qué cotizaciones vencen pronto?',
    '📊 Total de ventas este mes',
    '📋 ¿Cuántas cotizaciones hay este mes?'
  ];

  suggestions = [...this.initialSuggestions];

  private shouldScroll = false;

  ngOnInit(): void {
    this.subscription.add(this.authService.currentUser$.pipe(
      distinctUntilChanged((previous, current) => previous?.id === current?.id)
    ).subscribe(user => {
      this.pendingRequest?.unsubscribe();
      this.messages = [];
      this.suggestions = [...this.initialSuggestions];
      this.inputMessage = '';
      this.isLoading = false;
      this.isOpen = false;
      this.isExpanded = false;
      this.shouldScroll = false;
      if (user) this.messages.push({
        sender: 'bot',
        text: `¡Hola **${user.name || 'Asesor'}**! Soy **EveryBot**. Puedo consultar datos comerciales según tus permisos. Pregunta por cantidades, fechas de registro, cotizaciones o ventas; puedes continuar con «¿y el último?» sin repetir el tema. Solo realizo lecturas.`,
        time: this.getCurrentTime()
      });
    }));
  }

  ngAfterViewChecked(): void {
    if (this.shouldScroll) {
      this.scrollToBottom();
      this.shouldScroll = false;
    }
  }

  ngOnDestroy(): void {
    this.subscription.unsubscribe();
  }

  toggleChat(): void {
    this.isOpen = !this.isOpen;
    if (!this.isOpen) this.isExpanded = false;
    if (this.isOpen) {
      this.shouldScroll = true;
    }
  }

  sendMessage(textToSend?: string): void {
    const text = (textToSend || this.inputMessage).trim();
    if (!text || this.isLoading) {
      return;
    }

    // Historial de los últimos 12 mensajes; contexto acotado y aislado por conversación
    const history = this.messages.slice(-12).map(m => ({ sender: m.sender, text: m.text }));

    // Agregar mensaje del usuario
    this.messages.push({
      sender: 'user',
      text,
      time: this.getCurrentTime()
    });

    this.inputMessage = '';
    this.isLoading = true;
    this.shouldScroll = true;

    this.pendingRequest = this.asistenteService.sendMessage(text, history).subscribe({
        next: (res) => {
          this.messages.push({
            sender: 'bot',
            text: res.reply || 'No obtuve respuesta en este momento.',
            time: this.getCurrentTime()
          });
          if (res.suggestions && res.suggestions.length > 0) {
            this.suggestions = res.suggestions;
          }
          this.isLoading = false;
          this.shouldScroll = true;
        },
        error: (err) => {
          this.messages.push({
            sender: 'bot',
            text: err.status === 403 ? 'No tienes permisos para consultar esos datos.'
              : err.status === 429 ? 'Se alcanzó el límite de consultas. Intenta de nuevo en un minuto.'
              : '⚠️ No pude completar la consulta. Intenta de nuevo o indica módulo, fechas y filtros.',
            time: this.getCurrentTime()
          });
          this.isLoading = false;
          this.shouldScroll = true;
        }
      });
    this.subscription.add(this.pendingRequest);
  }

  selectSuggestion(suggestion: string): void {
    this.sendMessage(suggestion);
  }

  formatMarkdown(text: string): string {
    return formatEveryBotMarkdown(text);
  }

  private getCurrentTime(): string {
    const now = new Date();
    return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  private scrollToBottom(): void {
    try {
      if (this.messagesContainer) {
        this.messagesContainer.nativeElement.scrollTop = this.messagesContainer.nativeElement.scrollHeight;
      }
    } catch (err) {
      // Ignorar
    }
  }
}
