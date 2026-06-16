import { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator } from "react-native";
import { Image } from "expo-image";
import { useRouter, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/api";
import { theme } from "@/src/theme";

const STATUS_LABEL: Record<string, { label: string; color: string }> = {
  placed: { label: "Order Placed", color: theme.color.brandPrimary },
  confirmed: { label: "Confirmed", color: theme.color.info },
  shipped: { label: "Shipped", color: theme.color.info },
  out_for_delivery: { label: "Out for Delivery", color: theme.color.warning },
  delivered: { label: "Delivered", color: theme.color.success },
  cancelled: { label: "Cancelled", color: theme.color.error },
};

export default function Orders() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setOrders(await api.orders());
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (loading) return <View style={styles.center}><ActivityIndicator color={theme.color.brandPrimary} /></View>;

  return (
    <View style={{ flex: 1, backgroundColor: theme.color.surface }} testID="orders-screen">
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={theme.color.brandSecondary} />
        </Pressable>
        <Text style={styles.title}>My Orders</Text>
        <View style={{ width: 24 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }}>
        {orders.length === 0 ? (
          <View style={styles.empty}>
            <Text style={{ fontSize: 64 }}>📦</Text>
            <Text style={styles.emptyText}>No orders yet</Text>
            <Text style={styles.emptySub}>Your sacred items will appear here</Text>
          </View>
        ) : (
          orders.map((o) => {
            const st = STATUS_LABEL[o.status] || STATUS_LABEL.placed;
            return (
              <Pressable key={o.id} style={styles.card} onPress={() => router.push(`/orders/${o.id}`)} testID={`order-${o.id}`}>
                <View style={styles.cardTop}>
                  <Text style={styles.oid}>#{o.id.slice(0, 8).toUpperCase()}</Text>
                  <View style={[styles.badge, { backgroundColor: st.color }]}>
                    <Text style={styles.badgeText}>{st.label}</Text>
                  </View>
                </View>
                <View style={styles.itemsRow}>
                  {o.items.slice(0, 3).map((it: any) => (
                    <Image key={it.product_id} source={{ uri: it.image }} style={styles.itemImg} contentFit="cover" />
                  ))}
                  {o.items.length > 3 && <View style={styles.itemImg}><Text style={{ textAlign: "center", lineHeight: 50, color: theme.color.muted }}>+{o.items.length - 3}</Text></View>}
                </View>
                <View style={styles.cardBottom}>
                  <View>
                    <Text style={styles.dim}>{o.items.length} item(s) · {new Date(o.created_at).toLocaleDateString()}</Text>
                    <Text style={styles.totalText}>₹{o.total}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={theme.color.muted} />
                </View>
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: theme.color.surface },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: theme.color.divider },
  title: { fontSize: 18, fontWeight: "700", color: theme.color.brandSecondary },
  empty: { alignItems: "center", padding: 60 },
  emptyText: { fontSize: 18, fontWeight: "700", color: theme.color.brandSecondary, marginTop: 12 },
  emptySub: { color: theme.color.muted, marginTop: 4 },
  card: { padding: 14, backgroundColor: theme.color.surfaceSecondary, borderRadius: 14, borderWidth: 1, borderColor: theme.color.border, marginBottom: 12 },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  oid: { fontSize: 12, fontWeight: "700", color: theme.color.muted, letterSpacing: 1 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  badgeText: { color: "#fff", fontSize: 11, fontWeight: "700" },
  itemsRow: { flexDirection: "row", gap: 8, marginBottom: 12 },
  itemImg: { width: 50, height: 50, borderRadius: 8, backgroundColor: theme.color.surface },
  cardBottom: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingTop: 12, borderTopWidth: 1, borderTopColor: theme.color.divider },
  dim: { fontSize: 11, color: theme.color.muted },
  totalText: { fontSize: 16, fontWeight: "700", color: theme.color.brandSecondary, marginTop: 2 },
});
