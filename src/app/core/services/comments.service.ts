import { Injectable, computed, signal } from '@angular/core';
import { AppDatabase } from '../db/app-db.service';
import { CommentEntry } from '../../shared/models/comment.model';

function generateId(): string {
  return Math.random().toString(36).substring(2, 9);
}

@Injectable({ providedIn: 'root' })
export class CommentsService {
  private _comments = signal<CommentEntry[]>([]);
  readonly isLoading = signal(true);

  /** Newest first. */
  readonly comments = computed(() =>
    [...this._comments()].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
  );

  constructor(private db: AppDatabase) {
    this.init();
  }

  private async init(): Promise<void> {
    try {
      this._comments.set(await this.db.comments.toArray());
    } finally {
      this.isLoading.set(false);
    }
  }

  async add(text: string): Promise<void> {
    const comment: CommentEntry = { id: generateId(), text: text.trim(), createdAt: new Date() };
    this._comments.set([...this._comments(), comment]);
    await this.db.comments.put(comment);
  }

  async update(id: string, text: string): Promise<void> {
    let updated: CommentEntry | undefined;
    this._comments.set(this._comments().map(c => {
      if (c.id !== id) return c;
      updated = { ...c, text: text.trim(), updatedAt: new Date() };
      return updated;
    }));
    if (updated) await this.db.comments.put(updated);
  }

  async remove(id: string): Promise<void> {
    this._comments.set(this._comments().filter(c => c.id !== id));
    await this.db.comments.delete(id);
  }
}
