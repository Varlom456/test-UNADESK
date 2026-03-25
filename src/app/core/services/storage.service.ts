import { Injectable } from '@angular/core';
import { Article } from '../models/article.model';

const STORAGE_KEYS = {
  articles: 'text-annotation-spa.articles',
} as const;

@Injectable({ providedIn: 'root' })
export class StorageService {
  getArticles(): Article[] {
    try {
      const rawValue = localStorage.getItem(STORAGE_KEYS.articles);

      if (!rawValue) {
        return [];
      }

      const parsedValue = JSON.parse(rawValue) as unknown;
      return Array.isArray(parsedValue) ? (parsedValue as Article[]) : [];
    } catch (error) {
      console.error('Не удалось прочитать статьи из localStorage.', error);
      return [];
    }
  }

  saveArticles(articles: Article[]): void {
    try {
      localStorage.setItem(STORAGE_KEYS.articles, JSON.stringify(articles));
    } catch (error) {
      console.error('Не удалось сохранить статьи в localStorage.', error);
    }
  }
}
