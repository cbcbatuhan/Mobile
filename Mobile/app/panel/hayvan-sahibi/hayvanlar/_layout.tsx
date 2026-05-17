import { Stack } from "expo-router";
import { OwnerPetsProvider } from "@/components/owner/OwnerPetsContext";
import { brand } from "@/constants/theme";

/** Sekme içi stack her zaman listeden başlasın. */
export const unstable_settings = {
  initialRouteName: "index",
};

export default function OwnerPetsLayout() {
  return (
    <OwnerPetsProvider>
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: brand.cream },
        headerTintColor: brand.primary,
        headerTitleStyle: { fontWeight: "700", color: brand.text },
        contentStyle: { backgroundColor: brand.cream },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="[petId]" options={{ title: "Hayvan detayı" }} />
    </Stack>
    </OwnerPetsProvider>
  );
}
