import { Injectable, signal, computed } from '@angular/core';
import { AppDatabase } from '../db/app-db.service';
import { Goal, MonthPerformance, Task, TaskStatus } from '../../shared/models/goal.model';
import { lastMonthKeys, monthKeyToDate, toMonthKey } from '../../shared/utils/month.utils';

function generateId(): string {
  return Math.random().toString(36).substring(2, 9);
}

function toDate(value: Date | string | number): Date {
  return value instanceof Date ? value : new Date(value);
}

function timeOf(value: Date | undefined): number {
  return value ? toDate(value).getTime() : 0;
}

@Injectable({ providedIn: 'root' })
export class GoalsService {
  private _goals = signal<Goal[]>([]);

  readonly isLoading = signal<boolean>(true);

  /** Goals on the main list, newest first. */
  readonly activeGoals = computed(() =>
    this._goals()
      .filter(g => !g.archived)
      .sort((a, b) => timeOf(b.createdAt) - timeOf(a.createdAt)),
  );

  /** Archived goals, most recently archived first. */
  readonly archivedGoals = computed(() =>
    this._goals()
      .filter(g => g.archived)
      .sort((a, b) => timeOf(b.archivedAt) - timeOf(a.archivedAt)),
  );

  constructor(private db: AppDatabase) {
    this.init();
  }

  private async init(): Promise<void> {
    try {
      this._goals.set(await this.db.goals.toArray());
    } finally {
      this.isLoading.set(false);
    }
  }

  async addGoal(title: string): Promise<void> {
    const goal: Goal = { id: generateId(), title, tasks: [], createdAt: new Date() };
    this._goals.set([...this._goals(), goal]);
    await this.db.goals.put(goal);
  }

  async removeGoal(goalId: string): Promise<void> {
    this._goals.set(this._goals().filter(g => g.id !== goalId));
    await this.db.goals.delete(goalId);
  }

  async renameGoal(goalId: string, title: string): Promise<void> {
    await this.applyToGoal(goalId, g => ({ ...g, title }));
  }

  async archiveGoal(goalId: string): Promise<void> {
    await this.applyToGoal(goalId, g => ({ ...g, archived: true, archivedAt: new Date() }));
  }

  async restoreGoal(goalId: string): Promise<void> {
    await this.applyToGoal(goalId, ({ archived, archivedAt, ...rest }) => rest);
  }

  async addTask(goalId: string, title: string): Promise<void> {
    const newTask: Task = { id: generateId(), title, status: 'pending', createdAt: new Date() };
    await this.applyToGoal(goalId, g => ({ ...g, tasks: [...g.tasks, newTask] }));
  }

  async updateTaskStatus(goalId: string, taskId: string, status: TaskStatus): Promise<void> {
    await this.applyToGoal(goalId, g => ({
      ...g,
      tasks: g.tasks.map(t => {
        if (t.id !== taskId) return t;
        const { completedAt, ...rest } = t;
        return status === 'pending' ? { ...rest, status } : { ...rest, status, completedAt: new Date() };
      }),
    }));
  }

  async removeTask(goalId: string, taskId: string): Promise<void> {
    await this.applyToGoal(goalId, g => ({
      ...g,
      tasks: g.tasks.filter(t => t.id !== taskId),
    }));
  }

  /**
   * Tasks marked done or failed in each of the last `months` months, oldest first.
   * Archived goals count too. A task counts in the month it was marked; tasks marked
   * before completion dates were recorded count in their goal's old month.
   */
  getMonthlyPerformance(months: number): MonthPerformance[] {
    const buckets = new Map<string, MonthPerformance>(
      lastMonthKeys(months).map(monthKey => [monthKey, { monthKey, done: 0, failed: 0 }]),
    );
    for (const goal of this._goals()) {
      const fallback = goal.monthKey ? monthKeyToDate(goal.monthKey) : toDate(goal.createdAt);
      for (const task of goal.tasks) {
        if (task.status === 'pending') continue;
        const when = task.completedAt ? toDate(task.completedAt) : fallback;
        const bucket = buckets.get(toMonthKey(when));
        if (!bucket) continue;
        if (task.status === 'done') bucket.done++;
        else bucket.failed++;
      }
    }
    return Array.from(buckets.values());
  }

  private async applyToGoal(goalId: string, transform: (g: Goal) => Goal): Promise<void> {
    let updated: Goal | undefined;
    this._goals.set(this._goals().map(g => {
      if (g.id !== goalId) return g;
      updated = transform(g);
      return updated;
    }));
    if (updated) {
      await this.db.goals.put(updated);
    }
  }
}
