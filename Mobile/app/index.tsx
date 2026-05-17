import { Redirect } from "expo-router";
import { resolvePostLoginHref } from "@/lib/role-routing";
import { useSessionStore } from "@/stores/useSessionStore";
import { Screen } from "@/components/ui/Screen";

export default function Index() {
  const isHydrated = useSessionStore((s) => s.isHydrated);
  const isLoggedIn = useSessionStore((s) => s.isLoggedIn);
  const enrolledRoles = useSessionStore((s) => s.enrolledRoles);
  const activeRole = useSessionStore((s) => s.activeRole);
  const roleSetupComplete = useSessionStore((s) => s.roleSetupComplete);

  if (!isHydrated) {
    return <Screen loading />;
  }

  if (!isLoggedIn) {
    return <Redirect href="/(auth)/giris" />;
  }

  const href = resolvePostLoginHref(enrolledRoles, roleSetupComplete, activeRole);
  return <Redirect href={href} />;
}
