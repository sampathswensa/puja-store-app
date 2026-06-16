import { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/api";
import { theme } from "@/src/theme";

export default function Checkout() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ coupon?: string }>();
  const [cart, setCart] = useState<any>(null);
  const [addresses, setAddresses] = useState<any[]>([]);
  const [selectedAddr, setSelectedAddr] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [coupon, setCoupon] = useState(params.coupon || "");
  const [loading, setLoading] = useState(true);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // New address form
  const [showForm, setShowForm] = useState(false);
  const [addr, setAddr] = useState({ full_name: "", phone: "", line1: "", line2: "", city: "", state: "", pincode: "" });

  useEffect(() => {
    (async () => {
      try {
        const [c, a] = await Promise.all([api.cart(), api.addresses()]);
        setCart(c);
        setAddresses(a);
        if (a.length > 0) setSelectedAddr(a.find((x: any) => x.is_default)?.id || a[0].id);
        else setShowForm(true);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const saveAddress = async () => {
    if (!addr.full_name || !addr.phone || !addr.line1 || !addr.city || !addr.state || !addr.pincode) {
      setError("Please fill all address fields");
      return;
    }
    try {
      const saved = await api.addAddress({ ...addr, is_default: addresses.length === 0 });
      const next = [...addresses, saved];
      setAddresses(next);
      setSelectedAddr(saved.id);
      setShowForm(false);
      setError(null);
      setAddr({ full_name: "", phone: "", line1: "", line2: "", city: "", state: "", pincode: "" });
    } catch (e: any) {
      setError(e.message);
    }
  };

  const placeOrder = async () => {
    if (!selectedAddr) {
      setError("Please select an address");
      return;
    }
    setError(null);
    setPlacing(true);
    try {
      const order = await api.checkout({ address_id: selectedAddr, payment_method: paymentMethod, coupon_code: coupon || undefined });
      router.replace(`/orders/${order.id}`);
    } catch (e: any) {
      setError(e.message || "Order failed");
    } finally {
      setPlacing(false);
    }
  };

  if (loading) {
    return <View style={styles.center}><ActivityIndicator color={theme.color.brandPrimary} /></View>;
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: theme.color.surface }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={() => router.back()} testID="checkout-back">
          <Ionicons name="chevron-back" size={24} color={theme.color.brandSecondary} />
        </Pressable>
        <Text style={styles.headerTitle}>Checkout</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
        <Text style={styles.section}>Delivery Address</Text>
        {addresses.map((a) => (
          <Pressable
            key={a.id}
            style={[styles.addrCard, selectedAddr === a.id && styles.addrCardActive]}
            onPress={() => setSelectedAddr(a.id)}
            testID={`addr-${a.id}`}
          >
            <View style={styles.radio}>
              {selectedAddr === a.id && <View style={styles.radioDot} />}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.addrName}>{a.full_name} · {a.phone}</Text>
              <Text style={styles.addrLine}>{a.line1}{a.line2 ? `, ${a.line2}` : ""}</Text>
              <Text style={styles.addrLine}>{a.city}, {a.state} - {a.pincode}</Text>
            </View>
          </Pressable>
        ))}

        {!showForm && (
          <Pressable style={styles.addBtn} onPress={() => setShowForm(true)} testID="add-address-btn">
            <Ionicons name="add-circle-outline" size={18} color={theme.color.brandPrimary} />
            <Text style={styles.addBtnText}>Add new address</Text>
          </Pressable>
        )}

        {showForm && (
          <View style={styles.form} testID="address-form">
            <Input label="Full Name" v={addr.full_name} on={(v) => setAddr({ ...addr, full_name: v })} tid="af-name" />
            <Input label="Phone" v={addr.phone} on={(v) => setAddr({ ...addr, phone: v })} kb="phone-pad" tid="af-phone" />
            <Input label="Address Line 1" v={addr.line1} on={(v) => setAddr({ ...addr, line1: v })} tid="af-l1" />
            <Input label="Address Line 2 (optional)" v={addr.line2} on={(v) => setAddr({ ...addr, line2: v })} tid="af-l2" />
            <Input label="City" v={addr.city} on={(v) => setAddr({ ...addr, city: v })} tid="af-city" />
            <Input label="State" v={addr.state} on={(v) => setAddr({ ...addr, state: v })} tid="af-state" />
            <Input label="Pincode" v={addr.pincode} on={(v) => setAddr({ ...addr, pincode: v })} kb="number-pad" tid="af-pin" />
            <Pressable style={styles.saveBtn} onPress={saveAddress} testID="save-address">
              <Text style={styles.saveBtnText}>Save Address</Text>
            </Pressable>
          </View>
        )}

        <Text style={[styles.section, { marginTop: 24 }]}>Payment Method</Text>
        {[
          { id: "cod", label: "Cash on Delivery", icon: "cash" },
          { id: "upi", label: "UPI / Google Pay / PhonePe", icon: "phone-portrait" },
          { id: "card", label: "Credit / Debit Card", icon: "card" },
        ].map((m) => (
          <Pressable key={m.id} style={[styles.payRow, paymentMethod === m.id && styles.payRowActive]} onPress={() => setPaymentMethod(m.id)} testID={`pay-${m.id}`}>
            <View style={styles.radio}>{paymentMethod === m.id && <View style={styles.radioDot} />}</View>
            <Ionicons name={m.icon as any} size={20} color={theme.color.brandSecondary} />
            <Text style={styles.payLabel}>{m.label}</Text>
          </Pressable>
        ))}

        <Text style={[styles.section, { marginTop: 24 }]}>Coupon</Text>
        <View style={styles.couponBox}>
          <Ionicons name="pricetag" size={18} color={theme.color.brandPrimary} />
          <TextInput
            placeholder="DIVINE10 or FESTIVAL20"
            placeholderTextColor={theme.color.muted}
            value={coupon}
            onChangeText={setCoupon}
            style={styles.couponInput}
            autoCapitalize="characters"
            testID="checkout-coupon"
          />
        </View>

        <View style={styles.summary} testID="checkout-summary">
          <Text style={[styles.section, { marginTop: 0, marginBottom: 8 }]}>Order Summary</Text>
          <Row k={`Items (${cart.items.length})`} v={`₹${cart.subtotal}`} />
          <Row k="Shipping" v={cart.shipping === 0 ? "FREE" : `₹${cart.shipping}`} />
          {coupon && <Row k={`Coupon (${coupon})`} v="Applied at checkout" small />}
          <View style={styles.divider} />
          <Row k="Total" v={`₹${cart.total}`} big />
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
        <Pressable style={styles.placeBtn} onPress={placeOrder} disabled={placing} testID="place-order-btn">
          {placing ? <ActivityIndicator color="#fff" /> : (
            <>
              <Text style={styles.placeBtnText}>Place Order · ₹{cart.total}</Text>
              <Ionicons name="checkmark-circle" size={20} color="#fff" />
            </>
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

function Input({ label, v, on, kb, tid }: any) {
  return (
    <View style={{ marginBottom: 10 }}>
      <Text style={{ fontSize: 12, color: theme.color.muted, marginBottom: 4, fontWeight: "600" }}>{label}</Text>
      <TextInput value={v} onChangeText={on} keyboardType={kb} testID={tid} style={{ borderWidth: 1, borderColor: theme.color.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, backgroundColor: theme.color.surfaceSecondary, color: theme.color.onSurface }} />
    </View>
  );
}

function Row({ k, v, big, small }: any) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", marginVertical: 4 }}>
      <Text style={{ color: theme.color.muted, fontSize: big ? 16 : small ? 12 : 14, fontWeight: big ? "700" : "500" }}>{k}</Text>
      <Text style={{ color: big ? theme.color.brandSecondary : theme.color.onSurface, fontSize: big ? 18 : small ? 12 : 14, fontWeight: big ? "700" : "600" }}>{v}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: theme.color.surface },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, borderBottomWidth: 1, borderBottomColor: theme.color.divider },
  headerTitle: { fontSize: 18, fontWeight: "700", color: theme.color.brandSecondary },
  section: { fontSize: 15, fontWeight: "700", color: theme.color.brandSecondary, marginBottom: 12 },
  addrCard: { flexDirection: "row", gap: 12, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: theme.color.border, backgroundColor: theme.color.surfaceSecondary, marginBottom: 8 },
  addrCardActive: { borderColor: theme.color.brandPrimary, backgroundColor: "#FFF4E6" },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: theme.color.brandPrimary, alignItems: "center", justifyContent: "center", marginTop: 2 },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: theme.color.brandPrimary },
  addrName: { fontSize: 14, fontWeight: "700", color: theme.color.onSurface },
  addrLine: { fontSize: 12, color: theme.color.muted, marginTop: 2 },
  addBtn: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: theme.color.brandPrimary, borderStyle: "dashed", justifyContent: "center", marginTop: 4 },
  addBtnText: { color: theme.color.brandPrimary, fontWeight: "700" },
  form: { padding: 14, backgroundColor: theme.color.surfaceSecondary, borderRadius: 12, marginTop: 8, borderWidth: 1, borderColor: theme.color.border },
  saveBtn: { backgroundColor: theme.color.brandSecondary, padding: 12, borderRadius: 10, alignItems: "center", marginTop: 8 },
  saveBtnText: { color: "#fff", fontWeight: "700" },
  payRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: theme.color.border, backgroundColor: theme.color.surfaceSecondary, marginBottom: 8 },
  payRowActive: { borderColor: theme.color.brandPrimary, backgroundColor: "#FFF4E6" },
  payLabel: { fontSize: 14, fontWeight: "600", color: theme.color.onSurface, flex: 1 },
  couponBox: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: theme.color.brandTertiary, backgroundColor: theme.color.surfaceSecondary },
  couponInput: { flex: 1, fontSize: 14, color: theme.color.onSurface, paddingVertical: 0 },
  summary: { marginTop: 16, padding: 16, backgroundColor: theme.color.surfaceSecondary, borderRadius: 14, borderWidth: 1, borderColor: theme.color.border },
  divider: { height: 1, backgroundColor: theme.color.divider, marginVertical: 8 },
  error: { color: theme.color.error, marginTop: 12, textAlign: "center" },
  footer: { padding: 16, borderTopWidth: 1, borderTopColor: theme.color.divider, backgroundColor: theme.color.surface },
  placeBtn: { backgroundColor: theme.color.brandPrimary, padding: 16, borderRadius: 14, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 10 },
  placeBtnText: { color: "#fff", fontWeight: "700", fontSize: 16 },
});
