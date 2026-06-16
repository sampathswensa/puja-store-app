import { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  RefreshControl,
  ImageBackground,
} from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api, getStoredUser } from "@/src/api";
import { theme, HERO_IMAGE } from "@/src/theme";

export default function Home() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [user, setUser] = useState<any>(null);
  const [quote, setQuote] = useState<any>(null);
  const [cats, setCats] = useState<any[]>([]);
  const [trending, setTrending] = useState<any[]>([]);
  const [best, setBest] = useState<any[]>([]);
  const [bundles, setBundles] = useState<any[]>([]);
  const [deities, setDeities] = useState<any[]>([]);
  const [videos, setVideos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [u, q, c, t, b, bun, d, v] = await Promise.all([
        getStoredUser(),
        api.quoteOfDay(),
        api.categories(),
        api.products({ trending: true }),
        api.products({ best_seller: true }),
        api.products({ bundle: true }),
        api.deities(),
        api.videos(),
      ]);
      setUser(u);
      setQuote(q);
      setCats(c);
      setTrending(t);
      setBest(b);
      setBundles(bun);
      setDeities(d);
      setVideos(v);
    } catch (e) {
      console.warn(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  if (loading) {
    return (
      <View style={styles.center} testID="home-loading">
        <ActivityIndicator color={theme.color.brandPrimary} size="large" />
      </View>
    );
  }

  const firstName = (user?.name || "Devotee").split(" ")[0];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.color.surface }}
      contentContainerStyle={{ paddingBottom: 32 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.color.brandPrimary} />}
      testID="home-screen"
    >
      {/* Hero quote banner */}
      <ImageBackground
        source={{ uri: HERO_IMAGE }}
        style={[styles.hero, { paddingTop: insets.top + 16 }]}
        imageStyle={{ borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }}
      >
        <LinearGradient
          colors={["rgba(51,20,0,0.15)", "rgba(51,20,0,0.85)"]}
          style={StyleSheet.absoluteFill as any}
        />
        <View style={styles.heroTop}>
          <View>
            <Text style={styles.greeting}>Namaste, {firstName} 🙏</Text>
            <Text style={styles.greetingSub}>May today bring blessings</Text>
          </View>
          <Pressable
            style={styles.bellBtn}
            onPress={() => router.push("/wishlist")}
            testID="home-wishlist-icon"
          >
            <Ionicons name="heart" size={20} color="#fff" />
          </Pressable>
        </View>

        <View style={styles.quoteCard} testID="quote-of-day">
          <Text style={styles.quoteLabel}>QUOTE OF THE DAY</Text>
          <Text style={styles.quoteText}>{quote?.text}</Text>
          <Text style={styles.quoteAuthor}>— {quote?.author}</Text>
        </View>
      </ImageBackground>

      {/* Search bar */}
      <Pressable
        style={styles.searchBar}
        onPress={() => router.push("/(tabs)/shop")}
        testID="home-search-bar"
      >
        <Ionicons name="search" size={18} color={theme.color.muted} />
        <Text style={styles.searchText}>Search puja items, idols, malas...</Text>
      </Pressable>

      {/* Categories */}
      <SectionHeader title="Shop by Category" onSeeAll={() => router.push("/(tabs)/shop")} />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
        testID="categories-scroll"
      >
        {cats.map((c) => (
          <Pressable
            key={c.id}
            style={styles.catCard}
            onPress={() => router.push({ pathname: "/(tabs)/shop", params: { category: c.id } })}
            testID={`category-${c.slug}`}
          >
            <View style={styles.catIcon}>
              <Text style={{ fontSize: 30 }}>{c.icon}</Text>
            </View>
            <Text numberOfLines={2} style={styles.catName}>{c.name}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Festival bundles */}
      {bundles.length > 0 && (
        <>
          <SectionHeader title="🎁 Festival Bundles · Save up to 40%" />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
            testID="bundles-scroll"
          >
            {bundles.map((p) => (
              <Pressable
                key={p.id}
                style={styles.bundleCard}
                onPress={() => router.push(`/product/${p.id}`)}
                testID={`bundle-${p.id}`}
              >
                <Image source={{ uri: p.images[0] }} style={styles.bundleImg} contentFit="cover" />
                <LinearGradient
                  colors={["rgba(51,20,0,0)", "rgba(51,20,0,0.85)"]}
                  style={styles.bundleScrim}
                />
                {p.festival && (
                  <View style={styles.festivalBadge}>
                    <Text style={styles.festivalBadgeText}>{p.festival.toUpperCase()}</Text>
                  </View>
                )}
                <View style={styles.bundleContent}>
                  <Text style={styles.bundleName} numberOfLines={2}>{p.name}</Text>
                  <Text style={styles.bundleItems} numberOfLines={1}>
                    {p.bundle_items?.length || 0} items included
                  </Text>
                  <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8, marginTop: 4 }}>
                    <Text style={styles.bundlePrice}>₹{p.price}</Text>
                    <Text style={styles.bundleMrp}>₹{p.mrp}</Text>
                    <Text style={styles.bundleOff}>{p.discount_percent}% OFF</Text>
                  </View>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </>
      )}

      {/* Trending */}
      <SectionHeader title="🔥 Trending Now" onSeeAll={() => router.push("/(tabs)/shop")} />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
      >
        {trending.map((p) => (
          <ProductCardHorizontal key={p.id} p={p} onPress={() => router.push(`/product/${p.id}`)} />
        ))}
      </ScrollView>

      {/* Deities row */}
      <SectionHeader title="🕉️ Daily Darshan" />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
        testID="deities-scroll"
      >
        {deities.map((d) => (
          <View key={d.id} style={styles.deityCard} testID={`deity-${d.id}`}>
            <View style={styles.deityAvatar}>
              <Text style={{ fontSize: 32 }}>🙏</Text>
            </View>
            <Text style={styles.deityName}>{d.name}</Text>
            <Text style={styles.deityMantra} numberOfLines={2}>{d.mantra}</Text>
          </View>
        ))}
      </ScrollView>

      {/* Best sellers grid */}
      <SectionHeader title="⭐ Best Sellers" onSeeAll={() => router.push("/(tabs)/shop")} />
      <View style={styles.grid}>
        {best.slice(0, 4).map((p) => (
          <ProductCardGrid key={p.id} p={p} onPress={() => router.push(`/product/${p.id}`)} />
        ))}
      </View>

      {/* Devotional videos */}
      <SectionHeader title="🎬 Devotional Videos" />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
      >
        {videos.map((v) => (
          <View key={v.id} style={styles.videoCard} testID={`video-${v.id}`}>
            <Image source={{ uri: v.thumbnail }} style={styles.videoThumb} contentFit="cover" />
            <View style={styles.playBadge}>
              <Ionicons name="play" size={20} color="#fff" />
            </View>
            <Text style={styles.videoCat}>{v.category}</Text>
            <Text style={styles.videoTitle} numberOfLines={2}>{v.title}</Text>
          </View>
        ))}
      </ScrollView>

      <View style={{ height: 24 }} />
      <Text style={styles.footer}>Made with devotion 🙏</Text>
    </ScrollView>
  );
}

function SectionHeader({ title, onSeeAll }: { title: string; onSeeAll?: () => void }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {onSeeAll && (
        <Pressable onPress={onSeeAll}>
          <Text style={styles.seeAll}>See all</Text>
        </Pressable>
      )}
    </View>
  );
}

