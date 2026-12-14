import { Component, computed } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { format, isThisYear, isToday, isYesterday } from 'date-fns';
import { CommentsService } from '../../core/services/comments.service';
import { ThemeService } from '../../core/services/theme.service';
import { CommentEntry } from '../../shared/models/comment.model';

interface CommentDay {
  key: string;
  label: string;
  items: CommentEntry[];
}

function dayLabel(date: Date): string {
  if (isToday(date)) return 'Today';
  if (isYesterday(date)) return 'Yesterday';
  return format(date, isThisYear(date) ? 'EEEE, MMMM d' : 'MMMM d, yyyy');
}

/** A dated journal: write a comment, see them grouped by day, newest first. */
@Component({
  selector: 'app-comments',
  standalone: true,
  imports: [DatePipe, FormsModule],
  template: `
    <div class="min-h-screen bg-background">

      <!-- Header -->
      <header class="sticky top-0 z-10 bg-background/95 backdrop-blur border-b border-border px-4 py-4">
        <div class="max-w-2xl mx-auto flex items-center gap-3">
          <button (click)="router.navigate(['/'])"
            class="p-2 rounded-xl border border-border bg-card hover:bg-secondary transition-colors flex-shrink-0"
            title="Back to home">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
          </button>
          <div class="flex-1 min-w-0">
            <h1 class="font-display font-bold text-2xl text-foreground">Comments</h1>
            <p class="text-xs text-muted-foreground">
              {{ commentsService.comments().length }} {{ commentsService.comments().length === 1 ? 'note' : 'notes' }}
            </p>
          </div>
          <button (click)="themeService.toggle()"
            class="p-2 rounded-xl border border-border bg-card hover:bg-secondary transition-colors flex-shrink-0"
            [title]="themeService.isDark() ? 'Switch to light mode' : 'Switch to dark mode'">
            @if (themeService.isDark()) {
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
            } @else {
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
            }
          </button>
        </div>
      </header>

      <main class="max-w-2xl mx-auto px-4 py-6 space-y-6">

        <!-- Composer -->
        <div class="rounded-2xl border border-border bg-card shadow-sm p-4 space-y-3">
          <textarea
            [(ngModel)]="draft"
            (keydown.control.enter)="save()"
            (keydown.meta.enter)="save()"
            rows="3"
            placeholder="Write a comment..."
            class="w-full resize-none text-sm rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:ring-2 focus:ring-accent/50 placeholder:text-muted-foreground"
          ></textarea>
          <div class="flex items-center justify-between gap-3">
            <span class="text-xs text-muted-foreground">{{ today | date:'EEEE, MMMM d' }}</span>
            <button (click)="save()" [disabled]="!draft.trim()"
              class="px-4 py-2 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity">
              Save
            </button>
          </div>
        </div>

        @if (commentsService.isLoading()) {
          <div class="flex justify-center py-16">
            <div class="w-8 h-8 rounded-full border-4 border-accent border-t-transparent animate-spin"></div>
          </div>
        } @else if (days().length === 0) {
          <div class="text-center py-16 space-y-2">
            <p class="text-4xl">💬</p>
            <p class="text-muted-foreground text-sm">No comments yet. Write your first one above.</p>
          </div>
        } @else {
          @for (day of days(); track day.key) {
            <section class="space-y-2">
              <h2 class="px-1 text-xs font-semibold text-muted-foreground uppercase tracking-wide">{{ day.label }}</h2>
              @for (comment of day.items; track comment.id) {
                <div class="rounded-2xl border border-border bg-card shadow-sm p-4">
                  @if (editingId === comment.id) {
                    <textarea
                      [(ngModel)]="editText"
                      (keydown.control.enter)="saveEdit()"
                      (keydown.meta.enter)="saveEdit()"
                      (keydown.escape)="cancelEdit()"
                      rows="4"
                      class="w-full resize-none text-sm rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:ring-2 focus:ring-accent/50"
                    ></textarea>
                    <div class="flex justify-end gap-2 mt-2">
                      <button (click)="cancelEdit()"
                        class="px-3 py-1.5 rounded-lg border border-border text-sm text-muted-foreground hover:bg-secondary transition-colors">
                        Cancel
                      </button>
                      <button (click)="saveEdit()" [disabled]="!editText.trim()"
                        class="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground font-semibold text-sm hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity">
                        Save
                      </button>
                    </div>
                  } @else {
                    <p class="text-sm text-foreground whitespace-pre-wrap break-words">{{ comment.text }}</p>
                    <div class="flex items-center gap-1 mt-3">
                      <span class="flex-1 text-xs text-muted-foreground">
                        {{ comment.createdAt | date:'HH:mm' }}@if (comment.updatedAt) { · edited }
                      </span>
                      <button (click)="startEdit(comment)" title="Edit"
                        class="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors">
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                      </button>
                      <button (click)="commentsService.remove(comment.id)" title="Delete"
                        class="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors">
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
                      </button>
                    </div>
                  }
                </div>
              }
            </section>
          }
        }
      </main>
    </div>
  `,
})
export class CommentsComponent {
  readonly today = new Date();

  draft = '';
  editingId: string | null = null;
  editText = '';

  readonly days = computed<CommentDay[]>(() => {
    const days: CommentDay[] = [];
    for (const comment of this.commentsService.comments()) {
      const key = format(comment.createdAt, 'yyyy-MM-dd');
      const last = days[days.length - 1];
      if (last?.key === key) {
        last.items.push(comment);
      } else {
        days.push({ key, label: dayLabel(comment.createdAt), items: [comment] });
      }
    }
    return days;
  });

  constructor(
    readonly router: Router,
    readonly themeService: ThemeService,
    readonly commentsService: CommentsService,
  ) {}

  async save(): Promise<void> {
    const text = this.draft.trim();
    if (!text) return;
    this.draft = '';
    await this.commentsService.add(text);
  }

  startEdit(comment: CommentEntry): void {
    this.editingId = comment.id;
    this.editText = comment.text;
  }

  cancelEdit(): void {
    this.editingId = null;
    this.editText = '';
  }

  async saveEdit(): Promise<void> {
    const text = this.editText.trim();
    if (!this.editingId || !text) return;
    const id = this.editingId;
    this.cancelEdit();
    await this.commentsService.update(id, text);
  }
}
