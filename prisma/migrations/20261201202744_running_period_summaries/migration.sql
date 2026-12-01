-- CreateTable
CREATE TABLE "running_period_summaries" (
    "userId" TEXT NOT NULL,
    "periodType" TEXT NOT NULL,
    "periodStart" DATE NOT NULL,
    "distanceM" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "workoutCount" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "running_period_summaries_pkey" PRIMARY KEY ("userId","periodType","periodStart")
);

-- AddForeignKey
ALTER TABLE "running_period_summaries" ADD CONSTRAINT "running_period_summaries_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Пересчёт итогов бега по периодам. "running" — строковое значение sport
-- после разбора FIT (см. src/lib/fit/1-decode.ts, enum 1 -> "running");
-- продублировано здесь, т.к. SQL не может импортировать TS-константу.
-- Схема везде квалифицирована явно ("bekbek."...) — база общая с другими
-- проектами, не полагаемся на search_path. search_path самой функции
-- зафиксирован на pg_catalog — защита от случайной неквалифицированной
-- ссылки в будущей правке.
CREATE FUNCTION bekbek.recalc_running_period_summary(
  p_user_id text,
  p_at timestamp(3)
) RETURNS void AS $$
DECLARE
  v_local timestamp;
  v_period_type text;
  v_period_start date;
  v_distance double precision;
  v_count integer;
BEGIN
  -- naive-UTC -> локальный wall-clock (Europe/Moscow): так граница суток
  -- в ленте совпадает с тем, что пользователь видит на часах, а не с UTC.
  v_local := p_at AT TIME ZONE 'UTC' AT TIME ZONE 'Europe/Moscow';

  FOREACH v_period_type IN ARRAY ARRAY['year', 'month', 'week'] LOOP
    -- date_trunc('week', ...) в Postgres уже с понедельника (ISO 8601).
    v_period_start := date_trunc(v_period_type, v_local)::date;

    SELECT COALESCE(SUM(w."distanceM"), 0), COUNT(w."distanceM")
      INTO v_distance, v_count
      FROM bekbek.workouts w
      WHERE w."userId" = p_user_id
        AND w.sport = 'running'
        AND date_trunc(
              v_period_type,
              (w."startTime" AT TIME ZONE 'UTC' AT TIME ZONE 'Europe/Moscow')
            )::date = v_period_start;

    IF v_count = 0 THEN
      -- Тренировок за период не осталось — не оставляем нулевую строку.
      DELETE FROM bekbek.running_period_summaries
        WHERE "userId" = p_user_id
          AND "periodType" = v_period_type
          AND "periodStart" = v_period_start;
    ELSE
      INSERT INTO bekbek.running_period_summaries
        ("userId", "periodType", "periodStart", "distanceM", "workoutCount", "updatedAt")
      VALUES
        (p_user_id, v_period_type, v_period_start, v_distance, v_count, now())
      ON CONFLICT ("userId", "periodType", "periodStart")
      DO UPDATE SET
        "distanceM" = excluded."distanceM",
        "workoutCount" = excluded."workoutCount",
        "updatedAt" = now();
    END IF;
  END LOOP;
END;
$$ LANGUAGE plpgsql SET search_path = pg_catalog;

-- CreateFunction
CREATE FUNCTION bekbek.workouts_sync_running_summary()
RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.sport = 'running' THEN
      PERFORM bekbek.recalc_running_period_summary(OLD."userId", OLD."startTime");
    END IF;
    RETURN OLD;
  ELSIF TG_OP = 'INSERT' THEN
    IF NEW.sport = 'running' THEN
      PERFORM bekbek.recalc_running_period_summary(NEW."userId", NEW."startTime");
    END IF;
    RETURN NEW;
  ELSE -- UPDATE: пересчитываем обе стороны независимо — дата/дистанция/
       -- спорт могли измениться, полный пересчёт проще и надёжнее точечной
       -- инкрементальной арифметики (нагрузка на личном масштабе не важна).
    IF OLD.sport = 'running' THEN
      PERFORM bekbek.recalc_running_period_summary(OLD."userId", OLD."startTime");
    END IF;
    IF NEW.sport = 'running' THEN
      PERFORM bekbek.recalc_running_period_summary(NEW."userId", NEW."startTime");
    END IF;
    RETURN NEW;
  END IF;
END;
$$ LANGUAGE plpgsql SET search_path = pg_catalog;

-- CreateTrigger
CREATE TRIGGER workouts_sync_running_summary
AFTER INSERT OR UPDATE OR DELETE ON bekbek.workouts
FOR EACH ROW EXECUTE FUNCTION bekbek.workouts_sync_running_summary();

-- Backfill: заполняем сводки по уже существующим тренировкам — триггер
-- выше реагирует только на будущие изменения. Выражение date_trunc(...)
-- то же, что в recalc_running_period_summary, намеренно (должны совпадать).
INSERT INTO bekbek.running_period_summaries
  ("userId", "periodType", "periodStart", "distanceM", "workoutCount", "updatedAt")
SELECT "userId", period_type, period_start, SUM("distanceM"), COUNT("distanceM"), now()
FROM (
  SELECT "userId", "distanceM",
         date_trunc('year', ("startTime" AT TIME ZONE 'UTC' AT TIME ZONE 'Europe/Moscow'))::date AS period_start,
         'year' AS period_type
  FROM bekbek.workouts WHERE sport = 'running'
  UNION ALL
  SELECT "userId", "distanceM",
         date_trunc('month', ("startTime" AT TIME ZONE 'UTC' AT TIME ZONE 'Europe/Moscow'))::date,
         'month'
  FROM bekbek.workouts WHERE sport = 'running'
  UNION ALL
  SELECT "userId", "distanceM",
         date_trunc('week', ("startTime" AT TIME ZONE 'UTC' AT TIME ZONE 'Europe/Moscow'))::date,
         'week'
  FROM bekbek.workouts WHERE sport = 'running'
) t
GROUP BY "userId", period_type, period_start
ON CONFLICT ("userId", "periodType", "periodStart") DO NOTHING;
