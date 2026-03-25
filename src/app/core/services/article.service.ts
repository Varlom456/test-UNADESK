import { Injectable, Signal, computed, inject, signal } from '@angular/core';
import { AnnotationDraft } from '../models/annotation.model';
import {
  Article,
  ArticleDraft,
  ArticleSaveResult,
} from '../models/article.model';
import {
  AnnotationService,
  CreateAnnotationResult,
} from './annotation.service';
import { StorageService } from './storage.service';

@Injectable({ providedIn: 'root' })
export class ArticleService {
  private readonly storageService = inject(StorageService);
  private readonly annotationService = inject(AnnotationService);
  private readonly articlesState = signal<Article[]>(
    this.storageService.getArticles(),
  );

  readonly articles = this.articlesState.asReadonly();
  readonly articlesCount: Signal<number> = computed(
    () => this.articlesState().length,
  );

  getArticleById(articleId: string): Article | undefined {
    return this.articlesState().find((article) => article.id === articleId);
  }

  createArticle(draft: ArticleDraft): ArticleSaveResult {
    const now = new Date().toISOString();
    const article: Article = {
      id: crypto.randomUUID(),
      title: draft.title.trim(),
      content: draft.content.trim(),
      createdAt: now,
      updatedAt: now,
      annotations: [],
    };

    this.persist([...this.articlesState(), article]);

    return {
      article,
      removedAnnotationsCount: 0,
    };
  }

  updateArticle(
    articleId: string,
    draft: ArticleDraft,
  ): ArticleSaveResult | undefined {
    const article = this.getArticleById(articleId);

    if (!article) {
      return undefined;
    }

    const nextContent = draft.content.trim();
    const nextTitle = draft.title.trim();
    const now = new Date().toISOString();
    const reconcileResult =
      nextContent === article.content
        ? { annotations: article.annotations, removedAnnotationsCount: 0 }
        : this.annotationService.reconcileAnnotations(article, nextContent);

    const updatedArticle: Article = {
      ...article,
      title: nextTitle,
      content: nextContent,
      annotations: reconcileResult.annotations,
      updatedAt: now,
    };

    this.persist(
      this.articlesState().map((currentArticle) =>
        currentArticle.id === articleId ? updatedArticle : currentArticle,
      ),
    );

    return {
      article: updatedArticle,
      removedAnnotationsCount: reconcileResult.removedAnnotationsCount,
    };
  }

  deleteArticle(articleId: string): boolean {
    const nextArticles = this.articlesState().filter(
      (article) => article.id !== articleId,
    );

    if (nextArticles.length === this.articlesState().length) {
      return false;
    }

    this.persist(nextArticles);
    return true;
  }

  addAnnotation(
    articleId: string,
    draft: AnnotationDraft,
  ): CreateAnnotationResult {
    const article = this.getArticleById(articleId);

    if (!article) {
      return { error: 'Статья не найдена.' };
    }

    const result = this.annotationService.createAnnotation(article, draft);

    if (!result.annotation) {
      return result;
    }

    const updatedArticle: Article = {
      ...article,
      annotations: [...article.annotations, result.annotation],
      updatedAt: new Date().toISOString(),
    };

    this.persist(
      this.articlesState().map((currentArticle) =>
        currentArticle.id === articleId ? updatedArticle : currentArticle,
      ),
    );

    return result;
  }

  removeAnnotation(articleId: string, annotationId: string): boolean {
    const article = this.getArticleById(articleId);

    if (!article) {
      return false;
    }

    const nextAnnotations = this.annotationService.removeAnnotation(
      article.annotations,
      annotationId,
    );

    if (nextAnnotations.length === article.annotations.length) {
      return false;
    }

    const updatedArticle: Article = {
      ...article,
      annotations: nextAnnotations,
      updatedAt: new Date().toISOString(),
    };

    this.persist(
      this.articlesState().map((currentArticle) =>
        currentArticle.id === articleId ? updatedArticle : currentArticle,
      ),
    );

    return true;
  }

  private persist(articles: Article[]): void {
    this.articlesState.set(articles);
    this.storageService.saveArticles(articles);
  }
}
