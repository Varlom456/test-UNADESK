import { Annotation } from './annotation.model';

export interface Article {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  annotations: Annotation[];
}

export interface ArticleDraft {
  title: string;
  content: string;
}

export interface ArticleSaveResult {
  article: Article;
  removedAnnotationsCount: number;
}
