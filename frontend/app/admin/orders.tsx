import { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator } from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/api";
import { theme } from "@/src/theme";

const STATUSES = ["placed", "confirmed", "shipped", "out_for_delivery", "delivered", "cancelled"];

export default function AdminOrders() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try { setOrders(await api.adminOrders()); }
    finally { setLoading(false); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const updateStatus = async (orderId: string, status: string) => {
    await api.adminUpdateOrder(orderId, status);
    load();
  };

  if (loading) return <View style={styles.center}><ActivityIndicator color={theme.color.brandPrimary} /></View>;

  return (
    <View style={{ flex: 1, backgroundColor: theme.color.surface }} testID="admin-orders-screen">
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={theme.color.brandSecondary} />
        </Pressable>
        <Text style={styles.title}>Orders ({orders.length})</Text>
        <View style={{ width: 24 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        {orders.length === 0 ? (
          <Text style={{ textAlign: "center", color: theme.color.muted, marginTop: 60 }}>No orders yet</Text>
        ) : orders.map(o => (
          <View key={o.id} style={styles.card} testID={`admin-order-${o.id}`}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={styles.oid}>#{o.id.slice(0, 8).toUpperCase()}</Text>
              <Text style={styles.total}>₹{o.total}</Text>
            </View>
            <Text style={styles.customer}>{o.address.full_name} · {o.address.city}</Text>
            <Text style={styles.meta}>{o.items.length} item(s) · {new Date(o.created_at).toLocaleString()}</Text>
            <Text style={styles.meta}>Payment: {o.payment_method.toUpperCase()} · {o.payment_status}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 8 }}>
              {STATUSES.map(s => (
                <Pressable
                  key={s}
                  style={[styles.statusChip, o.status === s && styles.statusChipActive]}
                  onPress={() => updateStatus(o.id, s)}
                  testID={`admin-status-${o.id}-${s}`}
                >
                  <Text style={[styles.statusText, o.status === s && { color: "#fff" }]}>{s.replace(/_/g, " ")}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: theme.color.surface },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: theme.color.divider },
  title: { fontSize: 18, fontWeight: "700", color: theme.color.brandSecondary },
  card: { padding: 14, backgroundColor: theme.color.surfaceSecondary, borderRadius: 12, borderWidth: 1, borderColor: theme.color.border, marginBottom: 12 },
  oid: { fontSize: 12, fontWeight: "800", color: theme.color.muted, letterSpacing: 1 },
  total: { fontSize: 16, fontWeight: "800", color: theme.color.brandSecondary },
  customer: { fontSize: 14, color: theme.color.onSurface, fontWeight: "600", marginTop: 4 },
  meta: { fontSize: 11, color: theme.color.muted, marginTop: 2 },
  statusChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, borderWidth: 1, borderColor: theme.color.border, backgroundColor: theme.color.surface, flexShrink: 0 },
  statusChipActive: { backgroundColor: theme.color.brandPrimary, borderColor: theme.color.brandPrimary },
  statusText: { fontSize: 11, color: theme.color.muted, fontWeight: "600", textTransform: "capitalize" },
});
