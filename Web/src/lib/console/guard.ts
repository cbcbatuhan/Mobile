import { redirect } from "next/navigation";
import { CONSOLE_FORBIDDEN_PATH, CONSOLE_LOGIN_PATH } from "@/lib/console/constants";
import type { ConsoleFeature, ConsoleSessionUser } from "@/types/console";
import { consoleRolesCanAccess } from "@/lib/console/rbac";
import { getConsoleSession } from "./session";

export async function requireConsoleSession(): Promise<ConsoleSessionUser> {
  const session = await getConsoleSession();
  if (!session) redirect(CONSOLE_LOGIN_PATH);
  return session;
}

export async function requireConsoleFeature(feature: ConsoleFeature): Promise<ConsoleSessionUser> {
  const session = await requireConsoleSession();
  if (!consoleRolesCanAccess(session.roles, feature)) {
    redirect(CONSOLE_FORBIDDEN_PATH);
  }
  return session;
}
