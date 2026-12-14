import { Component, ElementRef, ViewChild, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { GoalsService } from '../../core/services/goals.service';
import { GoalCollapseService } from '../../core/services/goal-collapse.service';
import { ThemeService } from '../../core/services/theme.service';
import { GoalCardComponent } from './components/goal-card/goal-card.component';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';
import { BarChartComponent, BarChartPoint, BarChartSeries } from '../../shared/components/bar-chart/bar-chart.component';
import { Goal, TaskStatus, getGoalsProgress } from '../../shared/models/goal.model';
import { monthLabel } from '../../shared/utils/month.utils';

type GoalsTab = 'goals' | 'performance' | 'archive';

@Component({
  selector: 'app-goals',
  standalone: true,
  imports: [FormsModule, GoalCardComponent, ProgressBarComponent, BarChartComponent],
  template: `
    <div class="min-h-screen bg-background">

      <!-- Header + tabs -->
      <header class="sticky top-0 z-10 bg-background/95 backdrop-blur border-b border-border px-4 pt-4 pb-3">
        <div class="max-w-2xl mx-auto">
          <div class="flex items-center gap-3">
            <button
              (click)="router.navigate(['/'])"
              class="p-2 rounded-xl border border-border bg-card hover:bg-secondary transition-colors flex-shrink-0"
              title="Back to home"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
            </button>
            <div class="flex-1 min-w-0">
              <h1 class="font-display font-bold text-2xl text-foreground">Goals</h1>
              <p class="text-xs text-muted-foreground">
                {{ activeGoals().length }} active · {{ archivedGoals().length }} archived
              </p>
            </div>
            <button
              (click)="themeService.toggle()"
              class="p-2 rounded-xl border border-border bg-card hover:bg-secondary transition-colors flex-shrink-0"
              [title]="themeService.isDark() ? 'Switch to light mode' : 'Switch to dark mode'"
            >
              @if (themeService.isDark()) {
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
              } @else {
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
              }
            </button>
          </div>

          <div class="mt-3 grid grid-cols-3 gap-1 p-1 rounded-xl bg-secondary" role="tablist">
            @for (t of tabs; track t.id) {
              <button
                role="tab"
                [attr.aria-selected]="tab() === t.id"
                (click)="tab.set(t.id)"
                class="py-1.5 rounded-lg text-sm font-semibold transition-colors"
                [class.bg-card]="tab() === t.id"
                [class.shadow-sm]="tab() === t.id"
                [class.text-foreground]="tab() === t.id"
                [class.text-muted-foreground]="tab() !== t.id"
              >
                {{ t.label }}
                @if (t.id === 'archive' && archivedGoals().length > 0) {
                  <span class="ml-0.5 text-xs font-medium opacity-70">{{ archivedGoals().length }}</span>
                }
              </button>
            }
          </div>
        </div>
      </header>

      <main class="max-w-2xl mx-auto px-4 py-6 space-y-5">
        @if (goalsService.isLoading()) {
          <div class="flex justify-center items-center py-24">
            <div class="w-8 h-8 rounded-full border-4 border-accent border-t-transparent animate-spin"></div>
          </div>
        } @else {
          @switch (tab()) {

            @case ('goals') {
              <!-- Every active goal in one list -->
              <div class="rounded-2xl border border-border bg-card shadow-sm p-5 space-y-3">
                <div class="flex items-center justify-between gap-2">
                  <h2 class="font-display font-semibold text-base">Overall Progress</h2>
                  <div class="flex items-center gap-2">
                    <span class="text-2xl font-display font-bold text-accent">{{ progress().overallProgress }}%</span>
                    <button
                      (click)="toggleAddGoal()"
                      class="p-1.5 rounded-lg transition-colors flex-shrink-0"
                      [class.bg-accent]="showAddGoal"
                      [class.text-accent-foreground]="showAddGoal"
                      [class.text-muted-foreground]="!showAddGoal"
                      [class.hover:bg-secondary]="!showAddGoal"
                      title="Add goal"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                    </button>
                  </div>
                </div>

                <app-progress-bar [value]="progress().overallProgress" size="lg"></app-progress-bar>

                <div class="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  <span class="text-muted-foreground">{{ progress().totalTasks }} tasks</span>
                  <span class="text-success font-medium">✓ {{ progress().doneTasks }} done</span>
                  @if (progress().failedTasks > 0) {
                    <span class="text-destructive font-medium">✗ {{ progress().failedTasks }} failed</span>
                  }
                </div>

                @if (showAddGoal) {
                  <div class="pt-1 flex items-center gap-2">
                    <input
                      #goalInput
                      [(ngModel)]="newGoalTitle"
                      (keydown.enter)="submitGoal()"
                      (keydown.escape)="cancelAddGoal()"
                      placeholder="Goal name..."
                      class="flex-1 min-w-0 font-display font-medium text-sm rounded-xl border border-border bg-background px-4 py-2.5 outline-none focus:ring-2 focus:ring-accent/50 placeholder:text-muted-foreground placeholder:font-normal"
                    />
                    <button
                      (click)="submitGoal()"
                      [disabled]="!newGoalTitle.trim()"
                      class="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
                    >
                      Add
                    </button>
                  </div>
                }
              </div>

              @if (progress().totalTasks > 0 && progress().overallProgress >= 100) {
                <div class="rounded-2xl bg-success/10 border border-success/30 p-5 text-center">
                  <div class="text-4xl mb-2">🎉</div>
                  <h3 class="font-display font-bold text-lg text-success">All tasks done!</h3>
                  <p class="text-sm text-muted-foreground mt-1">Archive finished goals to keep your list clean.</p>
                </div>
              }

              @if (activeGoals().length > 0) {
                @if (activeGoals().length > 1) {
                  <div class="flex items-center justify-between gap-3 px-1 -mb-2">
                    <span class="text-xs text-muted-foreground">{{ activeGoals().length }} goals</span>
                    <button
                      (click)="toggleAll(activeGoals())"
                      class="text-xs font-semibold text-muted-foreground hover:text-foreground px-2 py-1 rounded-lg hover:bg-secondary transition-colors flex-shrink-0"
                    >{{ allCollapsed(activeGoals()) ? 'Expand all' : 'Collapse all' }}</button>
                  </div>
                }
                <div class="flex flex-col gap-4">
                  @for (goal of activeGoals(); track goal.id) {
                    <app-goal-card
                      [goal]="goal"
                      (archiveGoal)="goalsService.archiveGoal($event)"
                      (deleteGoal)="onDeleteGoal($event)"
                      (renameGoal)="goalsService.renameGoal(goal.id, $event)"
                      (addTask)="goalsService.addTask($event.goalId, $event.title)"
                      (updateTask)="onUpdateTask($event)"
                      (deleteTask)="goalsService.removeTask($event.goalId, $event.taskId)"
                    ></app-goal-card>
                  }
                </div>
              } @else {
                <div class="text-center py-16 space-y-3">
                  <div class="text-5xl">🎯</div>
                  <h3 class="font-display font-semibold text-lg text-foreground">No goals yet</h3>
                  <p class="text-muted-foreground text-sm">Press <strong>+</strong> above to add your first goal.</p>
                </div>
              }
            }

            @case ('performance') {
              <!-- Tasks done vs failed per month -->
              <div class="flex items-center justify-between gap-3">
                <div>
                  <h2 class="font-display font-semibold text-base">Performance</h2>
                  <p class="text-xs text-muted-foreground">Last {{ range() }} months, archived goals included</p>
                </div>
                <div class="flex gap-1 p-1 rounded-xl bg-secondary flex-shrink-0">
                  @for (r of ranges; track r) {
                    <button
                      (click)="range.set(r)"
                      class="px-3 py-1 rounded-lg text-xs font-semibold transition-colors"
                      [class.bg-card]="range() === r"
                      [class.shadow-sm]="range() === r"
                      [class.text-foreground]="range() === r"
                      [class.text-muted-foreground]="range() !== r"
                    >{{ r }}M</button>
                  }
                </div>
              </div>

              <div class="grid grid-cols-3 gap-3">
                <div class="rounded-2xl border border-border bg-card shadow-sm p-4">
                  <p class="text-xs text-muted-foreground">Success rate</p>
                  <p class="font-display font-bold text-2xl text-foreground mt-1">
                    {{ performance().rate === null ? '—' : performance().rate + '%' }}
                  </p>
                </div>
                <div class="rounded-2xl border border-border bg-card shadow-sm p-4">
                  <p class="text-xs text-muted-foreground">✓ Done</p>
                  <p class="font-display font-bold text-2xl text-foreground mt-1">{{ performance().done }}</p>
                </div>
                <div class="rounded-2xl border border-border bg-card shadow-sm p-4">
                  <p class="text-xs text-muted-foreground">✗ Failed</p>
                  <p class="font-display font-bold text-2xl text-foreground mt-1">{{ performance().failed }}</p>
                </div>
              </div>

              <div class="rounded-2xl border border-border bg-card shadow-sm p-5">
                <h3 class="font-display font-semibold text-sm">Tasks per month</h3>
                <p class="text-xs text-muted-foreground mb-4">Counted in the month a task was marked done or failed</p>
                <app-bar-chart
                  [series]="performanceSeries"
                  [points]="performance().points"
                  [integer]="true"
                  label="Tasks done and failed per month"
                  emptyText="Mark tasks done or failed to see your performance here."
                ></app-bar-chart>
              </div>
            }

            @case ('archive') {
              <!-- Archived goals: read-only, can be restored -->
              @if (archivedGoals().length > 0) {
                <div class="flex items-start justify-between gap-3 px-1 -mb-2">
                  <p class="text-xs text-muted-foreground">
                    Archived goals are hidden from your list but still count in Performance.
                  </p>
                  @if (archivedGoals().length > 1) {
                    <button
                      (click)="toggleAll(archivedGoals())"
                      class="-mt-1 text-xs font-semibold text-muted-foreground hover:text-foreground px-2 py-1 rounded-lg hover:bg-secondary transition-colors flex-shrink-0"
                    >{{ allCollapsed(archivedGoals()) ? 'Expand all' : 'Collapse all' }}</button>
                  }
                </div>
                <div class="flex flex-col gap-4">
                  @for (goal of archivedGoals(); track goal.id) {
                    <app-goal-card
                      [goal]="goal"
                      [archived]="true"
                      (restoreGoal)="goalsService.restoreGoal($event)"
                      (deleteGoal)="onDeleteGoal($event)"
                    ></app-goal-card>
                  }
                </div>
              } @else {
                <div class="text-center py-16 space-y-3">
                  <div class="text-5xl">🗄️</div>
                  <h3 class="font-display font-semibold text-lg text-foreground">Archive is empty</h3>
                  <p class="text-muted-foreground text-sm max-w-xs mx-auto">
                    Use the archive button on a goal to move it here. It leaves your list, but its tasks still count in Performance.
                  </p>
                </div>
              }
            }
          }
        }
      </main>
    </div>
  `,
})
export class GoalsComponent {
  readonly tabs: { id: GoalsTab; label: string }[] = [
    { id: 'goals', label: 'Goals' },
    { id: 'performance', label: 'Performance' },
    { id: 'archive', label: 'Archive' },
  ];
  readonly ranges = [6, 12];

  readonly tab = signal<GoalsTab>('goals');
  readonly range = signal(6);

  newGoalTitle = '';
  showAddGoal = false;

  @ViewChild('goalInput') goalInputRef?: ElementRef<HTMLInputElement>;

  readonly activeGoals = computed(() => this.goalsService.activeGoals());
  readonly archivedGoals = computed(() => this.goalsService.archivedGoals());
  readonly progress = computed(() => getGoalsProgress(this.activeGoals()));

  readonly performanceSeries: BarChartSeries[] = [
    { name: 'Done', symbol: '✓', fillClass: 'fill-success', keyClass: 'bg-success' },
    { name: 'Failed', symbol: '✗', fillClass: 'fill-destructive', keyClass: 'bg-destructive' },
  ];

  readonly performance = computed(() => {
    const months = this.goalsService.getMonthlyPerformance(this.range());
    const done = months.reduce((s, m) => s + m.done, 0);
    const failed = months.reduce((s, m) => s + m.failed, 0);
    const points: BarChartPoint[] = months.map(m => ({
      label: monthLabel(m.monthKey, 'MMM'),
      title: monthLabel(m.monthKey),
      values: [m.done, m.failed],
    }));
    return {
      done,
      failed,
      rate: done + failed > 0 ? Math.round((done / (done + failed)) * 100) : null,
      points,
    };
  });

  constructor(
    readonly goalsService: GoalsService,
    readonly themeService: ThemeService,
    readonly router: Router,
    private readonly collapse: GoalCollapseService,
  ) {}

  allCollapsed(goals: Goal[]): boolean {
    return goals.length > 0 && goals.every(g => this.collapse.isCollapsed(g.id));
  }

  /** Collapse every card, or expand them all when they are all collapsed. */
  toggleAll(goals: Goal[]): void {
    this.collapse.set(goals.map(g => g.id), !this.allCollapsed(goals));
  }

  onDeleteGoal(goalId: string): void {
    this.goalsService.removeGoal(goalId);
    this.collapse.set([goalId], false);
  }

  toggleAddGoal(): void {
    this.showAddGoal = !this.showAddGoal;
    if (this.showAddGoal) {
      setTimeout(() => this.goalInputRef?.nativeElement.focus(), 0);
    } else {
      this.newGoalTitle = '';
    }
  }

  cancelAddGoal(): void {
    this.showAddGoal = false;
    this.newGoalTitle = '';
  }

  submitGoal(): void {
    const title = this.newGoalTitle.trim();
    if (!title) return;
    this.goalsService.addGoal(title);
    this.newGoalTitle = '';
    this.showAddGoal = false;
  }

  onUpdateTask(event: { goalId: string; taskId: string; status: TaskStatus }): void {
    this.goalsService.updateTaskStatus(event.goalId, event.taskId, event.status);
  }
}
