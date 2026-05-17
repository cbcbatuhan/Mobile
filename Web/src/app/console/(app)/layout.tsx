import { redirect } from "next/navigation";
import { CONSOLE_LOGIN_PATH } from "@/lib/console/constants";
import { ConsoleShell } from "@/components/console/ConsoleShell";
import { getConsoleSession } from "@/lib/console/session";

export default async function ConsoleAppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getConsoleSession();
  if (!session) redirect(CONSOLE_LOGIN_PATH);
  return <ConsoleShell session={session}>{children}</ConsoleShell>;
}