export function ProductCardHorizontal({ p, onPress }: { p: any; onPress: () => void }) {
  return (
    <Pressable style={styles.prodHCard} onPress={onPress} testID={`product-h-${p.id}`}>
      <Image source={{ uri: p.images[0] }} style={styles.prodHImg} contentFit="cover" />
      {p.discount_percent > 0 && (
        <View style={styles.discountBadge}>
          <Text style={styles.discountText}>{p.discount_percent}% OFF</Text>
        </View>
      )}
      <Text style={styles.prodHName} numberOfLines={2}>{p.name}</Text>
      <View style={styles.priceRow}>
        <Text style={styles.prodPrice}>₹{p.price}</Text>
        {p.mrp > p.price && <Text style={styles.prodMrp}>₹{p.mrp}</Text>}
      </View>
      <View style={styles.ratingRow}>
        <Ionicons name="star" size={11} color={theme.color.brandTertiary} />
        <Text style={styles.ratingText}>{p.rating} ({p.review_count})</Text>
      </View>
    </Pressable>
  );
}

export function ProductCardGrid({ p, onPress }: { p: any; onPress: () => void }) {
  return (
    <Pressable style={styles.gridCard} onPress={onPress} testID={`product-grid-${p.id}`}>
      <Image source={{ uri: p.images[0] }} style={styles.gridImg} contentFit="cover" />
      {p.discount_percent > 0 && (
        <View style={styles.discountBadge}>
          <Text style={styles.discountText}>{p.discount_percent}% OFF</Text>
        </View>
      )}
      <View style={{ padding: 10 }}>
        <Text style={styles.prodHName} numberOfLines={2}>{p.name}</Text>
        <View style={styles.priceRow}>
          <Text style={styles.prodPrice}>₹{p.price}</Text>
          {p.mrp > p.price && <Text style={styles.prodMrp}>₹{p.mrp}</Text>}
        </View>
        <View style={styles.ratingRow}>
          <Ionicons name="star" size={11} color={theme.color.brandTertiary} />
          <Text style={styles.ratingText}>{p.rating} ({p.review_count})</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: theme.color.surface },
  hero: { paddingBottom: 24, paddingHorizontal: 20, minHeight: 260 },
  heroTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  greeting: { color: "#fff", fontSize: 20, fontWeight: "700" },
  greetingSub: { color: "rgba(255,255,255,0.85)", fontSize: 13, marginTop: 2 },
  bellBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },
  quoteCard: { marginTop: 24, backgroundColor: "rgba(255,255,255,0.12)", borderRadius: 16, padding: 16, borderWidth: 1, borderColor: "rgba(255,215,0,0.35)" },
  quoteLabel: { color: theme.color.brandTertiary, fontSize: 11, fontWeight: "700", letterSpacing: 1.5 },
  quoteText: { color: "#fff", fontSize: 17, fontWeight: "500", marginTop: 8, lineHeight: 24, fontStyle: "italic" },
  quoteAuthor: { color: "rgba(255,255,255,0.7)", fontSize: 12, marginTop: 8 },
  searchBar: { flexDirection: "row", alignItems: "center", marginHorizontal: 16, marginTop: 16, padding: 14, backgroundColor: theme.color.surfaceSecondary, borderRadius: 14, gap: 10, borderWidth: 1, borderColor: theme.color.border },
  searchText: { color: theme.color.muted, fontSize: 14 },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, marginTop: 24, marginBottom: 12 },
  sectionTitle: { fontSize: 18, fontWeight: "700", color: theme.color.brandSecondary },
  seeAll: { color: theme.color.brandPrimary, fontSize: 13, fontWeight: "600" },
  catCard: { width: 84, alignItems: "center" },
  catIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: theme.color.surfaceSecondary, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: theme.color.brandTertiary },
  catName: { fontSize: 12, color: theme.color.onSurfaceSecondary, marginTop: 8, textAlign: "center", fontWeight: "500" },
  prodHCard: { width: 160, backgroundColor: theme.color.surface, borderRadius: 14, borderWidth: 1, borderColor: theme.color.border, overflow: "hidden", padding: 10 },
  prodHImg: { width: "100%", height: 120, borderRadius: 10, backgroundColor: theme.color.surfaceSecondary },
  prodHName: { fontSize: 13, color: theme.color.onSurface, fontWeight: "600", marginTop: 8, minHeight: 34 },
  priceRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  prodPrice: { fontSize: 15, fontWeight: "700", color: theme.color.brandSecondary },
  prodMrp: { fontSize: 12, color: theme.color.muted, textDecorationLine: "line-through" },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  ratingText: { fontSize: 11, color: theme.color.muted },
  discountBadge: { position: "absolute", top: 8, left: 8, backgroundColor: theme.color.brandSecondary, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 4, zIndex: 1 },
  discountText: { color: "#fff", fontSize: 10, fontWeight: "700" },
  deityCard: { width: 120, alignItems: "center", backgroundColor: theme.color.surfaceSecondary, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: theme.color.brandTertiary },
  deityAvatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: theme.color.surface, alignItems: "center", justifyContent: "center" },
  deityName: { fontSize: 12, fontWeight: "700", color: theme.color.brandSecondary, marginTop: 8, textAlign: "center" },
  deityMantra: { fontSize: 10, color: theme.color.muted, marginTop: 4, textAlign: "center", fontStyle: "italic" },
  grid: { paddingHorizontal: 16, flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 12 },
  gridCard: { width: "47.5%", backgroundColor: theme.color.surface, borderRadius: 14, borderWidth: 1, borderColor: theme.color.border, overflow: "hidden", marginBottom: 12 },
  gridImg: { width: "100%", height: 140, backgroundColor: theme.color.surfaceSecondary },
  videoCard: { width: 220 },
  videoThumb: { width: 220, height: 130, borderRadius: 12, backgroundColor: theme.color.surfaceSecondary },
  playBadge: { position: "absolute", top: 50, left: 96, width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(128,0,0,0.85)", alignItems: "center", justifyContent: "center" },
  videoCat: { color: theme.color.brandPrimary, fontSize: 11, fontWeight: "700", marginTop: 8, letterSpacing: 0.5 },
  videoTitle: { fontSize: 13, color: theme.color.onSurface, fontWeight: "600", marginTop: 2 },
  footer: { textAlign: "center", color: theme.color.muted, fontSize: 12, marginTop: 16 },
  bundleCard: { width: 280, height: 180, borderRadius: 16, overflow: "hidden", backgroundColor: theme.color.surfaceTertiary },
  bundleImg: { ...StyleSheet.absoluteFillObject as any, width: "100%", height: "100%" },
  bundleScrim: { ...StyleSheet.absoluteFillObject as any },
  bundleContent: { position: "absolute", left: 16, right: 16, bottom: 16 },
  bundleName: { color: "#fff", fontSize: 16, fontWeight: "700", marginBottom: 2 },
  bundleItems: { color: "rgba(255,255,255,0.85)", fontSize: 11 },
  bundlePrice: { color: theme.color.brandTertiary, fontSize: 20, fontWeight: "800" },
  bundleMrp: { color: "rgba(255,255,255,0.7)", fontSize: 13, textDecorationLine: "line-through" },
  bundleOff: { color: "#fff", fontSize: 11, fontWeight: "700", backgroundColor: theme.color.brandPrimary, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  festivalBadge: { position: "absolute", top: 12, left: 12, backgroundColor: theme.color.brandSecondary, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  festivalBadgeText: { color: "#fff", fontSize: 10, fontWeight: "800", letterSpacing: 1 },
});
