import { createContext, useContext, type ReactNode } from "react";
import { useOwnerPets } from "@/hooks/useOwnerPets";

type OwnerPetsContextValue = ReturnType<typeof useOwnerPets>;

const OwnerPetsContext = createContext<OwnerPetsContextValue | null>(null);

export function OwnerPetsProvider({ children }: { children: ReactNode }) {
  const value = useOwnerPets();
  return <OwnerPetsContext.Provider value={value}>{children}</OwnerPetsContext.Provider>;
}

export function useOwnerPetsContext() {
  const ctx = useContext(OwnerPetsContext);
  if (!ctx) throw new Error("useOwnerPetsContext: OwnerPetsProvider gerekli.");
  return ctx;
}
