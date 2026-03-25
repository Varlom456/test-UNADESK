import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'articles',
  },
  {
    path: 'articles',
    loadComponent: () =>
      import('./pages/article-list-page/article-list-page.component').then(
        (m) => m.ArticleListPageComponent,
      ),
    title: 'Аннотатор текста',
  },
  {
    path: 'articles/new',
    loadComponent: () =>
      import('./pages/article-editor-page/article-editor-page.component').then(
        (m) => m.ArticleEditorPageComponent,
      ),
    title: 'Создание статьи',
  },
  {
    path: 'articles/:id',
    loadComponent: () =>
      import('./pages/article-view-page/article-view-page.component').then(
        (m) => m.ArticleViewPageComponent,
      ),
    title: 'Просмотр статьи',
  },
  {
    path: 'articles/:id/edit',
    loadComponent: () =>
      import('./pages/article-editor-page/article-editor-page.component').then(
        (m) => m.ArticleEditorPageComponent,
      ),
    title: 'Редактирование статьи',
  },
  {
    path: '**',
    redirectTo: 'articles',
  },
];
