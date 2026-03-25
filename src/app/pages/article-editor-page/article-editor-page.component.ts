import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  FormBuilder,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { Annotation } from '../../core/models/annotation.model';
import { AnnotationService } from '../../core/services/annotation.service';
import { ArticleService } from '../../core/services/article.service';
import { clamp } from '../../core/utils/annotation.utils';

interface SelectionState {
  selectedText: string;
  start: number;
  end: number;
  panelLeft: number;
  panelTop: number;
}

interface ColorOption {
  value: string;
  label: string;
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
  selector: 'app-article-editor-page',
  standalone: true,
  imports: [ReactiveFormsModule, FormsModule],
  templateUrl: './article-editor-page.component.html',
  styleUrl: './article-editor-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArticleEditorPageComponent implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly articleService = inject(ArticleService);
  private readonly annotationService = inject(AnnotationService);
  private readonly sanitizer = inject(DomSanitizer);

  protected readonly contentTextareaEl =
    viewChild<ElementRef<HTMLTextAreaElement>>('contentTextarea');
  protected readonly highlightBackdropEl =
    viewChild<ElementRef<HTMLDivElement>>('highlightBackdrop');

  protected readonly isSaving = signal(false);
  protected readonly isEditMode = signal(false);
  protected readonly colors = COLOR_OPTIONS;

  protected readonly draftAnnotations = signal<Annotation[]>([]);
  protected readonly pendingSelection = signal<SelectionState | null>(null);
  protected readonly annotationNote = signal('');
  protected readonly selectedColor = signal(COLOR_OPTIONS[0].value);
  protected readonly composerError = signal<string | null>(null);

  protected readonly form = this.formBuilder.nonNullable.group({
    title: ['', [Validators.required]],
    content: ['', [Validators.required]],
  });

  private articleId: string | null = null;

  protected readonly contentValue = toSignal(
    this.form.controls.content.valueChanges,
    { initialValue: this.form.controls.content.value },
  );

  protected readonly highlightedHtml = computed((): SafeHtml => {
    const content = this.contentValue();
    const anns = this.annotations();
    const segments = this.annotationService.buildSegments(content, anns);
    const html = segments
      .map((seg) => {
        const escaped = seg.text
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
        if (seg.annotation) {
          const color = seg.annotation.color;
          return `<mark style="background:${color};border-radius:3px">${escaped}</mark>`;
        }
        return escaped;
      })
      .join('');
    return this.sanitizer.bypassSecurityTrustHtml(html);
  });

  protected readonly annotations = computed(() => {
    if (this.isEditMode() && this.articleId) {
      return (
        this.articleService.getArticleById(this.articleId)?.annotations ?? []
      );
    }
    return this.draftAnnotations();
  });

  ngOnInit(): void {
    this.articleId = this.route.snapshot.paramMap.get('id');
    this.isEditMode.set(Boolean(this.articleId));

    if (!this.articleId) {
      return;
    }

    const article = this.articleService.getArticleById(this.articleId);

    if (!article) {
      void this.router.navigate(['/articles']);
      return;
    }

    this.form.setValue({
      title: article.title,
      content: article.content,
    });
  }

  protected readonly pageTitle = computed(() =>
    this.isEditMode() ? 'Редактирование статьи' : 'Создание статьи',
  );

  protected readonly pageSubtitle = computed(() =>
    this.isEditMode()
      ? 'Измените заголовок или текст статьи. Аннотации можно добавлять прямо здесь — выделите нужный фрагмент в поле текста.'
      : 'Создайте статью. После ввода текста выделяйте фрагменты мышью прямо в поле — появится панель создания аннотации.',
  );

  protected readonly submitLabel = computed(() =>
    this.isEditMode() ? 'Сохранить' : 'Создать',
  );

  protected showError(controlName: 'title' | 'content'): boolean {
    const control = this.form.controls[controlName];
    return control.invalid && (control.dirty || control.touched);
  }

  protected syncHighlightScroll(): void {
    const textarea = this.contentTextareaEl()?.nativeElement;
    const backdrop = this.highlightBackdropEl()?.nativeElement;
    if (textarea && backdrop) {
      backdrop.scrollTop = textarea.scrollTop;
    }
  }

  protected handleContentMouseUp(event: MouseEvent): void {
    const textarea = event.currentTarget as HTMLTextAreaElement;
    const selStart = textarea.selectionStart ?? 0;
    const selEnd = textarea.selectionEnd ?? 0;

    if (selStart === selEnd) {
      if (this.pendingSelection()) {
        this.closeComposer();
      }
      return;
    }

    const selectedText = textarea.value.slice(selStart, selEnd);

    if (!selectedText.trim()) {
      if (this.pendingSelection()) {
        this.closeComposer();
      }
      return;
    }

    const rect = getTextareaSelectionRect(textarea, selStart, selEnd);
    const panelWidth = Math.min(420, window.innerWidth - 32);
    const panelHeight = 420;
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

    this.composerError.set(null);
    this.annotationNote.set('');
    this.selectedColor.set(this.colors[0].value);
    this.pendingSelection.set({
      selectedText,
      start: selStart,
      end: selEnd,
      panelLeft: left,
      panelTop: top,
    });
  }

