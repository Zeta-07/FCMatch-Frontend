import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  afterNextRender,
  effect,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonRange } from '@ionic/angular/ion-range';
import { imageOutline } from 'ionicons/icons';

const MAX_ZOOM = 4;
const PAN_STEP = 12;

/**
 * Editor de foto de perfil: recorte cuadrado 1:1 con vista circular. El lienzo
 * solo previsualiza; al guardar se envían la imagen original y la región
 * elegida en píxeles de la imagen ya orientada, como define el contrato.
 */
@Component({
  selector: 'fc-avatar-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonButton, IonIcon, IonRange],
  template: `<section class="avatar-editor" aria-labelledby="avatar-editor-title">
    <h2 id="avatar-editor-title">Ajusta tu foto</h2>
    <p class="muted" id="avatar-editor-help">
      Arrastra la imagen o usa las flechas para moverla. Ajusta el zoom con el control o pellizcando
      en pantallas táctiles.
    </p>
    <div
      #stage
      class="editor-stage"
      role="application"
      tabindex="0"
      aria-label="Área de recorte de la foto"
      aria-describedby="avatar-editor-help"
      (pointerdown)="startDrag($event)"
      (pointermove)="drag($event)"
      (pointerup)="endDrag($event)"
      (pointercancel)="endDrag($event)"
      (keydown)="onKey($event)"
    >
      <canvas #canvas aria-hidden="true"></canvas>
      @if (loading()) {
        <p class="editor-loading" role="status">Preparando la foto…</p>
      }
      <span class="editor-ring" aria-hidden="true"></span>
    </div>
    <p class="file-note">La foto se guarda cuadrada y se muestra en círculo.</p>
    <ion-range
      aria-label="Zoom de la foto"
      [min]="1"
      [max]="maxZoom"
      [step]="0.01"
      [value]="zoom()"
      [disabled]="busy() || loading()"
      (ionInput)="setZoom($event.detail.value)"
    >
      <ion-icon slot="start" [icon]="imageIcon" aria-hidden="true" />
    </ion-range>
    @if (busy()) {
      <p role="status">Procesando foto…</p>
    }
    @if (loadError()) {
      <p class="field-error" role="alert">{{ loadError() }}</p>
    }
    @if (error()) {
      <p class="field-error" role="alert">{{ error() }}</p>
    }
    <div class="actions">
      <ion-button (click)="save()" [disabled]="busy() || loading() || !ready()"
        >Guardar foto</ion-button
      >
      <ion-button fill="clear" (click)="dismiss.emit()" [disabled]="busy()">Cancelar</ion-button>
    </div>
  </section>`,
  styles: `
    :host {
      display: block;
    }
    .avatar-editor {
      padding: clamp(1rem, 3vw, 1.5rem);
      border: 1px solid var(--border-subtle);
      border-radius: var(--arena-radius-panel);
      background: var(--bg-surface);
    }
    h2 {
      margin-block: 0 0.5rem;
      font-size: 1.1rem;
    }
    .editor-stage {
      position: relative;
      width: min(100%, 20rem);
      aspect-ratio: 1;
      margin: 1rem auto;
      border: 1px solid var(--border-subtle);
      border-radius: var(--arena-radius-panel);
      background: var(--bg-subtle);
      overflow: hidden;
      touch-action: none;
      cursor: grab;
    }
    .editor-stage:focus-visible {
      outline: 3px solid var(--focus-color);
      outline-offset: 3px;
    }
    canvas {
      display: block;
      width: 100%;
      height: 100%;
    }
    .editor-ring {
      position: absolute;
      inset: 0;
      border-radius: 50%;
      box-shadow: inset 0 0 0 2px var(--color-primary);
      background: radial-gradient(
        circle closest-side,
        transparent 98%,
        color-mix(in srgb, var(--bg-primary) 72%, transparent) 100%
      );
      pointer-events: none;
    }
    .editor-loading {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      margin: 0;
      color: var(--text-secondary);
    }
    .file-note {
      display: block;
      margin: 0;
      color: var(--text-secondary);
      font-size: 0.85rem;
    }
    .field-error {
      margin: 0.5rem 0;
      padding-inline-start: 0.6rem;
      border-inline-start: 3px solid var(--status-danger);
      color: var(--text-primary);
      font-size: 0.875rem;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-block-start: 1rem;
    }
    ion-range {
      --bar-background: var(--border-subtle);
      --bar-background-active: var(--color-primary);
      --knob-background: var(--color-primary);
      --pin-background: var(--color-primary);
      --pin-color: var(--color-on-primary);
      padding-inline: 0;
    }
    @media (width <= 420px) {
      .editor-stage {
        width: 100%;
      }
    }
  `,
})
export class AvatarEditor implements OnDestroy {
  readonly file = input.required<File>();
  readonly busy = input(false);
  readonly error = input('');
  readonly confirm = output<{ crop: string }>();
  readonly dismiss = output<void>();
  readonly maxZoom = MAX_ZOOM;
  readonly imageIcon = imageOutline;
  readonly zoom = signal(1);
  readonly loading = signal(true);
  readonly ready = signal(false);
  readonly loadError = signal('');
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage');
  private source?: ImageBitmap | HTMLImageElement;
  private fallbackUrl?: string;
  private observer?: ResizeObserver;
  private stageSize = 0;
  private offsetX = 0;
  private offsetY = 0;
  private pointers = new Map<number, { x: number; y: number }>();
  private pinch?: { distance: number; zoom: number };
  private loadedFor?: File;

