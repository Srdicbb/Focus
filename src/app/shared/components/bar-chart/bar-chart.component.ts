import { Component, ElementRef, Input, NgZone, OnDestroy, OnInit, computed, signal } from '@angular/core';
import { NgClass } from '@angular/common';

export interface BarChartSeries {
  name: string;
  /** Shown before the name in the legend, so a series never relies on color alone (e.g. '✓'). */
  symbol?: string;
  /** Tailwind fill class for the bars, e.g. 'fill-success'. */
  fillClass: string;
  /** Tailwind background class for the legend and tooltip keys, e.g. 'bg-success'. */
  keyClass: string;
}

export interface BarChartPoint {
  /** Short x-axis label, e.g. 'Mar'. */
  label: string;
  /** Full label for the tooltip and the table, e.g. 'March 2026'. */
  title: string;
  /** One value per series, in series order. */
  values: number[];
}

interface ChartGroup {
  x: number;
  width: number;
  center: number;
  label: string;
  showLabel: boolean;
  aria: string;
  bars: { path: string | null; fillClass: string }[];
}

const PAD_TOP = 12;
const PAD_RIGHT = 4;
const X_AXIS = 22;
const BAR_GAP = 2;
const MAX_BAR = 24;

/** Rough rendered width of a 12px tooltip, to pick a side with room for it. */
function tooltipWidth(title: string, rows: { name: string; value: string }[]): number {
  const rowWidth = Math.max(...rows.map(r => 28 + r.value.length * 6.8 + r.name.length * 6.5));
  return Math.ceil(Math.max(title.length * 6.8, rowWidth)) + 34;
}

/** Clean axis steps (1, 2, 2.5, 5 × 10ⁿ; whole numbers only when `integer`). */
function niceScale(max: number, integer: boolean): { top: number; ticks: number[] } {
  if (max <= 0) return { top: 1, ticks: [0, 1] };
  const rough = max / 4;
  const pow = Math.pow(10, Math.floor(Math.log10(rough)));
  const multiples = integer ? [1, 2, 5, 10] : [1, 2, 2.5, 5, 10];
  let step = multiples.map(m => m * pow).find(s => s >= rough) ?? 10 * pow;
  if (integer) step = Math.max(1, Math.round(step));
  const top = Math.ceil(max / step - 1e-9) * step;
  const ticks: number[] = [];
  for (let i = 0; i * step <= top + step / 1e6; i++) ticks.push(+(i * step).toFixed(6));
  return { top, ticks };
}

function compact(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1e6) return `${+(n / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${+(n / 1e3).toFixed(1)}K`;
  return String(n);
}

