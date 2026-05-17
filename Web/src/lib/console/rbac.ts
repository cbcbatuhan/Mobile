import type { ConsoleAdminRole, ConsoleFeature } from "@/types/console";

const ROLE_MATRIX: Record<ConsoleAdminRole, ConsoleFeature[] | "*"> = {
  super_admin: "*",
  moderator: [
    "dashboard",
    "users",
    "animals",
    "vaccinations",
    "vet_verification",
    "caregiver_verification",
    "reviews",
    "messages_moderation",
    "reports",
    "notifications",
    "support_tickets",
    "complaints",
    "connection_requests",
    "badges",
    "content_faq",
    "data_export",
  ],
  support: [
    "dashboard",
    "users",
    "notifications",
    "support_tickets",
    "complaints",
    "connection_requests",
    "content_faq",
  ],
  readonly: [
    "dashboard",
    "users",
    "animals",
    "vaccinations",
    "vet_verification",
    "caregiver_verification",
    "reviews",
    "messages_moderation",
    "reports",
    "notifications",
    "support_tickets",
    "complaints",
    "connection_requests",
    "badges",
    "content_faq",
    "data_export",
  ],
};

export function consoleRolesCanAccess(roles: ConsoleAdminRole[], feature: ConsoleFeature): boolean {
  if (roles.length === 0) return false;
  for (const role of roles) {
    const allowed = ROLE_MATRIX[role];
    if (allowed === "*") return true;
    if (allowed.includes(feature)) return true;
  }
  return false;
}

export function assertConsoleFeature(roles: ConsoleAdminRole[], feature: ConsoleFeature): void {
  if (!consoleRolesCanAccess(roles, feature)) {
    throw new Error("FORBIDDEN_CONSOLE_FEATURE");
  }
}
