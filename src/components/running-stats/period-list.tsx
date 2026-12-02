import Link from "next/link";
import { RUNNING_PERIODS_STEP, type RunningPeriodRow } from "@/lib/running-stats/queries";
import { formatDistance } from "@/lib/fit/units";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export type RunningView = "year" | "month" | "week";

// periodStart приходит из БД как DATE без времени суток — форматировать
// нужно строго timeZone: "UTC", иначе локальный пояс сдвинет на день назад.
const monthFormat = new Intl.DateTimeFormat("ru-RU", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const dayMonthFormat = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function periodLabel(view: RunningView, periodStart: Date): string {
  if (view === "year") return String(periodStart.getUTCFullYear());
  if (view === "month") return capitalize(monthFormat.format(periodStart));

  const end = new Date(periodStart);
  end.setUTCDate(end.getUTCDate() + 6);
  return `${dayMonthFormat.format(periodStart)} – ${dayMonthFormat.format(end)} ${end.getUTCFullYear()}`;
}

/** Серверный компонент: плоский список карточек периода + «Ещё». */
export function PeriodList({
  view,
  rows,
  limit,
  hasMore,
}: {
  view: RunningView;
  rows: RunningPeriodRow[];
  limit?: number;
  hasMore: boolean;
}) {
  return (
    <Card className="w-full">
      <CardContent className="flex flex-col gap-2">
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">Пока нет данных.</p>
        ) : (
          rows.map((row) => (
            <div
              key={`${row.periodType}-${row.periodStart.toISOString()}`}
              className="flex items-center justify-between rounded-lg border px-3 py-2"
            >
              <span className="font-medium">{periodLabel(view, row.periodStart)}</span>
              <span className="text-sm text-muted-foreground tabular-nums">
                {formatDistance(row.distanceM)} · {row.workoutCount}{" "}
                {row.workoutCount === 1 ? "тренировка" : "тренировок"}
              </span>
            </div>
          ))
        )}
        {hasMore && limit !== undefined && (
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href={`/running-stats?view=${view}&limit=${limit + RUNNING_PERIODS_STEP}`} />}
            className="self-center"
          >
            Ещё
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
