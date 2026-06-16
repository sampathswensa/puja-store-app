import { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  TextInput,
  ActivityIndicator,
  FlatList,
} from "react-native";
import { Image } from "expo-image";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/api";
import { theme } from "@/src/theme";

export default function Shop() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ category?: string }>();
  const [cats, setCats] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [selectedCat, setSelectedCat] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (params.category) setSelectedCat(params.category);
  }, [params.category]);

  useEffect(() => {
    (async () => {
      const c = await api.categories();
      setCats(c);
    })();
  }, []);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const filters: any = {};
      if (selectedCat !== "all") filters.category = selectedCat;
      if (search.trim()) filters.q = search.trim();
      if (sort) filters.sort = sort;
      const data = await api.products(filters);
      setProducts(data);
    } finally {
      setLoading(false);
    }
  }, [selectedCat, search, sort]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  return (
    <View style={{ flex: 1, backgroundColor: theme.color.surface }} testID="shop-screen">
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Text style={styles.headerTitle}>Sacred Marketplace</Text>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={18} color={theme.color.muted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search products..."
            placeholderTextColor={theme.color.muted}
            style={styles.searchInput}
            returnKeyType="search"
            testID="shop-search-input"
          />
          {search ? (
            <Pressable onPress={() => setSearch("")}>
              <Ionicons name="close-circle" size={18} color={theme.color.muted} />
            </Pressable>
          ) : null}
        </View>

        {/* Category chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingVertical: 4 }}
          style={{ marginTop: 4 }}
          testID="category-chips"
        >
          <Chip
            label="All"
            selected={selectedCat === "all"}
            onPress={() => setSelectedCat("all")}
            tid="chip-all"
          />
          {cats.map((c) => (
            <Chip
              key={c.id}
              label={`${c.icon} ${c.name}`}
              selected={selectedCat === c.id}
              onPress={() => setSelectedCat(c.id)}
              tid={`chip-${c.slug}`}
            />
          ))}
        </ScrollView>

        {/* Sort row */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
          style={{ marginTop: 4, marginBottom: 8 }}
        >
          <SortChip label="Sort" selected={false} onPress={() => {}} icon="swap-vertical" />
          <SortChip label="Price ↑" selected={sort === "price_asc"} onPress={() => setSort(sort === "price_asc" ? null : "price_asc")} />
          <SortChip label="Price ↓" selected={sort === "price_desc"} onPress={() => setSort(sort === "price_desc" ? null : "price_desc")} />
          <SortChip label="Top Rated" selected={sort === "rating"} onPress={() => setSort(sort === "rating" ? null : "rating")} />
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.loading}><ActivityIndicator color={theme.color.brandPrimary} /></View>
      ) : products.length === 0 ? (
        <View style={styles.empty} testID="shop-empty">
          <Text style={{ fontSize: 48 }}>🪔</Text>
          <Text style={styles.emptyText}>No products found</Text>
          <Text style={styles.emptySub}>Try a different category or search term</Text>
        </View>
      ) : (
        <FlatList
          data={products}
          keyExtractor={(p) => p.id}
          numColumns={2}
          columnWrapperStyle={{ justifyContent: "space-between", paddingHorizontal: 16 }}
          contentContainerStyle={{ paddingTop: 12, paddingBottom: 24 }}
          renderItem={({ item }) => (
            <Pressable style={styles.card} onPress={() => router.push(`/product/${item.id}`)} testID={`shop-product-${item.id}`}>
              <Image source={{ uri: item.images[0] }} style={styles.cardImg} contentFit="cover" />
              {item.discount_percent > 0 && (
                <View style={styles.disc}><Text style={styles.discText}>{item.discount_percent}% OFF</Text></View>
              )}
              <View style={{ padding: 10 }}>
                <Text style={styles.cardName} numberOfLines={2}>{item.name}</Text>
                <View style={styles.priceRow}>
                  <Text style={styles.price}>₹{item.price}</Text>
                  {item.mrp > item.price && <Text style={styles.mrp}>₹{item.mrp}</Text>}
                </View>
                <View style={styles.rate}>
                  <Ionicons name="star" size={11} color={theme.color.brandTertiary} />
                  <Text style={styles.rateText}>{item.rating} ({item.review_count})</Text>
                </View>
              </View>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

function Chip({ label, selected, onPress, tid }: { label: string; selected: boolean; onPress: () => void; tid: string }) {
  return (
    <Pressable
      onPress={onPress}
      testID={tid}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

function SortChip({ label, selected, onPress, icon }: { label: string; selected: boolean; onPress: () => void; icon?: any }) {
  return (
    <Pressable onPress={onPress} style={[styles.sortChip, selected && styles.sortChipSelected]}>
      {icon && <Ionicons name={icon} size={12} color={selected ? "#fff" : theme.color.muted} />}
      <Text style={[styles.sortChipText, selected && { color: "#fff" }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { backgroundColor: theme.color.surface, paddingBottom: 4, borderBottomWidth: 1, borderBottomColor: theme.color.divider },
  headerTitle: { fontSize: 22, fontWeight: "700", color: theme.color.brandSecondary, paddingHorizontal: 16, marginBottom: 12 },
  searchBar: { flexDirection: "row", alignItems: "center", gap: 8, marginHorizontal: 16, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: theme.color.surfaceSecondary, borderRadius: 12, borderWidth: 1, borderColor: theme.color.border, marginBottom: 12 },
  searchInput: { flex: 1, fontSize: 14, color: theme.color.onSurface, paddingVertical: 0 },
  chip: { height: 36, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1, borderColor: theme.color.border, backgroundColor: theme.color.surface, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  chipSelected: { backgroundColor: theme.color.brandSecondary, borderColor: theme.color.brandSecondary },
  chipText: { fontSize: 13, color: theme.color.onSurfaceSecondary, fontWeight: "500" },
  chipTextSelected: { color: "#fff", fontWeight: "600" },
  sortChip: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14, borderWidth: 1, borderColor: theme.color.border, backgroundColor: theme.color.surface, flexShrink: 0 },
  sortChipSelected: { backgroundColor: theme.color.brandPrimary, borderColor: theme.color.brandPrimary },
  sortChipText: { fontSize: 12, color: theme.color.muted, fontWeight: "500" },
  loading: { flex: 1, alignItems: "center", justifyContent: "center" },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32 },
  emptyText: { fontSize: 16, color: theme.color.onSurfaceSecondary, fontWeight: "600", marginTop: 12 },
  emptySub: { fontSize: 13, color: theme.color.muted, marginTop: 4 },
  card: { width: "47.5%", backgroundColor: theme.color.surface, borderRadius: 14, borderWidth: 1, borderColor: theme.color.border, overflow: "hidden", marginBottom: 12 },
  cardImg: { width: "100%", height: 150, backgroundColor: theme.color.surfaceSecondary },
  cardName: { fontSize: 13, color: theme.color.onSurface, fontWeight: "600", minHeight: 34 },
  priceRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  price: { fontSize: 15, fontWeight: "700", color: theme.color.brandSecondary },
  mrp: { fontSize: 12, color: theme.color.muted, textDecorationLine: "line-through" },
  rate: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  rateText: { fontSize: 11, color: theme.color.muted },
  disc: { position: "absolute", top: 8, left: 8, backgroundColor: theme.color.brandSecondary, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 4 },
  discText: { color: "#fff", fontSize: 10, fontWeight: "700" },
});
