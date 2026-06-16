import { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator } from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { api, getStoredUser, clearAuth } from "@/src/api";
import { theme } from "@/src/theme";

export default function AdminDashboard() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const u = await getStoredUser();
      if (!u?.is_admin) {
        setError("Admin access required");
        setLoading(false);
        return;
      }
      const s = await api.adminStats();
      setStats(s);
    } catch (e: any) {
      setError(e.message || "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const logout = async () => {
    await clearAuth();
    router.replace("/auth/login");
  };

  if (loading) return <View style={styles.center}><ActivityIndicator color={theme.color.brandPrimary} /></View>;
  if (error) return (
    <View style={[styles.center, { padding: 32 }]}>
      <Text style={{ fontSize: 18, color: theme.color.error, fontWeight: "700" }}>{error}</Text>
      <Pressable style={styles.btn} onPress={() => router.replace("/auth/login")}>
        <Text style={styles.btnText}>Sign in as admin</Text>
      </Pressable>
    </View>
  );

  const maxRev = Math.max(...(stats.daily_revenue || []).map((d: any) => d.revenue), 1);

  return (
    <View style={{ flex: 1, backgroundColor: theme.color.surface }} testID="admin-dashboard">
      <LinearGradient
        colors={[theme.color.brandSecondary, "#5C0000"]}
        style={[styles.hero, { paddingTop: insets.top + 12 }]}
      >
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <View>
            <Text style={styles.heroLabel}>ADMIN PANEL</Text>
            <Text style={styles.heroTitle}>Divine Puja Store</Text>
          </View>
          <Pressable onPress={logout} style={styles.logoutBtn} testID="admin-logout">
            <Ionicons name="log-out" size={18} color="#fff" />
          </Pressable>
        </View>
      </LinearGradient>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        <View style={styles.kpiGrid}>
          <KPI label="Revenue" value={`₹${stats.total_revenue.toLocaleString()}`} icon="cash" color={theme.color.success} />
          <KPI label="Orders" value={String(stats.total_orders)} icon="receipt" color={theme.color.brandPrimary} />
          <KPI label="Pending" value={String(stats.pending_orders)} icon="time" color={theme.color.warning} />
          <KPI label="Delivered" value={String(stats.delivered_orders)} icon="checkmark-done" color={theme.color.success} />
          <KPI label="Customers" value={String(stats.total_users)} icon="people" color={theme.color.info} />
          <KPI label="Products" value={String(stats.total_products)} icon="cube" color={theme.color.brandSecondary} />
        </View>

        <Text style={styles.section}>Last 7 days Revenue</Text>
        <View style={styles.chart}>
          {stats.daily_revenue.length === 0 ? (
            <Text style={{ color: theme.color.muted, padding: 20, textAlign: "center" }}>No orders yet</Text>
          ) : stats.daily_revenue.map((d: any) => (
            <View key={d.date} style={styles.barRow}>
              <Text style={styles.barDate}>{d.date.slice(5)}</Text>
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { width: `${(d.revenue / maxRev) * 100}%` }]} />
              </View>
              <Text style={styles.barVal}>₹{d.revenue}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.section}>Top Categories</Text>
        <View style={styles.box}>
          {stats.top_categories.length === 0 ? (
            <Text style={{ color: theme.color.muted, textAlign: "center" }}>No data</Text>
          ) : stats.top_categories.map((c: any) => (
            <View key={c.name} style={styles.catRow}>
              <Text style={{ color: theme.color.onSurface, fontWeight: "600" }}>{c.name}</Text>
              <Text style={{ color: theme.color.brandSecondary, fontWeight: "700" }}>₹{c.revenue}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.section}>Manage</Text>
        <View style={{ gap: 8 }}>
          <ManageRow icon="receipt" label="Orders Management" onPress={() => router.push("/admin/orders")} tid="admin-orders" />
          <ManageRow icon="cube" label="Products Management" onPress={() => router.push("/admin/products")} tid="admin-products" />
        </View>

        <Pressable style={styles.exit} onPress={() => router.replace("/(tabs)")} testID="admin-exit">
          <Text style={styles.exitText}>View Customer App →</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

function KPI({ label, value, icon, color }: any) {
  return (
    <View style={styles.kpi}>
      <View style={[styles.kpiIcon, { backgroundColor: color + "22" }]}>
        <Ionicons name={icon} size={18} color={color} />
      </View>
      <Text style={styles.kpiValue}>{value}</Text>
      <Text style={styles.kpiLabel}>{label}</Text>
    </View>
  );
}

function ManageRow({ icon, label, onPress, tid }: any) {
  return (
    <Pressable style={styles.manageRow} onPress={onPress} testID={tid}>
      <View style={styles.manageIcon}>
        <Ionicons name={icon} size={18} color={theme.color.brandPrimary} />
      </View>
      <Text style={styles.manageLabel}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={theme.color.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: theme.color.surface },
  hero: { paddingBottom: 20, paddingHorizontal: 20 },
  heroLabel: { color: theme.color.brandTertiary, fontSize: 11, fontWeight: "800", letterSpacing: 2 },
  heroTitle: { color: "#fff", fontSize: 22, fontWeight: "700", marginTop: 4 },
  logoutBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  kpi: { width: "31.5%", padding: 12, backgroundColor: theme.color.surfaceSecondary, borderRadius: 12, borderWidth: 1, borderColor: theme.color.border, alignItems: "flex-start" },
  kpiIcon: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center", marginBottom: 6 },
  kpiValue: { fontSize: 16, fontWeight: "700", color: theme.color.brandSecondary },
  kpiLabel: { fontSize: 10, color: theme.color.muted, marginTop: 2 },
  section: { fontSize: 14, fontWeight: "700", color: theme.color.brandSecondary, marginTop: 24, marginBottom: 10 },
  chart: { padding: 14, backgroundColor: theme.color.surfaceSecondary, borderRadius: 12, borderWidth: 1, borderColor: theme.color.border },
  barRow: { flexDirection: "row", alignItems: "center", gap: 8, marginVertical: 4 },
  barDate: { fontSize: 11, color: theme.color.muted, width: 40 },
  barTrack: { flex: 1, height: 12, backgroundColor: theme.color.surface, borderRadius: 6, overflow: "hidden" },
  barFill: { height: 12, backgroundColor: theme.color.brandPrimary, borderRadius: 6 },
  barVal: { fontSize: 11, color: theme.color.brandSecondary, fontWeight: "700", width: 70, textAlign: "right" },
  box: { padding: 14, backgroundColor: theme.color.surfaceSecondary, borderRadius: 12, borderWidth: 1, borderColor: theme.color.border },
  catRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.color.divider },
  manageRow: { flexDirection: "row", alignItems: "center", padding: 14, backgroundColor: theme.color.surfaceSecondary, borderRadius: 12, borderWidth: 1, borderColor: theme.color.border, gap: 12 },
  manageIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: "rgba(255,153,51,0.15)", alignItems: "center", justifyContent: "center" },
  manageLabel: { flex: 1, fontSize: 15, fontWeight: "600", color: theme.color.onSurface },
  exit: { marginTop: 24, padding: 14, alignItems: "center", borderRadius: 12, borderWidth: 1, borderColor: theme.color.brandPrimary },
  exitText: { color: theme.color.brandPrimary, fontWeight: "700" },
  btn: { backgroundColor: theme.color.brandPrimary, padding: 12, borderRadius: 10, marginTop: 16 },
  btnText: { color: "#fff", fontWeight: "700" },
});
