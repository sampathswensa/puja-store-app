import { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator } from "react-native";
import { Image } from "expo-image";
import { useRouter, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/api";
import { theme } from "@/src/theme";

export default function Wishlist() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await api.wishlist());
    } finally {
      setLoading(false);
    }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const remove = async (id: string) => {
    await api.removeWishlist(id);
    load();
  };

  if (loading) return <View style={styles.center}><ActivityIndicator color={theme.color.brandPrimary} /></View>;

  return (
    <View style={{ flex: 1, backgroundColor: theme.color.surface }} testID="wishlist-screen">
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={theme.color.brandSecondary} />
        </Pressable>
        <Text style={styles.title}>Wishlist</Text>
        <View style={{ width: 24 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        {items.length === 0 ? (
          <View style={styles.empty}>
            <Text style={{ fontSize: 64 }}>💝</Text>
            <Text style={styles.emptyText}>Your wishlist is empty</Text>
            <Text style={styles.emptySub}>Save items you love for later</Text>
            <Pressable style={styles.cta} onPress={() => router.push("/(tabs)/shop")}>
              <Text style={styles.ctaText}>Browse Products</Text>
            </Pressable>
          </View>
        ) : items.map((p) => (
          <Pressable key={p.id} style={styles.card} onPress={() => router.push(`/product/${p.id}`)} testID={`wish-${p.id}`}>
            <Image source={{ uri: p.images[0] }} style={styles.img} contentFit="cover" />
            <View style={{ flex: 1 }}>
              <Text style={styles.name} numberOfLines={2}>{p.name}</Text>
              <Text style={styles.price}>₹{p.price}</Text>
              <View style={styles.rate}>
                <Ionicons name="star" size={11} color={theme.color.brandTertiary} />
                <Text style={styles.rateText}>{p.rating} ({p.review_count})</Text>
              </View>
            </View>
            <Pressable style={styles.removeBtn} onPress={() => remove(p.id)} testID={`wish-remove-${p.id}`}>
              <Ionicons name="heart-dislike" size={18} color={theme.color.error} />
            </Pressable>
          </Pressable>
        ))}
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
  cta: { backgroundColor: theme.color.brandPrimary, paddingVertical: 12, paddingHorizontal: 28, borderRadius: 12, marginTop: 20 },
  ctaText: { color: "#fff", fontWeight: "700" },
  card: { flexDirection: "row", gap: 12, padding: 12, backgroundColor: theme.color.surfaceSecondary, borderRadius: 14, borderWidth: 1, borderColor: theme.color.border, marginBottom: 10, alignItems: "center" },
  img: { width: 70, height: 70, borderRadius: 10, backgroundColor: theme.color.surface },
  name: { fontSize: 13, fontWeight: "600", color: theme.color.onSurface },
  price: { fontSize: 15, fontWeight: "700", color: theme.color.brandSecondary, marginTop: 4 },
  rate: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
  rateText: { fontSize: 11, color: theme.color.muted },
  removeBtn: { padding: 8 },
});
