import { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
} from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { api, getStoredUser, clearAuth, getToken } from "@/src/api";
import { theme } from "@/src/theme";

export default function Profile() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [user, setUser] = useState<any>(null);
  const [orderCount, setOrderCount] = useState(0);
  const [wishCount, setWishCount] = useState(0);
  const [loyalty, setLoyalty] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [authed, setAuthed] = useState<boolean | null>(null);

  const load = useCallback(async () => {
    const t = await getToken();
    if (!t) {
      setAuthed(false);
      setLoading(false);
      return;
    }
    setAuthed(true);
    try {
      const u = await getStoredUser();
      setUser(u);
      const [orders, wish, loy] = await Promise.all([
        api.orders(),
        api.wishlist(),
        api.loyalty().catch(() => null),
      ]);
      setOrderCount(orders.length);
      setWishCount(wish.length);
      setLoyalty(loy);
    } catch (e) {
      console.warn(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const logout = async () => {
    await clearAuth();
    router.replace("/auth/login");
  };

  if (loading) {
    return <View style={styles.center}><ActivityIndicator color={theme.color.brandPrimary} /></View>;
  }

  if (authed === false) {
    return (
      <View style={[styles.center, { padding: 32 }]} testID="profile-unauth">
        <Text style={{ fontSize: 64 }}>👤</Text>
        <Text style={styles.title}>Sign in to manage your profile</Text>
        <Pressable style={styles.cta} onPress={() => router.push("/auth/login")} testID="profile-signin">
          <Text style={styles.ctaText}>Sign In</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.color.surface }} testID="profile-screen">
      <LinearGradient
        colors={[theme.color.brandPrimary, theme.color.brandSecondary]}
        style={[styles.hero, { paddingTop: insets.top + 16 }]}
      >
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{(user?.name || "U").charAt(0).toUpperCase()}</Text>
        </View>
        <Text style={styles.name}>{user?.name}</Text>
        <Text style={styles.email}>{user?.email}</Text>

        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <Text style={styles.statNum}>{orderCount}</Text>
            <Text style={styles.statLabel}>Orders</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <Text style={styles.statNum}>{wishCount}</Text>
            <Text style={styles.statLabel}>Wishlist</Text>
          </View>
        </View>
      </LinearGradient>

      <View style={styles.menu}>
        {user?.is_admin && (
          <MenuItem icon="shield-checkmark" label="Admin Panel" onPress={() => router.push("/admin")} tid="profile-admin" />
        )}
        {loyalty && (
          <View style={styles.loyaltyCard} testID="loyalty-card">
            <View style={{ flex: 1 }}>
              <Text style={styles.loyaltyTier}>{loyalty.tier}</Text>
              <Text style={styles.loyaltyPts}>{loyalty.points} loyalty points</Text>
              <Text style={styles.loyaltyHint}>Earn 1 pt per ₹10 spent · 100 pts = ₹50 off</Text>
            </View>
            <View style={styles.refBox}>
              <Text style={styles.refLabel}>YOUR REFERRAL</Text>
              <Text style={styles.refCode}>{loyalty.referral_code}</Text>
            </View>
          </View>
        )}
        <MenuItem icon="receipt" label="My Orders" onPress={() => router.push("/orders")} tid="profile-orders" />
        <MenuItem icon="heart" label="Wishlist" onPress={() => router.push("/wishlist")} tid="profile-wishlist" />
        <MenuItem icon="location" label="Saved Addresses" onPress={() => router.push("/addresses")} tid="profile-addresses" />
        <MenuItem icon="book" label="Spiritual Content" onPress={() => router.push("/(tabs)")} tid="profile-spiritual" />
        <MenuItem icon="help-circle" label="Help & Support" onPress={() => {}} tid="profile-help" />
        <MenuItem icon="log-out" label="Logout" onPress={logout} destructive tid="profile-logout" />
      </View>
      <Text style={styles.version}>Divine Puja Store · v1.0</Text>
      <View style={{ height: 24 }} />
    </ScrollView>
  );
}

function MenuItem({ icon, label, onPress, destructive, tid }: any) {
  return (
    <Pressable style={styles.item} onPress={onPress} testID={tid}>
      <View style={[styles.iconBox, destructive && { backgroundColor: "#FBE7E7" }]}>
        <Ionicons
          name={icon}
          size={18}
          color={destructive ? theme.color.error : theme.color.brandPrimary}
        />
      </View>
      <Text style={[styles.itemLabel, destructive && { color: theme.color.error }]}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={theme.color.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: theme.color.surface },
  title: { fontSize: 18, fontWeight: "700", color: theme.color.brandSecondary, marginTop: 12, textAlign: "center" },
  cta: { backgroundColor: theme.color.brandPrimary, paddingVertical: 14, paddingHorizontal: 32, borderRadius: 12, marginTop: 24 },
  ctaText: { color: "#fff", fontWeight: "700" },
  hero: { paddingBottom: 32, paddingHorizontal: 20, alignItems: "center", borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  avatar: { width: 80, height: 80, borderRadius: 40, backgroundColor: "rgba(255,255,255,0.25)", alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: theme.color.brandTertiary },
  avatarText: { color: "#fff", fontSize: 32, fontWeight: "700" },
  name: { color: "#fff", fontSize: 20, fontWeight: "700", marginTop: 12 },
  email: { color: "rgba(255,255,255,0.85)", fontSize: 13, marginTop: 2 },
  statsRow: { flexDirection: "row", alignItems: "center", backgroundColor: "rgba(255,255,255,0.18)", borderRadius: 16, paddingHorizontal: 20, paddingVertical: 10, marginTop: 16 },
  stat: { alignItems: "center", paddingHorizontal: 24 },
  statNum: { color: "#fff", fontSize: 18, fontWeight: "700" },
  statLabel: { color: "rgba(255,255,255,0.85)", fontSize: 11 },
  statDivider: { width: 1, height: 28, backgroundColor: "rgba(255,255,255,0.3)" },
  menu: { padding: 16, gap: 8 },
  item: { flexDirection: "row", alignItems: "center", padding: 14, backgroundColor: theme.color.surfaceSecondary, borderRadius: 12, borderWidth: 1, borderColor: theme.color.border, gap: 12 },
  iconBox: { width: 36, height: 36, borderRadius: 10, backgroundColor: "rgba(255,153,51,0.12)", alignItems: "center", justifyContent: "center" },
  itemLabel: { flex: 1, fontSize: 15, color: theme.color.onSurface, fontWeight: "600" },
  version: { textAlign: "center", color: theme.color.muted, fontSize: 11 },
  loyaltyCard: { flexDirection: "row", padding: 16, borderRadius: 14, backgroundColor: theme.color.brandSecondary, gap: 12, alignItems: "center" },
  loyaltyTier: { color: theme.color.brandTertiary, fontSize: 13, fontWeight: "800", letterSpacing: 1 },
  loyaltyPts: { color: "#fff", fontSize: 18, fontWeight: "700", marginTop: 4 },
  loyaltyHint: { color: "rgba(255,255,255,0.75)", fontSize: 10, marginTop: 4 },
  refBox: { alignItems: "center", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: theme.color.brandTertiary },
  refLabel: { color: theme.color.brandTertiary, fontSize: 8, fontWeight: "800", letterSpacing: 1 },
  refCode: { color: "#fff", fontSize: 13, fontWeight: "800", marginTop: 2 },
});
