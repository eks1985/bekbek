import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import {
  listRunningYears,
  listRunningMonths,
  listRunningWeeks,
  RUNNING_MONTHS_DEFAULT,
  RUNNING_WEEKS_DEFAULT,
} from "@/lib/running-stats/queries";
import { PeriodList, type RunningView } from "@/components/running-stats/period-list";
import { MonthYearTable } from "@/components/running-stats/month-year-table";
import { Button } from "@/components/ui/button";

export const runtime = "nodejs";

const VIEWS: { value: RunningView; label: string }[] = [
  { value: "year", label: "Года" },
  { value: "month", label: "Месяцы" },
  { value: "week", label: "Недели" },
];

export default async function RunningStatsPage(props: PageProps<"/running-stats">) {
  const user = await requireUser();
  const { view: rawView, limit: rawLimit, month: rawMonth } = await props.searchParams;
  const view: RunningView = rawView === "month" || rawView === "week" ? rawView : "year";
  const limit = Number(rawLimit) || undefined;

  const rows =
    view === "year"
      ? await listRunningYears(user.id)
      : view === "month"
        ? await listRunningMonths(user.id, limit ?? RUNNING_MONTHS_DEFAULT)
        : await listRunningWeeks(user.id, limit ?? RUNNING_WEEKS_DEFAULT);

  const currentLimit = view === "year" ? undefined : (limit ?? (view === "month" ? RUNNING_MONTHS_DEFAULT : RUNNING_WEEKS_DEFAULT));
  const hasMore = currentLimit !== undefined && rows.length >= currentLimit;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-4">
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon-sm"
          nativeButton={false}
          render={<Link href="/dashboard" aria-label="Назад" />}
        >
          <ChevronLeft />
        </Button>
        <h1 className="text-lg font-semibold">Беговые итоги</h1>
      </div>

      <div className="flex gap-2">
        {VIEWS.map((v) => (
          <Button
            key={v.value}
            variant={v.value === view ? "default" : "outline"}
            nativeButton={false}
            render={<Link href={`/running-stats?view=${v.value}`} />}
          >
            {v.label}
          </Button>
        ))}
      </div>

      <PeriodList view={view} rows={rows} limit={currentLimit} hasMore={hasMore} />

      <MonthYearTable userId={user.id} selectedMonth={typeof rawMonth === "string" ? rawMonth : null} />
    </main>
  );
}
