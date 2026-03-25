import { Annotation } from '../models/annotation.model';

export interface AnnotatedSegment {
  kind: 'text' | 'annotation';
  text: string;
  annotation?: Annotation;
}

export interface ReconcileAnnotationsResult {
  annotations: Annotation[];
  removedAnnotationsCount: number;
}

export function sortAnnotations(annotations: Annotation[]): Annotation[] {
  return [...annotations].sort((left, right) => left.start - right.start);
}

export function overlapsWithExisting(
  candidateStart: number,
  candidateEnd: number,
  annotations: Annotation[],
  ignoredAnnotationId?: string,
): boolean {
  return annotations.some((annotation) => {
    if (annotation.id === ignoredAnnotationId) {
      return false;
    }

    return candidateStart < annotation.end && candidateEnd > annotation.start;
  });
}

export function buildAnnotatedSegments(
  content: string,
  annotations: Annotation[],
): AnnotatedSegment[] {
  const result: AnnotatedSegment[] = [];
  const sortedAnnotations = sortAnnotations(annotations).filter(
    (annotation) =>
      annotation.start >= 0 &&
      annotation.end <= content.length &&
      annotation.start < annotation.end,
  );

  let cursor = 0;

  for (const annotation of sortedAnnotations) {
    if (annotation.start > cursor) {
      result.push({
        kind: 'text',
        text: content.slice(cursor, annotation.start),
      });
    }

    result.push({
      kind: 'annotation',
      text: content.slice(annotation.start, annotation.end),
      annotation,
    });

    cursor = annotation.end;
  }

  if (cursor < content.length) {
    result.push({
      kind: 'text',
      text: content.slice(cursor),
    });
  }

  if (result.length === 0) {
    result.push({
      kind: 'text',
      text: content,
    });
  }

  return result;
}

export function reconcileAnnotationsForContent(
  articleId: string,
  nextContent: string,
  annotations: Annotation[],
): ReconcileAnnotationsResult {
  const reconciled: Annotation[] = [];
  let removedAnnotationsCount = 0;

  for (const annotation of sortAnnotations(annotations)) {
    const resolvedRange = resolveAnnotationRange(
      annotation,
      nextContent,
      reconciled,
    );

    if (!resolvedRange) {
      removedAnnotationsCount += 1;
      continue;
    }

    const textChanged =
      resolvedRange.start !== annotation.start ||
      resolvedRange.end !== annotation.end;

    reconciled.push({
      ...annotation,
      articleId,
      start: resolvedRange.start,
      end: resolvedRange.end,
      updatedAt: textChanged ? new Date().toISOString() : annotation.updatedAt,
    });
  }

  return {
    annotations: reconciled,
    removedAnnotationsCount,
  };
}

function resolveAnnotationRange(
  annotation: Annotation,
  content: string,
  acceptedAnnotations: Annotation[],
): { start: number; end: number } | null {
  const selectedText = annotation.selectedText;

  if (!selectedText.trim()) {
    return null;
  }

  if (
    annotation.start >= 0 &&
    annotation.end <= content.length &&
    annotation.start < annotation.end &&
    content.slice(annotation.start, annotation.end) === selectedText &&
    !overlapsWithExisting(annotation.start, annotation.end, acceptedAnnotations)
  ) {
    return {
      start: annotation.start,
      end: annotation.end,
    };
  }

  const occurrences = findOccurrences(content, selectedText).filter(
    (occurrence) => {
      const end = occurrence + selectedText.length;
      return !overlapsWithExisting(occurrence, end, acceptedAnnotations);
    },
  );

  if (occurrences.length === 0) {
    return null;
  }

  if (occurrences.length === 1) {
    return {
      start: occurrences[0],
      end: occurrences[0] + selectedText.length,
    };
  }

  const sortedByDistance = [...occurrences].sort(
    (left, right) =>
      Math.abs(left - annotation.start) - Math.abs(right - annotation.start),
  );

  const [nearest, secondNearest] = sortedByDistance;

  if (
    secondNearest === undefined ||
    Math.abs(nearest - annotation.start) <
      Math.abs(secondNearest - annotation.start)
  ) {
    return {
      start: nearest,
      end: nearest + selectedText.length,
    };
  }

  return null;
}

function findOccurrences(content: string, selectedText: string): number[] {
  const occurrences: number[] = [];
  let searchIndex = 0;

  while (searchIndex < content.length) {
    const foundIndex = content.indexOf(selectedText, searchIndex);

    if (foundIndex === -1) {
      break;
    }

    occurrences.push(foundIndex);
    searchIndex = foundIndex + 1;
  }

  return occurrences;
}

export function clamp(value: number, min: number, max: number): number {
  if (max <= min) return min;
  return Math.min(Math.max(value, min), max);
}
