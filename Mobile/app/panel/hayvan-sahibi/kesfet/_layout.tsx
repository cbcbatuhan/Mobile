import { Stack } from "expo-router";
import { OwnerDiscoverProvider } from "@/components/owner/discover/OwnerDiscoverContext";
import { brand } from "@/constants/theme";

export const unstable_settings = {
  initialRouteName: "index",
};

export default function OwnerDiscoverLayout() {
  return (
    <OwnerDiscoverProvider>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: brand.cream },
          headerTintColor: brand.primary,
          headerTitleStyle: { fontWeight: "700", color: brand.text },
          contentStyle: { backgroundColor: brand.cream },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="veteriner/[vetId]" options={{ title: "Veteriner profili" }} />
        <Stack.Screen name="bakici/[caregiverId]" options={{ title: "Bakıcı profili" }} />
      </Stack>
    </OwnerDiscoverProvider>
  );
}