  protected saveAnnotation(): void {
    const selection = this.pendingSelection();
    if (!selection) {
      return;
    }

    if (this.isEditMode() && this.articleId) {
      const result = this.articleService.addAnnotation(this.articleId, {
        selectedText: selection.selectedText,
        note: this.annotationNote(),
        color: this.selectedColor(),
        start: selection.start,
        end: selection.end,
      });

      if (result.error) {
        this.composerError.set(result.error);
        return;
      }
    } else {
      const content = this.form.controls.content.value;
      const virtualArticle = {
        id: 'draft',
        title: '',
        content,
        createdAt: '',
        updatedAt: '',
        annotations: this.draftAnnotations(),
      };

      const result = this.annotationService.createAnnotation(virtualArticle, {
        selectedText: selection.selectedText,
        note: this.annotationNote(),
        color: this.selectedColor(),
        start: selection.start,
        end: selection.end,
      });

      if (result.error) {
        this.composerError.set(result.error);
        return;
      }

      if (result.annotation) {
        this.draftAnnotations.update((list) => [...list, result.annotation!]);
      }
    }

    this.closeComposer();
  }

  protected closeComposer(): void {
    this.pendingSelection.set(null);
    this.annotationNote.set('');
    this.selectedColor.set(this.colors[0].value);
    this.composerError.set(null);
  }

  protected removeAnnotation(annotationId: string): void {
    if (this.isEditMode() && this.articleId) {
      this.articleService.removeAnnotation(this.articleId, annotationId);
    } else {
      this.draftAnnotations.update((list) =>
        list.filter((a) => a.id !== annotationId),
      );
    }
  }

  protected handleSubmit(): void {
    this.form.markAllAsTouched();

    if (this.form.invalid) {
      return;
    }

    this.isSaving.set(true);
    const draft = {
      title: this.form.controls.title.value,
      content: this.form.controls.content.value,
    };

    if (this.articleId) {
      const result = this.articleService.updateArticle(this.articleId, draft);
      this.isSaving.set(false);

      if (!result) {
        void this.router.navigate(['/articles']);
        return;
      }

      if (result.removedAnnotationsCount > 0) {
        window.alert(
          `После изменения текста было удалено аннотаций: ${result.removedAnnotationsCount}. Их диапазоны больше нельзя было восстановить надежно.`,
        );
      }

      void this.router.navigate(['/articles', this.articleId]);
    } else {
      const result = this.articleService.createArticle(draft);

      for (const annotation of this.draftAnnotations()) {
        this.articleService.addAnnotation(result.article.id, {
          selectedText: annotation.selectedText,
          note: annotation.note,
          color: annotation.color,
          start: annotation.start,
          end: annotation.end,
        });
      }

      this.isSaving.set(false);
      void this.router.navigate(['/articles', result.article.id]);
    }
  }

  protected handleDelete(): void {
    if (!this.articleId) {
      return;
    }

    const confirmed = window.confirm(
      'Вы уверены, что хотите удалить эту статью?',
    );

    if (!confirmed) {
      return;
    }

    this.articleService.deleteArticle(this.articleId);
    void this.router.navigate(['/articles']);
  }

  protected handleCancel(): void {
    if (this.articleId) {
      void this.router.navigate(['/articles', this.articleId]);
      return;
    }

    void this.router.navigate(['/articles']);
  }
}

function getTextareaSelectionRect(
  textarea: HTMLTextAreaElement,
  selStart: number,
  selEnd: number,
): DOMRect {
  const style = window.getComputedStyle(textarea);
  const mirror = document.createElement('div');

  mirror.style.position = 'absolute';
  mirror.style.top = '-9999px';
  mirror.style.left = '-9999px';
  mirror.style.visibility = 'hidden';
  mirror.style.whiteSpace = 'pre-wrap';
  mirror.style.wordBreak = 'break-word';
  mirror.style.overflowWrap = 'break-word';
  mirror.style.fontFamily = style.fontFamily;
  mirror.style.fontSize = style.fontSize;
  mirror.style.fontWeight = style.fontWeight;
  mirror.style.lineHeight = style.lineHeight;
  mirror.style.letterSpacing = style.letterSpacing;
  mirror.style.paddingTop = style.paddingTop;
  mirror.style.paddingRight = style.paddingRight;
  mirror.style.paddingBottom = style.paddingBottom;
  mirror.style.paddingLeft = style.paddingLeft;
  mirror.style.borderTopWidth = style.borderTopWidth;
  mirror.style.borderRightWidth = style.borderRightWidth;
  mirror.style.borderBottomWidth = style.borderBottomWidth;
  mirror.style.borderLeftWidth = style.borderLeftWidth;
  mirror.style.boxSizing = style.boxSizing;
  mirror.style.width = style.width;

  const before = document.createTextNode(textarea.value.slice(0, selStart));
  const span = document.createElement('span');
  span.textContent = textarea.value.slice(selStart, selEnd) || '\u200b';

  mirror.appendChild(before);
  mirror.appendChild(span);
  document.body.appendChild(mirror);

  const mirrorRect = mirror.getBoundingClientRect();
  const spanRect = span.getBoundingClientRect();
  document.body.removeChild(mirror);

  const taRect = textarea.getBoundingClientRect();
  const relTop = spanRect.top - mirrorRect.top;
  const relLeft = spanRect.left - mirrorRect.left;

  const absTop = taRect.top + relTop - textarea.scrollTop;
  const absLeft = taRect.left + relLeft;

  const visibleTop = Math.max(absTop, taRect.top);
  const visibleBottom = Math.min(absTop + spanRect.height, taRect.bottom);

  return new DOMRect(
    absLeft,
    visibleTop,
    spanRect.width,
    Math.max(0, visibleBottom - visibleTop),
  );
}
