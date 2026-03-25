import { Injectable } from '@angular/core';
import { Annotation, AnnotationDraft } from '../models/annotation.model';
import { Article } from '../models/article.model';
import {
  AnnotatedSegment,
  buildAnnotatedSegments,
  overlapsWithExisting,
  reconcileAnnotationsForContent,
  ReconcileAnnotationsResult,
} from '../utils/annotation.utils';

export interface CreateAnnotationResult {
  annotation?: Annotation;
  error?: string;
}

@Injectable({ providedIn: 'root' })
export class AnnotationService {
  buildSegments(
    content: string,
    annotations: Annotation[],
  ): AnnotatedSegment[] {
    return buildAnnotatedSegments(content, annotations);
  }

  createAnnotation(
    article: Article,
    draft: AnnotationDraft,
  ): CreateAnnotationResult {
    const selectedText = draft.selectedText;
    const note = draft.note.trim();

    if (!selectedText.trim()) {
      return { error: 'Выделите текст, прежде чем сохранять аннотацию.' };
    }

    if (!note) {
      return { error: 'Введите текст аннотации.' };
    }

    if (
      draft.start < 0 ||
      draft.end > article.content.length ||
      draft.start >= draft.end
    ) {
      return {
        error: 'Выделенный диапазон больше невалиден. Повторите выделение.',
      };
    }

    if (article.content.slice(draft.start, draft.end) !== selectedText) {
      return {
        error:
          'Текст статьи изменился. Повторите выделение и попробуйте снова.',
      };
    }

    if (overlapsWithExisting(draft.start, draft.end, article.annotations)) {
      return {
        error:
          'Пересекающиеся аннотации не поддерживаются. Выберите другой фрагмент.',
      };
    }

    const now = new Date().toISOString();

    return {
      annotation: {
        id: generateId(),
        articleId: article.id,
        selectedText,
        note,
        color: draft.color,
        start: draft.start,
        end: draft.end,
        createdAt: now,
        updatedAt: now,
      },
    };
  }

  reconcileAnnotations(
    article: Article,
    nextContent: string,
  ): ReconcileAnnotationsResult {
    return reconcileAnnotationsForContent(
      article.id,
      nextContent,
      article.annotations,
    );
  }

  removeAnnotation(
    annotations: Annotation[],
    annotationId: string,
  ): Annotation[] {
    return annotations.filter((annotation) => annotation.id !== annotationId);
  }
}

function generateId(): string {
  return crypto.randomUUID();
}
