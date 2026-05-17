import FontAwesome from "@expo/vector-icons/FontAwesome";
import { router, Tabs } from "expo-router";
import { Platform, StyleSheet } from "react-native";
import { refreshSessionSnapshot } from "@/lib/supabase/refresh-session";
import { brand } from "@/constants/theme";

const HAYVANLAR_LIST_HREF = "/panel/hayvan-sahibi/hayvanlar" as const;

function TabIcon(props: {
  name: React.ComponentProps<typeof FontAwesome>["name"];
  color: string;
}) {
  return (
    <FontAwesome
      size={22}
      name={props.name}
      color={props.color}
      style={{ marginBottom: Platform.OS === "ios" ? -2 : 0 }}
    />
  );
}

export default function OwnerPanelLayout() {
  return (
    <Tabs
      screenListeners={{
        focus: () => {
          void refreshSessionSnapshot();
        },
      }}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: brand.primary,
        tabBarInactiveTintColor: brand.textLight,
        tabBarLabelStyle: styles.tabLabel,
        tabBarStyle: styles.tabBar,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Ana Sayfa",
          tabBarIcon: ({ color }) => <TabIcon name="home" color={color} />,
        }}
      />
      <Tabs.Screen
        name="hayvanlar"
        options={{
          title: "Hayvanlarım",
          tabBarIcon: ({ color }) => <TabIcon name="paw" color={color} />,
        }}
        listeners={{
          tabPress: () => {
            // İç stack detayda kaldıysa sekmeye basınca listeye dön (Expo Router nested stack davranışı).
            if (typeof router.dismissTo === "function") {
              router.dismissTo(HAYVANLAR_LIST_HREF);
            } else {
              router.replace(HAYVANLAR_LIST_HREF);
            }
          },
        }}
      />
      <Tabs.Screen
        name="kesfet"
        options={{
          title: "Keşfet",
          tabBarIcon: ({ color }) => <TabIcon name="compass" color={color} />,
        }}
      />
      <Tabs.Screen
        name="mesajlar"
        options={{
          title: "Mesajlar",
          tabBarIcon: ({ color }) => <TabIcon name="comments" color={color} />,
        }}
      />
      <Tabs.Screen
        name="hesabim"
        options={{
          title: "Hesabım",
          tabBarIcon: ({ color }) => <TabIcon name="user" color={color} />,
        }}
      />
      <Tabs.Screen name="arama" options={{ href: null }} />
      <Tabs.Screen name="profil" options={{ href: null }} />
      <Tabs.Screen name="randevular" options={{ href: null }} />
      <Tabs.Screen name="bakim-talepleri" options={{ href: null }} />
      <Tabs.Screen name="ayarlar" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: brand.surface,
    borderTopColor: brand.border,
    borderTopWidth: 1,
    height: Platform.OS === "ios" ? 88 : 64,
    paddingTop: 6,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: "600",
  },
});
