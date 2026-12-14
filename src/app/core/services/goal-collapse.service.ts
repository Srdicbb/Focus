import { Injectable, signal } from '@angular/core';

const STORAGE_KEY = 'focus-collapsed-goals';

/**
 * Which goal cards are collapsed (tasks hidden). This is view state, not goal data,
 * so it is remembered in this browser only.
 */
@Injectable({ providedIn: 'root' })
export class GoalCollapseService {
  private readonly _collapsed = signal<ReadonlySet<string>>(this.load());

  isCollapsed(goalId: string): boolean {
    return this._collapsed().has(goalId);
  }

  toggle(goalId: string): void {
    this.set([goalId], !this.isCollapsed(goalId));
  }

  /** Collapse or expand the given goals. */
  set(goalIds: string[], collapsed: boolean): void {
    const next = new Set(this._collapsed());
    for (const id of goalIds) {
      if (collapsed) next.add(id);
      else next.delete(id);
    }
    this._collapsed.set(next);
    this.save(next);
  }

  private load(): Set<string> {
    try {
      const ids: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
      return new Set(Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : []);
    } catch {
      return new Set();
    }
  }

  private save(ids: ReadonlySet<string>): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...ids]));
    } catch {
      // Storage unavailable: the state just isn't remembered.
    }
  }
}