/** A column with a 4px rounded data end and a square baseline. */
function barPath(x: number, y: number, w: number, h: number): string {
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}A${r},${r} 0 0 1 ${x + r},${y}H${x + w - r}A${r},${r} 0 0 1 ${x + w},${y + r}V${y + h}Z`;
}

/**
 * Grouped column chart drawn in SVG at its container's width.
 * Tap or hover a column group for its values; "Table" shows every value as text.
 */
@Component({
  selector: 'app-bar-chart',
  standalone: true,
  imports: [NgClass],
  host: { class: 'block' },
  template: `
    <!-- Legend + table toggle -->
    <div class="flex flex-wrap items-center gap-x-4 gap-y-1 mb-3">
      @for (s of seriesList(); track s.name) {
        <span class="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span class="w-2.5 h-2.5 rounded-sm flex-shrink-0" [ngClass]="s.keyClass"></span>
          @if (s.symbol) { <span aria-hidden="true">{{ s.symbol }}</span> }
          {{ s.name }}
        </span>
      }
      <button type="button" (click)="toggleTable()" [attr.aria-pressed]="showTable()"
        class="ml-auto text-xs font-semibold text-muted-foreground hover:text-foreground px-2 py-1 rounded-lg hover:bg-secondary transition-colors">
        {{ showTable() ? 'Chart' : 'Table' }}
      </button>
    </div>

    @if (showTable()) {
      <div class="overflow-x-auto">
        <table class="w-full text-xs">
          <thead>
            <tr class="text-muted-foreground">
              <th class="text-left font-semibold py-1.5 pr-2">{{ categoryLabel }}</th>
              @for (s of seriesList(); track s.name) {
                <th class="text-right font-semibold py-1.5 pl-2">{{ s.name }}</th>
              }
            </tr>
          </thead>
          <tbody>
            @for (p of pointList(); track p.title) {
              <tr class="border-t border-border">
                <td class="py-1.5 pr-2 text-foreground">{{ p.title }}</td>
                @for (v of p.values; track $index) {
                  <td class="py-1.5 pl-2 text-right tabular-nums text-foreground">{{ format(v) }}</td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>
    } @else if (isEmpty()) {
      <div class="flex items-center justify-center text-center px-6 text-sm text-muted-foreground rounded-xl bg-secondary/40"
        [style.height.px]="heightValue()">
        {{ emptyText }}
      </div>
    } @else {
      <div class="relative" [style.height.px]="heightValue()">
        @if (layout(); as l) {
          <svg [attr.width]="l.width" [attr.height]="l.height" [attr.viewBox]="'0 0 ' + l.width + ' ' + l.height"
            role="group" [attr.aria-label]="label" class="block select-none">
            @for (t of l.ticks; track t.label; let first = $first) {
              <line [attr.x1]="l.padLeft" [attr.x2]="l.width - 2" [attr.y1]="t.y" [attr.y2]="t.y"
                stroke-width="1" shape-rendering="crispEdges"
                [attr.class]="first ? 'stroke-muted-foreground/40' : 'stroke-border'" />
              <text [attr.x]="l.padLeft - 6" [attr.y]="t.y" dy="0.32em" text-anchor="end"
                class="fill-muted-foreground tabular-nums" style="font-size: 10px">{{ t.label }}</text>
            }
            @for (g of l.groups; track g.x; let i = $index) {
              @if (active() === i) {
                <rect [attr.x]="g.x + 1" [attr.y]="l.plotTop - 8" [attr.width]="g.width - 2"
                  [attr.height]="l.baseline - l.plotTop + 8" rx="6" class="fill-secondary" />
              }
              @for (b of g.bars; track $index) {
                @if (b.path) { <path [attr.d]="b.path" [attr.class]="b.fillClass" /> }
              }
              @if (g.showLabel) {
                <text [attr.x]="g.center" [attr.y]="l.height - 6" text-anchor="middle"
                  class="fill-muted-foreground" style="font-size: 10px">{{ g.label }}</text>
              }
              <!-- Hit target: the whole column, taller and wider than the bars -->
              <rect [attr.x]="g.x" y="0" [attr.width]="g.width" [attr.height]="l.height" fill="transparent"
                class="cursor-pointer outline-none" tabindex="0" role="button" [attr.aria-label]="g.aria"
                (click)="active.set(i)" (focus)="active.set(i)" (blur)="active.set(null)"
                (pointerenter)="onPointer($event, i)" (pointerleave)="onPointer($event, null)" />
            }
          </svg>

          @if (tooltip(); as tip) {
            <div class="absolute z-10 pointer-events-none rounded-xl border border-border bg-card shadow-lg px-3 py-2 text-xs whitespace-nowrap"
              [ngClass]="{ '-translate-x-1/2': tip.above }"
              [style.top.px]="tip.above ? null : 0"
              [style.bottom]="tip.above ? 'calc(100% + 6px)' : null"
              [style.left.px]="tip.left"
              [style.right.px]="tip.right">
              <p class="font-semibold text-foreground mb-1">{{ tip.title }}</p>
              @for (row of tip.rows; track row.name) {
                <div class="flex items-center gap-2 leading-5">
                  <span class="w-3 h-0.5 rounded-full flex-shrink-0" [ngClass]="row.keyClass"></span>
                  <span class="font-semibold text-foreground tabular-nums">{{ row.value }}</span>
                  <span class="text-muted-foreground">{{ row.name }}</span>
                </div>
              }
            </div>
          }
        }
      </div>
    }
  `,
})
export class BarChartComponent implements OnInit, OnDestroy {
  private readonly _series = signal<BarChartSeries[]>([]);
  private readonly _points = signal<BarChartPoint[]>([]);
  private readonly _integer = signal(false);
  private readonly _height = signal(176);

  @Input({ required: true }) set series(value: BarChartSeries[]) { this._series.set(value); }
  @Input({ required: true }) set points(value: BarChartPoint[]) {
    this._points.set(value);
    this.active.set(null);
  }
  /** Whole-number axis ticks (for counts). */
  @Input() set integer(value: boolean) { this._integer.set(value); }
  /** Height of the plot area in px, x-axis labels included. */
  @Input() set height(value: number) { this._height.set(value); }
  /** Formats values in the tooltip and the table. */
  @Input() format: (value: number) => string = value => value.toLocaleString('en-US');
  /** Accessible name of the chart. */
  @Input() label = 'Bar chart';
  /** Header of the first table column. */
  @Input() categoryLabel = 'Month';
  /** Shown instead of the plot when every value is zero. */
  @Input() emptyText = 'No data yet';

  readonly seriesList = this._series.asReadonly();
  readonly pointList = this._points.asReadonly();
  readonly heightValue = this._height.asReadonly();

  readonly width = signal(0);
  readonly active = signal<number | null>(null);
  readonly showTable = signal(false);

  readonly isEmpty = computed(() => this._points().every(p => p.values.every(v => !v)));

  readonly layout = computed(() => {
    const width = this.width();
    const height = this._height();
    const points = this._points();
    const series = this._series();
    if (width <= 0 || !points.length || !series.length) return null;

    const max = Math.max(0, ...points.flatMap(p => p.values));
    const { top, ticks } = niceScale(max, this._integer());
    const tickLabels = ticks.map(t => (top >= 10000 ? compact(t) : t.toLocaleString('en-US')));
    const padLeft = Math.round(Math.max(...tickLabels.map(t => t.length)) * 6.2) + 10;
    const plotW = Math.max(1, width - padLeft - PAD_RIGHT);
    const plotH = Math.max(1, height - PAD_TOP - X_AXIS);
    const baseline = PAD_TOP + plotH;
    const yOf = (v: number) => baseline - (v / top) * plotH;

    const band = plotW / points.length;
    const barW = Math.max(2, Math.min(MAX_BAR, (band * 0.7 - BAR_GAP * (series.length - 1)) / series.length));
    const groupW = barW * series.length + BAR_GAP * (series.length - 1);
    // Thin out x labels on narrow bands, always keeping the latest one.
    const labelEvery = band >= 22 ? 1 : band >= 11 ? 2 : 3;

    const groups: ChartGroup[] = points.map((p, i) => {
      const x = padLeft + band * i;
      const start = x + (band - groupW) / 2;
      return {
        x,
        width: band,
        center: x + band / 2,
        label: p.label,
        showLabel: (points.length - 1 - i) % labelEvery === 0,
        aria: `${p.title}: ${series.map((s, si) => `${s.name} ${this.format(p.values[si] ?? 0)}`).join(', ')}`,
        bars: series.map((s, si) => {
          const v = p.values[si] ?? 0;
          const h = (Math.max(0, v) / top) * plotH;
          return { fillClass: s.fillClass, path: h > 0 ? barPath(start + si * (barW + BAR_GAP), yOf(v), barW, h) : null };
        }),
      };
    });

    return {
      width,
      height,
      padLeft,
      plotTop: PAD_TOP,
      baseline,
      ticks: ticks.map((t, i) => ({ y: yOf(t), label: tickLabels[i] })),
      groups,
    };
  });

  /** Sits beside the active column so it never hides it; above the plot when neither side has room. */
  readonly tooltip = computed(() => {
    const i = this.active();
    const l = this.layout();
    if (i === null || !l || !l.groups[i]) return null;
    const point = this._points()[i];
    const rows = this._series().map((s, si) => ({ name: s.name, keyClass: s.keyClass, value: this.format(point.values[si] ?? 0) }));
    const width = tooltipWidth(point.title, rows);
    const g = l.groups[i];
    let left: number | null = null;
    let right: number | null = null;
    let above = false;
    if (l.width - (g.x + g.width) >= width + 4) {
      left = g.x + g.width + 4;
    } else if (g.x >= width + 4) {
      right = l.width - g.x + 4;
    } else {
      above = true;
      left = Math.min(Math.max(g.center, width / 2), l.width - width / 2);
    }
    return { left, right, above, title: point.title, rows };
  });

  private resizeObserver?: ResizeObserver;

  constructor(private host: ElementRef<HTMLElement>, private zone: NgZone) {}

  ngOnInit(): void {
    const el = this.host.nativeElement;
    this.width.set(Math.floor(el.clientWidth));
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(entries => {
        const w = Math.floor(entries[0]?.contentRect.width ?? 0);
        if (w !== this.width()) this.zone.run(() => this.width.set(w));
      });
      this.resizeObserver.observe(el);
    }
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
  }

  toggleTable(): void {
    this.active.set(null);
    this.showTable.set(!this.showTable());
  }

  /** Mouse hover shows a column's values; touch uses tap (click/focus) instead. */
  onPointer(event: PointerEvent, index: number | null): void {
    if (event.pointerType === 'mouse') this.active.set(index);
  }
}
