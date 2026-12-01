import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { LogoutButton } from "@/components/logout-button";
import { FitUpload } from "@/components/fit-files/fit-upload";
import { FitFileList } from "@/components/fit-files/fit-file-list";
import { GarminSyncOnOpen } from "@/components/garmin/garmin-sync-on-open";
import { GarminStatusBanner } from "@/components/garmin/garmin-status-banner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const runtime = "nodejs";

export default async function DashboardPage(props: PageProps<"/dashboard">) {
  // Настоящая проверка сессии (proxy лишь смотрит наличие cookie).
  // requireUser сам уведёт на /login, если не вошёл, и вернёт пользователя.
  const user = await requireUser();
  const { page } = await props.searchParams;
  const pageNum = Number(page) || 1;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-4">
      <GarminStatusBanner userId={user.id} />

      <Card className="w-full">
        <CardHeader>
          <CardTitle>Вы вошли</CardTitle>
          <CardDescription>Защищённая страница.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            Аккаунт: <span className="font-medium text-foreground">{user.email}</span>
          </p>
          <LogoutButton />
          <GarminSyncOnOpen />
        </CardContent>
      </Card>

      <FitUpload />
      <FitFileList userId={user.id} page={pageNum} />

      <Button variant="outline" nativeButton={false} render={<Link href="/structured-workouts" />}>
        Конструктор структурированных тренировок
      </Button>

      <Button variant="outline" nativeButton={false} render={<Link href="/running-stats" />}>
        Беговые итоги
      </Button>

      <Button variant="outline" nativeButton={false} render={<Link href="/settings" />}>
        Настройки
      </Button>
    </main>
  );
}
