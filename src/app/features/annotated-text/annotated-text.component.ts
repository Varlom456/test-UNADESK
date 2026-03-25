import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { Annotation } from '../../core/models/annotation.model';
import { AnnotationService } from '../../core/services/annotation.service';
import { AnnotatedSegment, clamp } from '../../core/utils/annotation.utils';

export interface TextSelectionPayload {
  selectedText: string;
  start: number;
  end: number;
  panelLeft: number;
  panelTop: number;
}

export interface AnnotationHoverPayload {
  annotation: Annotation;
  clientX: number;
  clientY: number;
}

@Component({
  selector: 'app-annotated-text',
  standalone: true,
  imports: [],
  templateUrl: './annotated-text.component.html',
  styleUrl: './annotated-text.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnnotatedTextComponent {
  private readonly annotationService = inject(AnnotationService);

  readonly content = input.required<string>();
  readonly annotations = input<Annotation[]>([]);

  readonly selectionCreated = output<TextSelectionPayload>();
  readonly selectionCleared = output<void>();
  readonly annotationHovered = output<AnnotationHoverPayload>();
  readonly annotationHoverEnded = output<void>();

  protected readonly contentRoot =
    viewChild.required<ElementRef<HTMLDivElement>>('contentRoot');
  protected readonly segments = computed(() =>
    this.annotationService.buildSegments(this.content(), this.annotations()),
  );

  protected trackSegment(index: number, segment: AnnotatedSegment): string {
    return segment.annotation?.id ?? `text-${index}`;
  }

  protected handleMouseUp(): void {
    const selection = window.getSelection();
    const root = this.contentRoot().nativeElement;

    if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
      this.selectionCleared.emit();
      return;
    }

    const range = selection.getRangeAt(0);

    if (!root.contains(range.commonAncestorContainer)) {
      this.selectionCleared.emit();
      return;
    }

    const start = this.getOffsetFromRoot(
      root,
      range.startContainer,
      range.startOffset,
    );
    const end = this.getOffsetFromRoot(
      root,
      range.endContainer,
      range.endOffset,
    );
    const selectedText = this.content().slice(start, end);

    if (!selectedText.trim()) {
      this.selectionCleared.emit();
      return;
    }

    const rect = range.getBoundingClientRect();
    const panelWidth = Math.min(420, window.innerWidth - 32);
    const panelHeight = 400;
    const left = clamp(
      rect.left + rect.width / 2 - panelWidth / 2,
      16,
      window.innerWidth - panelWidth - 16,
    );
    const spaceBelow = window.innerHeight - rect.bottom - 16;
    const top =
      spaceBelow >= panelHeight
        ? rect.bottom + 16
        : Math.max(rect.top - panelHeight - 8, 16);

    this.selectionCreated.emit({
      selectedText,
      start,
      end,
      panelLeft: left,
      panelTop: top,
    });
  }

  protected handleAnnotationMouseEnter(
    event: MouseEvent,
    annotation: Annotation,
  ): void {
    this.annotationHovered.emit({
      annotation,
      clientX: event.clientX,
      clientY: event.clientY,
    });
  }

  protected handleAnnotationMouseMove(
    event: MouseEvent,
    annotation: Annotation,
  ): void {
    this.annotationHovered.emit({
      annotation,
      clientX: event.clientX,
      clientY: event.clientY,
    });
  }

  protected handleAnnotationMouseLeave(): void {
    this.annotationHoverEnded.emit();
  }

  protected toSoftColor(color: string): string {
    if (/^#[0-9a-fA-F]{6}$/.test(color)) {
      const red = Number.parseInt(color.slice(1, 3), 16);
      const green = Number.parseInt(color.slice(3, 5), 16);
      const blue = Number.parseInt(color.slice(5, 7), 16);
      return `rgba(${red}, ${green}, ${blue}, 0.28)`;
    }

    return color;
  }

  private getOffsetFromRoot(
    root: HTMLElement,
    container: Node,
    offset: number,
  ): number {
    const measurementRange = document.createRange();
    measurementRange.selectNodeContents(root);
    measurementRange.setEnd(container, offset);
    return measurementRange.toString().length;
  }
}
