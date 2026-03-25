export interface Annotation {
  id: string;
  articleId: string;
  selectedText: string;
  note: string;
  color: string;
  start: number;
  end: number;
  createdAt: string;
  updatedAt: string;
}

export interface AnnotationDraft {
  selectedText: string;
  note: string;
  color: string;
  start: number;
  end: number;
}
