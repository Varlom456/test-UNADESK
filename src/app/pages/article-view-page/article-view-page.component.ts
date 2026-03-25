import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Annotation } from '../../core/models/annotation.model';
import { ArticleService } from '../../core/services/article.service';
import { clamp } from '../../core/utils/annotation.utils';
import {
  AnnotatedTextComponent,
  AnnotationHoverPayload,
  TextSelectionPayload,
} from '../../features/annotated-text/annotated-text.component';

interface ColorOption {
  value: string;
  label: string;
}

interface TooltipState {
  annotation: Annotation;
  left: number;
  top: number;
}

const COLOR_OPTIONS: ColorOption[] = [
  { value: '#fef08a', label: 'Желтый' },
  { value: '#86efac', label: 'Зеленый' },
  { value: '#93c5fd', label: 'Синий' },
  { value: '#f9a8d4', label: 'Розовый' },
  { value: '#c4b5fd', label: 'Фиолетовый' },
  { value: '#fdba74', label: 'Оранжевый' },
];

@Component({
  selector: 'app-article-view-page',
  standalone: true,
  imports: [FormsModule, RouterLink, AnnotatedTextComponent],
  templateUrl: './article-view-page.component.html',
  styleUrl: './article-view-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArticleViewPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly articleService = inject(ArticleService);

  protected readonly colors = COLOR_OPTIONS;
  protected readonly selectedColor = signal(COLOR_OPTIONS[0].value);
  protected readonly annotationNote = signal('');
  protected readonly pendingSelection = signal<TextSelectionPayload | null>(
    null,
  );
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly successMessage = signal<string | null>(null);
  protected readonly tooltip = signal<TooltipState | null>(null);

  private readonly articleId = signal('');
  protected readonly article = computed(() =>
    this.articleService.getArticleById(this.articleId()),
  );

  ngOnInit(): void {
    const articleId = this.route.snapshot.paramMap.get('id');

    if (!articleId) {
      void this.router.navigate(['/articles']);
      return;
    }

    this.articleId.set(articleId);

    if (!this.article()) {
      void this.router.navigate(['/articles']);
    }
  }

  protected handleSelectionCreated(selection: TextSelectionPayload): void {
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.annotationNote.set('');
    this.selectedColor.set(this.colors[0].value);
    this.pendingSelection.set(selection);
  }

  protected handleSelectionCleared(): void {
    if (!this.pendingSelection()) {
      return;
    }

    this.pendingSelection.set(null);
    this.errorMessage.set(null);
    this.annotationNote.set('');
  }

  protected saveAnnotation(): void {
    const article = this.article();
    const selection = this.pendingSelection();

    if (!article || !selection) {
      return;
    }

    const result = this.articleService.addAnnotation(article.id, {
      selectedText: selection.selectedText,
      note: this.annotationNote(),
      color: this.selectedColor(),
      start: selection.start,
      end: selection.end,
    });

    if (result.error) {
      this.errorMessage.set(result.error);
      return;
    }

    this.successMessage.set(
      'Аннотация сохранена. Наведите курсор на выделенный фрагмент, чтобы увидеть подсказку.',
    );
    this.closeComposer();
  }

  protected closeComposer(): void {
    this.pendingSelection.set(null);
    this.annotationNote.set('');
    this.selectedColor.set(this.colors[0].value);
    this.errorMessage.set(null);
    window.getSelection()?.removeAllRanges();
  }

  protected handleDeleteAnnotation(annotationId: string): void {
    const article = this.article();

    if (!article) {
      return;
    }

    const confirmed = window.confirm('Удалить эту аннотацию?');

    if (!confirmed) {
      return;
    }

    this.articleService.removeAnnotation(article.id, annotationId);
    this.successMessage.set('Аннотация удалена.');
  }

  protected handleAnnotationHovered(payload: AnnotationHoverPayload): void {
    const tooltipWidth = 320;
    const tooltipHeight = 120;
    const gap = 14;

    // Flip left if cursor is near right edge
    const spaceRight = window.innerWidth - payload.clientX;
    const left =
      spaceRight >= tooltipWidth + gap + 16
        ? clamp(
            payload.clientX + gap,
            16,
            window.innerWidth - tooltipWidth - 16,
          )
        : clamp(
            payload.clientX - tooltipWidth - gap,
            16,
            window.innerWidth - tooltipWidth - 16,
          );

    // Flip up if cursor is near bottom edge
    const spaceBelow = window.innerHeight - payload.clientY;
    const top =
      spaceBelow >= tooltipHeight + gap + 16
        ? clamp(
            payload.clientY + gap,
            16,
            window.innerHeight - tooltipHeight - 16,
          )
        : clamp(
            payload.clientY - tooltipHeight - gap,
            16,
            window.innerHeight - tooltipHeight - 16,
          );

    this.tooltip.set({
      annotation: payload.annotation,
      left,
      top,
    });
  }

  protected handleAnnotationHoverEnded(): void {
    this.tooltip.set(null);
  }

  protected formatDate(dateValue: string): string {
    return new Intl.DateTimeFormat('ru-RU', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(dateValue));
  }
}
