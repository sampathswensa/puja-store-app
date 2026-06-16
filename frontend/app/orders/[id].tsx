import { Linking } from "react-native";
import { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator } from "react-native";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api, getToken } from "@/src/api";
import { theme } from "@/src/theme";

const STEPS = [
  { id: "placed", label: "Placed", icon: "checkmark-circle" },
  { id: "confirmed", label: "Confirmed", icon: "cube" },
  { id: "shipped", label: "Shipped", icon: "rocket" },
  { id: "out_for_delivery", label: "Out for Delivery", icon: "bicycle" },
  { id: "delivered", label: "Delivered", icon: "home" },
];

export default function OrderDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [order, setOrder] = useState<any>(null);

  useEffect(() => {
    (async () => {
      const o = await api.order(id);
      setOrder(o);
    })();
  }, [id]);

  if (!order) return <View style={styles.center}><ActivityIndicator color={theme.color.brandPrimary} /></View>;

  const stepIdx = STEPS.findIndex((s) => s.id === order.status);

  return (
    <View style={{ flex: 1, backgroundColor: theme.color.surface }} testID="order-detail-screen">
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={theme.color.brandSecondary} />
        </Pressable>
        <Text style={styles.title}>Order #{order.id.slice(0, 8).toUpperCase()}</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        <View style={styles.successBanner}>
          <Text style={{ fontSize: 36 }}>🪔</Text>
          <Text style={styles.bannerTitle}>Blessings on the way</Text>
          <Text style={styles.bannerSub}>Placed on {new Date(order.created_at).toLocaleString()}</Text>
        </View>

        <Text style={styles.section}>Tracking</Text>
        <View style={styles.tracker}>
          {STEPS.map((s, i) => (
            <View key={s.id} style={styles.step}>
              <View style={[styles.stepDot, i <= stepIdx && styles.stepDotActive]}>
                <Ionicons name={s.icon as any} size={14} color={i <= stepIdx ? "#fff" : theme.color.muted} />
              </View>
              <Text style={[styles.stepLabel, i <= stepIdx && { color: theme.color.brandSecondary, fontWeight: "700" }]}>{s.label}</Text>
              {i < STEPS.length - 1 && <View style={[styles.stepLine, i < stepIdx && { backgroundColor: theme.color.brandPrimary }]} />}
            </View>
          ))}
        </View>

        <Text style={styles.section}>Items ({order.items.length})</Text>
        {order.items.map((it: any) => (
          <View key={it.product_id} style={styles.item}>
            <Image source={{ uri: it.image }} style={styles.itemImg} contentFit="cover" />
            <View style={{ flex: 1 }}>
              <Text style={styles.itemName} numberOfLines={2}>{it.name}</Text>
              <Text style={styles.itemQty}>Qty: {it.quantity}</Text>
            </View>
            <Text style={styles.itemPrice}>₹{it.price * it.quantity}</Text>
          </View>
        ))}

        <Text style={styles.section}>Delivery Address</Text>
        <View style={styles.box}>
          <Text style={styles.addrName}>{order.address.full_name} · {order.address.phone}</Text>
          <Text style={styles.addrLine}>{order.address.line1}{order.address.line2 ? `, ${order.address.line2}` : ""}</Text>
          <Text style={styles.addrLine}>{order.address.city}, {order.address.state} - {order.address.pincode}</Text>
        </View>

        <Text style={styles.section}>Payment</Text>
        <View style={styles.box}>
          <Row k="Method" v={order.payment_method.toUpperCase()} />
          <Row k="Status" v={order.payment_status.toUpperCase()} />
          <View style={styles.divider} />
          <Row k="Subtotal" v={`₹${order.subtotal}`} />
          <Row k="Shipping" v={order.shipping === 0 ? "FREE" : `₹${order.shipping}`} />
          {order.discount > 0 && <Row k={`Discount (${order.coupon_code})`} v={`- ₹${order.discount}`} />}
          <View style={styles.divider} />
          <Row k="Total Paid" v={`₹${order.total}`} big />
        </View>

        <Pressable style={styles.shopMoreBtn} onPress={() => router.replace("/(tabs)")} testID="shop-more">
          <Text style={styles.shopMoreText}>Continue Shopping</Text>
        </Pressable>

        <Pressable
          style={styles.invoiceBtn}
          onPress={async () => {
            const info = await api.invoiceUrl(order.id);
            const u = `${info.url}?token=${info.token}`;
            try {
              // Fetch as blob then open
              const r = await fetch(info.url, { headers: { Authorization: `Bearer ${info.token}` } });
              const blob = await r.blob();
              const url = (typeof window !== "undefined" && window.URL && window.URL.createObjectURL)
                ? window.URL.createObjectURL(blob)
                : null;
              if (url && typeof window !== "undefined") {
                window.open(url, "_blank");
              } else {
                Linking.openURL(u);
              }
            } catch {
              Linking.openURL(u);
            }
          }}
          testID="invoice-download"
        >
          <Ionicons name="download" size={18} color={theme.color.brandSecondary} />
          <Text style={styles.invoiceText}>Download GST Invoice (PDF)</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

function Row({ k, v, big }: any) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", marginVertical: 4 }}>
      <Text style={{ color: theme.color.muted, fontSize: big ? 15 : 13, fontWeight: big ? "700" : "500" }}>{k}</Text>
      <Text style={{ color: big ? theme.color.brandSecondary : theme.color.onSurface, fontSize: big ? 18 : 13, fontWeight: big ? "700" : "600" }}>{v}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: theme.color.surface },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: theme.color.divider },
  title: { fontSize: 16, fontWeight: "700", color: theme.color.brandSecondary },
  successBanner: { backgroundColor: theme.color.surfaceSecondary, padding: 20, borderRadius: 16, alignItems: "center", borderWidth: 1, borderColor: theme.color.brandTertiary },
  bannerTitle: { fontSize: 20, fontWeight: "700", color: theme.color.brandSecondary, marginTop: 8 },
  bannerSub: { fontSize: 12, color: theme.color.muted, marginTop: 2 },
  section: { fontSize: 14, fontWeight: "700", color: theme.color.brandSecondary, marginTop: 24, marginBottom: 10 },
  tracker: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", paddingHorizontal: 8 },
  step: { flex: 1, alignItems: "center", position: "relative" },
  stepDot: { width: 36, height: 36, borderRadius: 18, backgroundColor: theme.color.surfaceSecondary, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: theme.color.border },
  stepDotActive: { backgroundColor: theme.color.brandPrimary, borderColor: theme.color.brandPrimary },
  stepLabel: { fontSize: 10, color: theme.color.muted, marginTop: 6, textAlign: "center" },
  stepLine: { position: "absolute", top: 17, left: "60%", right: "-40%", height: 2, backgroundColor: theme.color.border },
  item: { flexDirection: "row", gap: 12, padding: 12, backgroundColor: theme.color.surfaceSecondary, borderRadius: 12, borderWidth: 1, borderColor: theme.color.border, marginBottom: 8, alignItems: "center" },
  itemImg: { width: 50, height: 50, borderRadius: 8, backgroundColor: theme.color.surface },
  itemName: { fontSize: 13, fontWeight: "600", color: theme.color.onSurface },
  itemQty: { fontSize: 11, color: theme.color.muted, marginTop: 2 },
  itemPrice: { fontSize: 14, fontWeight: "700", color: theme.color.brandSecondary },
  box: { padding: 14, backgroundColor: theme.color.surfaceSecondary, borderRadius: 12, borderWidth: 1, borderColor: theme.color.border },
  addrName: { fontSize: 14, fontWeight: "700", color: theme.color.onSurface },
  addrLine: { fontSize: 12, color: theme.color.muted, marginTop: 2 },
  divider: { height: 1, backgroundColor: theme.color.divider, marginVertical: 8 },
  shopMoreBtn: { marginTop: 24, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: theme.color.brandPrimary, alignItems: "center" },
  shopMoreText: { color: theme.color.brandPrimary, fontWeight: "700" },
  invoiceBtn: { marginTop: 10, padding: 14, borderRadius: 12, backgroundColor: theme.color.surfaceSecondary, borderWidth: 1, borderColor: theme.color.brandTertiary, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8 },
  invoiceText: { color: theme.color.brandSecondary, fontWeight: "700" },
});
