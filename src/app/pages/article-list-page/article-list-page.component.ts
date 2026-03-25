import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Article } from '../../core/models/article.model';
import { ArticleService } from '../../core/services/article.service';

@Component({
  selector: 'app-article-list-page',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './article-list-page.component.html',
  styleUrl: './article-list-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArticleListPageComponent {
  private readonly articleService = inject(ArticleService);

  protected readonly articles = this.articleService.articles;

  protected formatDate(dateValue: string): string {
    return new Intl.DateTimeFormat('ru-RU', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(dateValue));
  }

  protected handleDelete(articleId: string): void {
    const confirmed = window.confirm(
      'Вы уверены, что хотите удалить эту статью?',
    );

    if (!confirmed) {
      return;
    }

    this.articleService.deleteArticle(articleId);
  }
}
