import "server-only";
import { db } from "@/lib/db";

export const RUNNING_MONTHS_DEFAULT = 12;
export const RUNNING_WEEKS_DEFAULT = 10;
export const RUNNING_PERIODS_STEP = 12;

/**
 * Итоги по годам — без лимита, лет у одного человека немного. Строки для
 * периода создаёт/удаляет SQL-триггер на workouts (см. миграцию
 * running_period_summaries) — здесь просто читаем готовое.
 */
export function listRunningYears(userId: string) {
  return db.runningPeriodSummary.findMany({
    where: { userId, periodType: "year" },
    orderBy: { periodStart: "desc" },
  });
}

export function listRunningMonths(userId: string, limit = RUNNING_MONTHS_DEFAULT) {
  return db.runningPeriodSummary.findMany({
    where: { userId, periodType: "month" },
    orderBy: { periodStart: "desc" },
    take: limit,
  });
}

export function listRunningWeeks(userId: string, limit = RUNNING_WEEKS_DEFAULT) {
  return db.runningPeriodSummary.findMany({
    where: { userId, periodType: "week" },
    orderBy: { periodStart: "desc" },
    take: limit,
  });
}

/** Все месяцы (без лимита) — сырьё для таблицы «месяц × год». */
export function listRunningMonthMatrix(userId: string) {
  return db.runningPeriodSummary.findMany({
    where: { userId, periodType: "month" },
    orderBy: { periodStart: "asc" },
  });
}

/**
 * Недели конкретного месяца — по понедельнику недели, попадающему в этот
 * месяц. Пограничная неделя, начавшаяся в предыдущем месяце, в список не
 * попадает — это сознательное упрощение (неделя привязана к месяцу своего
 * начала), а не баг.
 */
export function listRunningWeeksForMonth(userId: string, year: number, month: number) {
  const start = new Date(Date.UTC(year, month - 1, 1));
  const end = new Date(Date.UTC(year, month, 0));
  return db.runningPeriodSummary.findMany({
    where: { userId, periodType: "week", periodStart: { gte: start, lte: end } },
    orderBy: { periodStart: "asc" },
  });
}

export type RunningPeriodRow = Awaited<ReturnType<typeof listRunningYears>>[number];
