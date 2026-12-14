import { Component, EventEmitter, Output, computed, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { format } from 'date-fns';
import { WalletService } from '../../core/services/wallet.service';
import { BarChartComponent, BarChartPoint, BarChartSeries } from '../../shared/components/bar-chart/bar-chart.component';
import { monthLabel } from '../../shared/utils/month.utils';

/** Bottom sheet with a year's totals: earned, spent, saved, by month and by category. */
@Component({
  selector: 'app-wallet-year-results',
  standalone: true,
  imports: [DecimalPipe, BarChartComponent],
  host: { '(document:keydown.escape)': 'closed.emit()' },
  template: `
    <div class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      (click)="closed.emit()">
      <div class="w-full max-w-md bg-card rounded-2xl shadow-2xl border border-border flex flex-col max-h-[90vh]"
        role="dialog" aria-modal="true" aria-labelledby="year-results-title"
        (click)="$event.stopPropagation()">

        <!-- Header: year + previous / next -->
        <div class="px-5 pt-5 pb-4 border-b border-border flex items-center gap-1 flex-shrink-0">
          <div class="flex-1 min-w-0">
            <h3 id="year-results-title" class="font-display font-bold text-lg">Results {{ year() }}</h3>
            <p class="text-xs text-muted-foreground mt-0.5">{{ periodLabel() }}</p>
          </div>
          <button (click)="step(-1)" [disabled]="!hasPrev()" title="Previous year"
            class="p-1.5 rounded-lg text-muted-foreground hover:bg-secondary disabled:opacity-30 disabled:cursor-not-allowed transition-colors">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
          </button>
          <button (click)="step(1)" [disabled]="!hasNext()" title="Next year"
            class="p-1.5 rounded-lg text-muted-foreground hover:bg-secondary disabled:opacity-30 disabled:cursor-not-allowed transition-colors">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
          </button>
          <button (click)="closed.emit()" title="Close"
            class="p-1.5 ml-1 rounded-lg text-muted-foreground hover:bg-secondary transition-colors">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>

        <div class="flex-1 overflow-y-auto min-h-0 px-5 py-5 space-y-6">

          <!-- Totals -->
          <div class="space-y-3">
            <div class="grid grid-cols-3 gap-2">
              <div class="rounded-xl bg-secondary/60 px-3 py-3 min-w-0">
                <p class="text-xs text-muted-foreground">Earned</p>
                <p class="font-display font-bold text-sm sm:text-base text-success mt-0.5">+{{ summary().totalIncome | number:'1.0-0' }}</p>
              </div>
              <div class="rounded-xl bg-secondary/60 px-3 py-3 min-w-0">
                <p class="text-xs text-muted-foreground">Spent</p>
                <p class="font-display font-bold text-sm sm:text-base text-destructive mt-0.5">-{{ summary().totalExpenses | number:'1.0-0' }}</p>
              </div>
              <div class="rounded-xl bg-secondary/60 px-3 py-3 min-w-0">
                <p class="text-xs text-muted-foreground">Saved</p>
                <p class="font-display font-bold text-sm sm:text-base mt-0.5"
                  [class.text-success]="summary().saved >= 0"
                  [class.text-destructive]="summary().saved < 0">
                  {{ summary().saved >= 0 ? '+' : '' }}{{ summary().saved | number:'1.0-0' }}
                </p>
              </div>
            </div>
            <p class="text-sm text-muted-foreground">
              @if (summary().savingsRate === null) {
                No income recorded for {{ year() }} yet.
              } @else if (summary().saved >= 0) {
                You kept <strong class="text-foreground">{{ summary().savingsRate }}%</strong> of what you earned.
              } @else {
                You spent <strong class="text-foreground">{{ -summary().saved | number:'1.0-0' }}</strong> more than you earned.
              }
            </p>
          </div>

          <!-- By month -->
          <div>
            <h4 class="font-display font-semibold text-sm mb-3">By month</h4>
            <app-bar-chart
              [series]="series"
              [points]="points()"
              [format]="formatAmount"
              [label]="'Earned and spent per month in ' + year()"
              [emptyText]="'No income or expenses in ' + year() + ' yet.'"
            ></app-bar-chart>
          </div>

          <!-- By category -->
          @if (summary().categories.length > 0) {
            <div>
              <h4 class="font-display font-semibold text-sm mb-2">By category</h4>
              <table class="w-full text-[13px] sm:text-sm tabular-nums">
                <thead>
                  <tr class="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                    <th class="text-left font-semibold pb-1.5 pr-2">Name</th>
                    <th class="text-right font-semibold pb-1.5 pl-2">In</th>
                    <th class="text-right font-semibold pb-1.5 pl-2">Out</th>
                    <th class="text-right font-semibold pb-1.5 pl-2">Left</th>
                  </tr>
                </thead>
                <tbody>
                  @for (row of summary().categories; track row.category.id) {
                    <tr class="border-t border-border">
                      <td class="w-full break-words font-medium py-2 pr-2">{{ row.category.name }}</td>
                      <td class="text-right whitespace-nowrap py-2 pl-2">{{ row.income | number:'1.0-0' }}</td>
                      <td class="text-right whitespace-nowrap py-2 pl-2">{{ row.expenses | number:'1.0-0' }}</td>
                      <td class="text-right whitespace-nowrap font-semibold py-2 pl-2"
                        [class.text-success]="row.balance > 0"
                        [class.text-destructive]="row.balance < 0">{{ row.balance | number:'1.0-0' }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }

          @if (summary().carryIn !== 0) {
            <p class="text-xs text-muted-foreground">
              With {{ summary().carryIn | number:'1.0-0' }} carried over from earlier years,
              the total balance is {{ summary().carryIn + summary().saved | number:'1.0-0' }}.
            </p>
          }
        </div>
      </div>
    </div>
  `,
})
export class WalletYearResultsComponent {
  @Output() closed = new EventEmitter<void>();

  readonly year = signal(new Date().getFullYear());
  readonly summary = computed(() => this.walletService.getYearSummary(this.year()));

  readonly series: BarChartSeries[] = [
    { name: 'Earned', symbol: '+', fillClass: 'fill-success', keyClass: 'bg-success' },
    { name: 'Spent', symbol: '−', fillClass: 'fill-destructive', keyClass: 'bg-destructive' },
  ];

  readonly points = computed<BarChartPoint[]>(() =>
    this.summary().months.map(m => ({
      label: monthLabel(m.monthKey, 'MMM'),
      title: monthLabel(m.monthKey),
      values: [m.income, m.expenses],
    })),
  );

  readonly periodLabel = computed(() =>
    this.year() === new Date().getFullYear()
      ? `Year to date: Jan 1 – ${format(new Date(), 'MMM d')}`
      : 'Full year',
  );

  private readonly yearIndex = computed(() => this.walletService.years().indexOf(this.year()));
  readonly hasPrev = computed(() => this.yearIndex() > 0);
  readonly hasNext = computed(() => this.yearIndex() < this.walletService.years().length - 1);

  readonly formatAmount = (value: number): string => Math.round(value).toLocaleString('en-US');

  constructor(private walletService: WalletService) {}

  step(direction: -1 | 1): void {
    const next = this.walletService.years()[this.yearIndex() + direction];
    if (next !== undefined) this.year.set(next);
  }
}
