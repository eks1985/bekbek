import Link from "next/link";
import {
  listRunningMonthMatrix,
  listRunningWeeksForMonth,
  listRunningYears,
} from "@/lib/running-stats/queries";
import { formatDistance } from "@/lib/fit/units";
import { periodLabel } from "@/components/running-stats/period-list";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const monthOnlyFormat = new Intl.DateTimeFormat("ru-RU", { month: "long", timeZone: "UTC" });

function monthName(month1to12: number): string {
  const s = monthOnlyFormat.format(new Date(Date.UTC(2000, month1to12 - 1, 1)));
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function monthKey(year: number, month1to12: number): string {
  return `${year}-${String(month1to12).padStart(2, "0")}`;
}

/** Серверный компонент: месяцы по строкам, года по столбцам, клик по ячейке — недели этого месяца ниже таблицы. */
export async function MonthYearTable({
  userId,
  selectedMonth,
}: {
  userId: string;
  selectedMonth: string | null;
}) {
  const [months, years] = await Promise.all([
    listRunningMonthMatrix(userId),
    listRunningYears(userId),
  ]);

  if (years.length === 0) {
    return (
      <Card className="w-full">
        <CardHeader>
          <CardTitle>Месяцы по годам</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">Пока нет данных.</p>
        </CardContent>
      </Card>
    );
  }

  const yearList = years.map((y) => y.periodStart.getUTCFullYear()).sort((a, b) => a - b);
  const cellByKey = new Map(
    months.map((m) => [monthKey(m.periodStart.getUTCFullYear(), m.periodStart.getUTCMonth() + 1), m]),
  );
  const yearTotalByYear = new Map(years.map((y) => [y.periodStart.getUTCFullYear(), y]));

  let weekRows: Awaited<ReturnType<typeof listRunningWeeksForMonth>> = [];
  let selectedLabel = "";
  const [selectedYearStr, selectedMonthStr] = selectedMonth?.split("-") ?? [];
  const selectedYear = Number(selectedYearStr);
  const selectedMonthNum = Number(selectedMonthStr);
  if (selectedMonth && Number.isInteger(selectedYear) && selectedMonthNum >= 1 && selectedMonthNum <= 12) {
    weekRows = await listRunningWeeksForMonth(userId, selectedYear, selectedMonthNum);
    selectedLabel = `${monthName(selectedMonthNum)} ${selectedYear}`;
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>Месяцы по годам</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className="text-left font-medium text-muted-foreground">Месяц</th>
                {yearList.map((y) => (
                  <th key={y} className="px-2 text-right font-medium text-muted-foreground">
                    {y}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <tr key={m} className="border-t">
                  <td className="py-1.5 whitespace-nowrap">{monthName(m)}</td>
                  {yearList.map((y) => {
                    const key = monthKey(y, m);
                    const cell = cellByKey.get(key);
                    const active = selectedMonth === key;
                    return (
                      <td key={y} className="px-2 py-1.5 text-right tabular-nums">
                        {cell ? (
                          <Link
                            href={`/running-stats?month=${key}`}
                            className={`rounded px-1.5 py-0.5 hover:bg-muted ${active ? "bg-primary text-primary-foreground hover:bg-primary" : ""}`}
                          >
                            {formatDistance(cell.distanceM)}
                          </Link>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t font-semibold">
                <td className="py-1.5">Итого</td>
                {yearList.map((y) => {
                  const total = yearTotalByYear.get(y);
                  return (
                    <td key={y} className="px-2 py-1.5 text-right tabular-nums">
                      {total ? formatDistance(total.distanceM) : "—"}
                    </td>
                  );
                })}
              </tr>
            </tfoot>
          </table>
        </div>

        {selectedMonth && (
          <div className="flex flex-col gap-2 border-t pt-3">
            <p className="text-sm font-medium">{selectedLabel || "Недели"}</p>
            {weekRows.length === 0 ? (
              <p className="text-sm text-muted-foreground">Нет тренировок за этот месяц.</p>
            ) : (
              weekRows.map((row) => (
                <div
                  key={row.periodStart.toISOString()}
                  className="flex items-center justify-between rounded-lg border px-3 py-2"
                >
                  <span className="font-medium">{periodLabel("week", row.periodStart)}</span>
                  <span className="text-sm text-muted-foreground tabular-nums">
                    {formatDistance(row.distanceM)} · {row.workoutCount}{" "}
                    {row.workoutCount === 1 ? "тренировка" : "тренировок"}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