  constructor() {
    afterNextRender(() => {
      this.observer = new ResizeObserver(() => this.resize());
      this.observer.observe(this.stage().nativeElement);
      this.resize();
    });
    effect(() => {
      const file = this.file();
      if (file === this.loadedFor) return;
      this.loadedFor = file;
      void this.load(file);
    });
  }

  ngOnDestroy() {
    this.observer?.disconnect();
    this.releaseSource();
  }

  setZoom(value: number | { lower: number; upper: number }) {
    const next = typeof value === 'number' ? value : value.lower;
    if (!Number.isFinite(next)) return;
    this.zoom.set(Math.min(MAX_ZOOM, Math.max(1, next)));
    this.clampOffsets();
    this.draw();
  }

  startDrag(event: PointerEvent) {
    if (this.busy() || this.loading()) return;
    event.preventDefault();
    this.stage().nativeElement.setPointerCapture(event.pointerId);
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (this.pointers.size === 2) {
      const [first, second] = [...this.pointers.values()];
      this.pinch = {
        distance: Math.hypot(first!.x - second!.x, first!.y - second!.y),
        zoom: this.zoom(),
      };
    }
  }

  drag(event: PointerEvent) {
    const previous = this.pointers.get(event.pointerId);
    if (!previous) return;
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (this.pointers.size === 2 && this.pinch) {
      const [first, second] = [...this.pointers.values()];
      const distance = Math.hypot(first!.x - second!.x, first!.y - second!.y);
      if (this.pinch.distance > 0) this.setZoom((this.pinch.zoom * distance) / this.pinch.distance);
      return;
    }
    this.offsetX += event.clientX - previous.x;
    this.offsetY += event.clientY - previous.y;
    this.clampOffsets();
    this.draw();
  }

  endDrag(event: PointerEvent) {
    this.pointers.delete(event.pointerId);
    if (this.pointers.size < 2) this.pinch = undefined;
  }

  onKey(event: KeyboardEvent) {
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-PAN_STEP, 0],
      ArrowRight: [PAN_STEP, 0],
      ArrowUp: [0, -PAN_STEP],
      ArrowDown: [0, PAN_STEP],
    };
    if (moves[event.key]) {
      event.preventDefault();
      const [dx, dy] = moves[event.key]!;
      this.offsetX += dx;
      this.offsetY += dy;
      this.clampOffsets();
      this.draw();
      return;
    }
    if (event.key === '+' || event.key === '=') {
      event.preventDefault();
      this.setZoom(this.zoom() + 0.1);
    } else if (event.key === '-') {
      event.preventDefault();
      this.setZoom(this.zoom() - 0.1);
    }
  }

  save() {
    if (!this.source || this.busy() || !this.ready()) return;
    const { width, height } = this.source;
    const scale = this.scale();
    const minSide = Math.min(width, height);
    const size = Math.max(1, Math.min(minSide, Math.floor(minSide / this.zoom())));
    const left = Math.round(
      Math.min(Math.max(0, (width - size) / 2 - this.offsetX / scale), width - size),
    );
    const top = Math.round(
      Math.min(Math.max(0, (height - size) / 2 - this.offsetY / scale), height - size),
    );
    this.confirm.emit({ crop: JSON.stringify({ left, top, size }) });
  }

  private async load(file: File) {
    this.releaseSource();
    this.ready.set(false);
    this.loading.set(true);
    this.loadError.set('');
    this.zoom.set(1);
    this.offsetX = 0;
    this.offsetY = 0;
    try {
      let source: ImageBitmap | HTMLImageElement;
      if (typeof createImageBitmap === 'function') {
        source = await createImageBitmap(file, { imageOrientation: 'from-image' });
      } else {
        const url = URL.createObjectURL(file);
        this.fallbackUrl = url;
        const image = new Image();
        image.src = url;
        await image.decode();
        source = image;
      }
      this.source = source;
      this.resize();
      this.loading.set(false);
      this.ready.set(true);
    } catch {
      this.loading.set(false);
      this.ready.set(false);
      this.loadError.set('No se pudo leer la imagen. Elige otra foto.');
    }
  }

  private releaseSource() {
    if (this.source instanceof ImageBitmap) this.source.close();
    this.source = undefined;
    if (this.fallbackUrl) URL.revokeObjectURL(this.fallbackUrl);
    this.fallbackUrl = undefined;
  }

  private resize() {
    if (!this.source) return;
    const width = this.stage().nativeElement.clientWidth;
    if (!width) return;
    this.stageSize = width;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const canvas = this.canvas().nativeElement;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(width * ratio);
    this.clampOffsets();
    this.draw();
  }

  private scale() {
    if (!this.source || !this.stageSize) return 1;
    return (this.stageSize / Math.min(this.source.width, this.source.height)) * this.zoom();
  }

  private clampOffsets() {
    if (!this.source || !this.stageSize) return;
    const scale = this.scale();
    const maxX = Math.max(0, (this.source.width * scale - this.stageSize) / 2);
    const maxY = Math.max(0, (this.source.height * scale - this.stageSize) / 2);
    this.offsetX = Math.min(maxX, Math.max(-maxX, this.offsetX));
    this.offsetY = Math.min(maxY, Math.max(-maxY, this.offsetY));
  }

  private draw() {
    const source = this.source;
    if (!source || !this.stageSize) return;
    const canvas = this.canvas().nativeElement;
    const context = canvas.getContext('2d');
    if (!context) return;
    const ratio = canvas.width / this.stageSize;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    const scale = this.scale();
    const width = source.width * scale;
    const height = source.height * scale;
    const x = (this.stageSize - width) / 2 + this.offsetX;
    const y = (this.stageSize - height) / 2 + this.offsetY;
    context.imageSmoothingQuality = 'high';
    context.drawImage(source, x, y, width, height);
  }
}
