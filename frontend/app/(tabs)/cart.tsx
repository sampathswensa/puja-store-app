import { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  TextInput,
} from "react-native";
import { Image } from "expo-image";
import { useRouter, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api, getToken } from "@/src/api";
import { theme, EMPTY_CART_IMAGE } from "@/src/theme";

export default function Cart() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [cart, setCart] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [coupon, setCoupon] = useState("");

  const load = useCallback(async () => {
    const t = await getToken();
    if (!t) {
      setAuthed(false);
      setLoading(false);
      return;
    }
    setAuthed(true);
    setLoading(true);
    try {
      const c = await api.cart();
      setCart(c);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const updateQty = async (pid: string, qty: number) => {
    await api.updateCart(pid, qty);
    load();
  };
  const remove = async (pid: string) => {
    await api.removeFromCart(pid);
    load();
  };

  if (loading) {
    return <View style={styles.center}><ActivityIndicator color={theme.color.brandPrimary} /></View>;
  }

  if (authed === false) {
    return (
      <View style={[styles.center, { padding: 32 }]} testID="cart-unauth">
        <Text style={{ fontSize: 64 }}>🔒</Text>
        <Text style={styles.title}>Sign in to view your cart</Text>
        <Pressable style={styles.cta} onPress={() => router.push("/auth/login")}>
          <Text style={styles.ctaText}>Sign In</Text>
        </Pressable>
      </View>
    );
  }

  const items = cart?.items || [];

  if (items.length === 0) {
    return (
      <View style={[styles.center, { padding: 32 }]} testID="cart-empty">
        <Image source={{ uri: EMPTY_CART_IMAGE }} style={styles.emptyImg} contentFit="cover" />
        <Text style={styles.title}>Your cart is waiting for blessings</Text>
        <Text style={styles.sub}>Add some sacred items to begin</Text>
        <Pressable style={styles.cta} onPress={() => router.push("/(tabs)/shop")} testID="cart-shop-now">
          <Text style={styles.ctaText}>Start Shopping</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.color.surface }} testID="cart-screen">
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Text style={styles.headerTitle}>Cart ({items.length})</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        {items.map((it: any) => (
          <View key={it.product_id} style={styles.row} testID={`cart-item-${it.product_id}`}>
            <Image source={{ uri: it.image }} style={styles.thumb} contentFit="cover" />
            <View style={{ flex: 1 }}>
              <Text style={styles.name} numberOfLines={2}>{it.name}</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 }}>
                <Text style={styles.price}>₹{it.price}</Text>
                {it.mrp > it.price && <Text style={styles.mrp}>₹{it.mrp}</Text>}
              </View>
              <View style={styles.qtyRow}>
                <Pressable style={styles.qBtn} onPress={() => updateQty(it.product_id, it.quantity - 1)} testID={`cart-decr-${it.product_id}`}>
                  <Ionicons name="remove" size={16} color={theme.color.brandSecondary} />
                </Pressable>
                <Text style={styles.qty}>{it.quantity}</Text>
                <Pressable style={styles.qBtn} onPress={() => updateQty(it.product_id, it.quantity + 1)} testID={`cart-incr-${it.product_id}`}>
                  <Ionicons name="add" size={16} color={theme.color.brandSecondary} />
                </Pressable>
                <Pressable style={styles.trash} onPress={() => remove(it.product_id)} testID={`cart-remove-${it.product_id}`}>
                  <Ionicons name="trash" size={16} color={theme.color.error} />
                </Pressable>
              </View>
            </View>
            <Text style={styles.lineTotal}>₹{it.line_total}</Text>
          </View>
        ))}

        <View style={styles.couponBox}>
          <Ionicons name="pricetag" size={18} color={theme.color.brandPrimary} />
          <TextInput
            placeholder="Try DIVINE10 or FESTIVAL20"
            placeholderTextColor={theme.color.muted}
            value={coupon}
            onChangeText={setCoupon}
            style={styles.couponInput}
            autoCapitalize="characters"
            testID="cart-coupon-input"
          />
        </View>

        <View style={styles.summary} testID="cart-summary">
          <Row k="Subtotal" v={`₹${cart.subtotal}`} />
          <Row k="Shipping" v={cart.shipping === 0 ? "FREE" : `₹${cart.shipping}`} highlight={cart.shipping === 0} />
          <View style={styles.divider} />
          <Row k="Total" v={`₹${cart.total}`} big />
          {cart.shipping > 0 && (
            <Text style={styles.shipNote}>Add ₹{Math.max(0, 499 - cart.subtotal)} more for FREE delivery</Text>
          )}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) + 12 }]}>
        <View>
          <Text style={styles.fLabel}>Total</Text>
          <Text style={styles.fTotal}>₹{cart.total}</Text>
        </View>
        <Pressable
          style={styles.checkout}
          onPress={() => router.push({ pathname: "/checkout", params: { coupon } })}
          testID="cart-checkout-button"
        >
          <Text style={styles.checkoutText}>Proceed to Checkout</Text>
          <Ionicons name="arrow-forward" size={18} color="#fff" />
        </Pressable>
      </View>
    </View>
  );
}

