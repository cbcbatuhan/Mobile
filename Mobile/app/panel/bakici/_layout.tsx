import FontAwesome from "@expo/vector-icons/FontAwesome";
import { Tabs } from "expo-router";
import { brand } from "@/constants/theme";

function TabIcon(props: { name: React.ComponentProps<typeof FontAwesome>["name"]; color: string }) {
  return <FontAwesome size={22} style={{ marginBottom: -2 }} {...props} />;
}

export default function CaregiverPanelLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: brand.primary,
        tabBarInactiveTintColor: brand.textMuted,
        headerStyle: { backgroundColor: brand.surface },
        headerTintColor: brand.primary,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: "Özet", tabBarIcon: ({ color }) => <TabIcon name="home" color={color} /> }}
      />
      <Tabs.Screen
        name="talepler"
        options={{ title: "Talepler", tabBarIcon: ({ color }) => <TabIcon name="inbox" color={color} /> }}
      />
      <Tabs.Screen
        name="musaitlik"
        options={{ title: "Müsaitlik", tabBarIcon: ({ color }) => <TabIcon name="clock-o" color={color} /> }}
      />
      <Tabs.Screen
        name="mesajlar"
        options={{ title: "Mesajlar", tabBarIcon: ({ color }) => <TabIcon name="comments" color={color} /> }}
      />
      <Tabs.Screen
        name="ayarlar"
        options={{ title: "Ayarlar", tabBarIcon: ({ color }) => <TabIcon name="cog" color={color} /> }}
      />
    </Tabs>
  );
}
