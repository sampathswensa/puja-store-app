import { useEffect } from "react";
import { View, ActivityIndicator, StyleSheet, Text } from "react-native";
import { useRouter } from "expo-router";
import { getToken, getStoredUser } from "@/src/api";
import { theme } from "@/src/theme";

export default function Index() {
  const router = useRouter();
  useEffect(() => {
    (async () => {
      const t = await getToken();
      // small delay so the splash transition feels smooth
      setTimeout(async () => {
        if (t) {
          const u = await getStoredUser();
          if (u?.is_admin) router.replace("/admin");
          else router.replace("/(tabs)");
        } else router.replace("/auth/login");
      }, 400);
    })();
  }, [router]);

  return (
    <View style={styles.container} testID="splash-screen">
      <Text style={styles.om}>🕉️</Text>
      <Text style={styles.title}>Divine Puja Store</Text>
      <Text style={styles.subtitle}>Sacred items for a blessed life</Text>
      <ActivityIndicator color={theme.color.brandPrimary} style={{ marginTop: 24 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.color.surfaceSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  om: { fontSize: 72, marginBottom: 16 },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: theme.color.brandSecondary,
    letterSpacing: 0.5,
  },
  subtitle: {
    marginTop: 8,
    color: theme.color.muted,
    fontSize: 14,
  },
});