function Row({ k, v, big, highlight }: any) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", marginVertical: 4 }}>
      <Text style={{ color: theme.color.muted, fontSize: big ? 16 : 14, fontWeight: big ? "700" : "500" }}>{k}</Text>
      <Text style={{ color: big ? theme.color.brandSecondary : highlight ? theme.color.success : theme.color.onSurface, fontSize: big ? 18 : 14, fontWeight: big ? "700" : "600" }}>{v}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: theme.color.surface },
  emptyImg: { width: 200, height: 200, borderRadius: 100, marginBottom: 12 },
  title: { fontSize: 20, fontWeight: "700", color: theme.color.brandSecondary, marginTop: 12, textAlign: "center" },
  sub: { color: theme.color.muted, marginTop: 4 },
  cta: { backgroundColor: theme.color.brandPrimary, paddingVertical: 14, paddingHorizontal: 32, borderRadius: 12, marginTop: 24 },
  ctaText: { color: "#fff", fontWeight: "700" },
  header: { borderBottomWidth: 1, borderBottomColor: theme.color.divider, paddingBottom: 12, paddingHorizontal: 16 },
  headerTitle: { fontSize: 22, fontWeight: "700", color: theme.color.brandSecondary },
  row: { flexDirection: "row", gap: 12, padding: 12, backgroundColor: theme.color.surfaceSecondary, borderRadius: 14, marginBottom: 10, borderWidth: 1, borderColor: theme.color.border },
  thumb: { width: 70, height: 70, borderRadius: 10, backgroundColor: theme.color.surface },
  name: { fontSize: 13, fontWeight: "600", color: theme.color.onSurface },
  price: { fontSize: 15, fontWeight: "700", color: theme.color.brandSecondary },
  mrp: { fontSize: 11, color: theme.color.muted, textDecorationLine: "line-through" },
  qtyRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 },
  qBtn: { width: 28, height: 28, borderRadius: 14, backgroundColor: theme.color.surface, borderWidth: 1, borderColor: theme.color.brandPrimary, alignItems: "center", justifyContent: "center" },
  qty: { fontSize: 14, fontWeight: "700", color: theme.color.onSurface, minWidth: 20, textAlign: "center" },
  trash: { marginLeft: "auto", padding: 6 },
  lineTotal: { fontSize: 14, fontWeight: "700", color: theme.color.brandSecondary, alignSelf: "flex-start", marginLeft: 8 },
  couponBox: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: theme.color.brandTertiary, backgroundColor: theme.color.surfaceSecondary, marginTop: 8 },
  couponInput: { flex: 1, fontSize: 14, color: theme.color.onSurface, paddingVertical: 0 },
  summary: { marginTop: 16, padding: 16, backgroundColor: theme.color.surfaceSecondary, borderRadius: 14, borderWidth: 1, borderColor: theme.color.border },
  divider: { height: 1, backgroundColor: theme.color.divider, marginVertical: 8 },
  shipNote: { fontSize: 11, color: theme.color.brandPrimary, marginTop: 6, fontStyle: "italic" },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: theme.color.divider, backgroundColor: theme.color.surface },
  fLabel: { fontSize: 11, color: theme.color.muted },
  fTotal: { fontSize: 20, fontWeight: "700", color: theme.color.brandSecondary },
  checkout: { backgroundColor: theme.color.brandPrimary, paddingVertical: 14, paddingHorizontal: 20, borderRadius: 12, flexDirection: "row", alignItems: "center", gap: 8 },
  checkoutText: { color: "#fff", fontWeight: "700", fontSize: 15 },
});
