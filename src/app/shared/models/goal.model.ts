export type TaskStatus = 'pending' | 'done' | 'failed';

export interface Task {
  id: string;
  title: string;
  status: TaskStatus;
  note?: string;
  createdAt?: Date;
  /** When the task was marked done or failed. Cleared when it is reset to pending. */
  completedAt?: Date;
}

export interface Goal {
  id: string;
  title: string;
  tasks: Task[];
  createdAt: Date;
  /**
   * Legacy: goals used to belong to a month. Old goals keep it so their finished
   * tasks (which have no completedAt) still count in the right month in Performance.
   */
  monthKey?: string;
  /** Archived goals are hidden from the main list but still count in Performance. */
  archived?: boolean;
  archivedAt?: Date;
}

export interface GoalsProgress {
  totalTasks: number;
  doneTasks: number;
  failedTasks: number;
  overallProgress: number;
}

/** Tasks marked done or failed in one month. */
export interface MonthPerformance {
  monthKey: string;
  done: number;
  failed: number;
}

export function getGoalsProgress(goals: Goal[]): GoalsProgress {
  const allTasks = goals.flatMap(g => g.tasks);
  const totalTasks = allTasks.length;
  const doneTasks = allTasks.filter(t => t.status === 'done').length;
  const failedTasks = allTasks.filter(t => t.status === 'failed').length;
  const overallProgress = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;
  return { totalTasks, doneTasks, failedTasks, overallProgress };
}
