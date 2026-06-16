import { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Dimensions,
  TextInput,
} from "react-native";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { api, getToken } from "@/src/api";
import { theme } from "@/src/theme";

const { width } = Dimensions.get("window");

export default function ProductDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [product, setProduct] = useState<any>(null);
  const [related, setRelated] = useState<any[]>([]);
  const [adding, setAdding] = useState(false);
  const [wishing, setWishing] = useState(false);
  const [inWishlist, setInWishlist] = useState(false);
  const [imgIdx, setImgIdx] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const p = await api.product(id);
      setProduct(p);
      const sim = await api.products({ category: p.category_id });
      setRelated(sim.filter((x: any) => x.id !== p.id).slice(0, 6));
      const t = await getToken();
      if (t) {
        try {
          const wl = await api.wishlist();
          setInWishlist(wl.some((w: any) => w.id === p.id));
        } catch (e) {}
      }
    })();
  }, [id]);

  const showToast = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(null), 2000);
  };

  const addCart = async () => {
    const t = await getToken();
    if (!t) {
      router.push("/auth/login");
      return;
    }
    setAdding(true);
    try {
      await api.addToCart(product.id, 1);
      try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); } catch {}
      showToast("Added to cart 🪔");
    } catch (e: any) {
      showToast(e.message || "Failed to add");
    } finally {
      setAdding(false);
    }
  };

  const toggleWish = async () => {
    const t = await getToken();
    if (!t) {
      router.push("/auth/login");
      return;
    }
    setWishing(true);
    try {
      if (inWishlist) {
        await api.removeWishlist(product.id);
        setInWishlist(false);
      } else {
        await api.addWishlist(product.id);
        setInWishlist(true);
        try { Haptics.selectionAsync(); } catch {}
      }
    } finally {
      setWishing(false);
    }
  };

  if (!product) {
    return <View style={styles.center}><ActivityIndicator color={theme.color.brandPrimary} /></View>;
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.color.surface }} testID="product-detail-screen">
      <ScrollView contentContainerStyle={{ paddingBottom: 110 }}>
        <View>
          <Image source={{ uri: product.images[imgIdx] }} style={styles.heroImg} contentFit="cover" />
          <View style={[styles.topBar, { top: insets.top + 8 }]}>
            <Pressable style={styles.iconBtn} onPress={() => router.back()} testID="pd-back">
              <Ionicons name="chevron-back" size={22} color={theme.color.brandSecondary} />
            </Pressable>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Pressable style={styles.iconBtn} onPress={toggleWish} testID="pd-wishlist-toggle" disabled={wishing}>
                <Ionicons name={inWishlist ? "heart" : "heart-outline"} size={22} color={inWishlist ? theme.color.error : theme.color.brandSecondary} />
              </Pressable>
            </View>
          </View>
          {product.images.length > 1 && (
            <View style={styles.dots}>
              {product.images.map((_: any, i: number) => (
                <Pressable key={i} onPress={() => setImgIdx(i)}>
                  <View style={[styles.dot, i === imgIdx && styles.dotActive]} />
                </Pressable>
              ))}
            </View>
          )}
        </View>

        <View style={styles.body}>
          <Text style={styles.cat}>{product.category_name.toUpperCase()}</Text>
          <Text style={styles.name}>{product.name}</Text>
          <View style={styles.ratingRow}>
            <View style={styles.starBox}>
              <Ionicons name="star" size={12} color="#fff" />
              <Text style={styles.starText}>{product.rating}</Text>
            </View>
            <Text style={styles.reviewCount}>{product.review_count} reviews</Text>
          </View>

          <View style={styles.priceBlock}>
            <Text style={styles.price}>₹{product.price}</Text>
            {product.mrp > product.price && (
              <>
                <Text style={styles.mrp}>₹{product.mrp}</Text>
                <Text style={styles.off}>{product.discount_percent}% off</Text>
              </>
            )}
          </View>

          <Text style={styles.stockText}>
            {product.stock > 0 ? `✓ In stock (${product.stock} available)` : "✗ Out of stock"}
          </Text>

          <View style={styles.divider} />
          <Text style={styles.sectionTitle}>Description</Text>
          <Text style={styles.desc}>{product.description}</Text>

          <View style={styles.divider} />
          <Text style={styles.sectionTitle}>Why devotees love this</Text>
          <Feature icon="ribbon" text="Hand-picked and blessed before dispatch" />
          <Feature icon="leaf" text="Made with pure, natural ingredients" />
          <Feature icon="shield-checkmark" text="100% authentic & quality assured" />
          <Feature icon="cube" text="Free delivery on orders above ₹499" />

          {related.length > 0 && (
            <>
              <View style={styles.divider} />
              <Text style={styles.sectionTitle}>Similar items</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingVertical: 8 }}>
                {related.map((r) => (
                  <Pressable key={r.id} style={styles.relCard} onPress={() => router.replace(`/product/${r.id}`)}>
                    <Image source={{ uri: r.images[0] }} style={styles.relImg} contentFit="cover" />
                    <Text style={styles.relName} numberOfLines={2}>{r.name}</Text>
                    <Text style={styles.relPrice}>₹{r.price}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </>
          )}

          <View style={styles.divider} />
          <ReviewsSection productId={product.id} />
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
        <Pressable style={styles.cartBtn} onPress={addCart} disabled={adding || product.stock === 0} testID="pd-add-to-cart">
          {adding ? <ActivityIndicator color="#fff" /> : (
            <>
              <Ionicons name="cart" size={18} color="#fff" />
              <Text style={styles.cartBtnText}>Add to Cart · ₹{product.price}</Text>
            </>
          )}
        </Pressable>
      </View>

      {toast && (
        <View style={[styles.toast, { bottom: insets.bottom + 90 }]} testID="pd-toast">
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}
    </View>
  );
}

function Feature({ icon, text }: any) {
  return (
    <View style={styles.feat}>
      <View style={styles.featIcon}>
        <Ionicons name={icon} size={16} color={theme.color.brandPrimary} />
      </View>
      <Text style={styles.featText}>{text}</Text>
    </View>
  );
}

function ReviewsSection({ productId }: { productId: string }) {
  const [list, setList] = useState<any[]>([]);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setList(await api.reviews(productId));
  };
  useEffect(() => { load(); }, [productId]);

  const submit = async () => {
    const t = await getToken();
    if (!t) { setError("Please sign in to leave a review"); return; }
    if (!comment.trim()) { setError("Add a comment"); return; }
    setSubmitting(true);
    setError(null);
    try {
      await api.addReview(productId, { rating, comment: comment.trim() });
      setComment("");
      setRating(5);
      load();
    } catch (e: any) { setError(e.message); }
    finally { setSubmitting(false); }
  };

  return (
    <View testID="reviews-section">
      <Text style={styles.sectionTitle}>Reviews ({list.length})</Text>
      <View style={styles.reviewForm}>
        <View style={{ flexDirection: "row", gap: 4, marginBottom: 8 }}>
          {[1,2,3,4,5].map(n => (
            <Pressable key={n} onPress={() => setRating(n)} testID={`review-star-${n}`}>
              <Ionicons name={n <= rating ? "star" : "star-outline"} size={26} color={theme.color.brandTertiary} />
            </Pressable>
          ))}
        </View>
        <TextInput
          value={comment}
          onChangeText={setComment}
          placeholder="Share your experience with this product..."
          placeholderTextColor={theme.color.muted}
          multiline
          style={styles.reviewInput}
          testID="review-comment-input"
        />
        {error && <Text style={{ color: theme.color.error, marginTop: 6, fontSize: 12 }}>{error}</Text>}
        <Pressable style={styles.reviewSubmit} onPress={submit} disabled={submitting} testID="review-submit">
          {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.reviewSubmitText}>Submit Review</Text>}
        </Pressable>
      </View>
      {list.map(r => (
        <View key={r.id} style={styles.reviewItem} testID={`review-${r.id}`}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ fontWeight: "700", color: theme.color.onSurface }}>{r.user_name}</Text>
            <View style={{ flexDirection: "row", gap: 1 }}>
              {[1,2,3,4,5].map(n => (
                <Ionicons key={n} name={n <= r.rating ? "star" : "star-outline"} size={12} color={theme.color.brandTertiary} />
              ))}
            </View>
          </View>
          <Text style={{ color: theme.color.onSurfaceSecondary, marginTop: 4, fontSize: 13 }}>{r.comment}</Text>
          <Text style={{ color: theme.color.muted, fontSize: 10, marginTop: 4 }}>{new Date(r.created_at).toLocaleDateString()}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: theme.color.surface },
  heroImg: { width, height: width * 0.95, backgroundColor: theme.color.surfaceSecondary },
  topBar: { position: "absolute", left: 16, right: 16, flexDirection: "row", justifyContent: "space-between" },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.95)", alignItems: "center", justifyContent: "center" },
  dots: { position: "absolute", bottom: 16, alignSelf: "center", flexDirection: "row", gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.5)" },
  dotActive: { backgroundColor: "#fff", width: 18 },
  body: { padding: 20 },
  cat: { fontSize: 11, letterSpacing: 1.5, color: theme.color.brandPrimary, fontWeight: "700" },
  name: { fontSize: 22, fontWeight: "700", color: theme.color.brandSecondary, marginTop: 6, lineHeight: 30 },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 },
  starBox: { backgroundColor: theme.color.success, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, flexDirection: "row", alignItems: "center", gap: 3 },
  starText: { color: "#fff", fontSize: 11, fontWeight: "700" },
  reviewCount: { fontSize: 12, color: theme.color.muted },
  priceBlock: { flexDirection: "row", alignItems: "baseline", gap: 10, marginTop: 16 },
  price: { fontSize: 30, fontWeight: "700", color: theme.color.onSurface },
  mrp: { fontSize: 16, color: theme.color.muted, textDecorationLine: "line-through" },
  off: { fontSize: 14, fontWeight: "700", color: theme.color.success },
  stockText: { fontSize: 13, color: theme.color.success, marginTop: 6, fontWeight: "600" },
  divider: { height: 1, backgroundColor: theme.color.divider, marginVertical: 20 },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: theme.color.brandSecondary, marginBottom: 8 },
  desc: { fontSize: 14, color: theme.color.onSurfaceSecondary, lineHeight: 22 },
  feat: { flexDirection: "row", alignItems: "center", gap: 12, marginVertical: 6 },
  featIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: theme.color.surfaceSecondary, alignItems: "center", justifyContent: "center" },
  featText: { fontSize: 13, color: theme.color.onSurface, flex: 1 },
  relCard: { width: 140 },
  relImg: { width: 140, height: 140, borderRadius: 12, backgroundColor: theme.color.surfaceSecondary },
  relName: { fontSize: 12, color: theme.color.onSurface, fontWeight: "600", marginTop: 6, minHeight: 32 },
  relPrice: { fontSize: 14, fontWeight: "700", color: theme.color.brandSecondary, marginTop: 2 },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: theme.color.surface, padding: 16, borderTopWidth: 1, borderTopColor: theme.color.divider },
  cartBtn: { backgroundColor: theme.color.brandPrimary, borderRadius: 14, paddingVertical: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  cartBtnText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  toast: { position: "absolute", left: 24, right: 24, backgroundColor: theme.color.brandSecondary, padding: 14, borderRadius: 12, alignItems: "center" },
  toastText: { color: "#fff", fontWeight: "600" },
  reviewForm: { padding: 14, backgroundColor: theme.color.surfaceSecondary, borderRadius: 14, borderWidth: 1, borderColor: theme.color.border, marginBottom: 16 },
  reviewInput: { borderWidth: 1, borderColor: theme.color.border, borderRadius: 10, padding: 12, fontSize: 13, color: theme.color.onSurface, backgroundColor: theme.color.surface, minHeight: 70 },
  reviewSubmit: { backgroundColor: theme.color.brandPrimary, padding: 12, borderRadius: 10, alignItems: "center", marginTop: 10 },
  reviewSubmitText: { color: "#fff", fontWeight: "700" },
  reviewItem: { padding: 12, backgroundColor: theme.color.surfaceSecondary, borderRadius: 12, marginBottom: 8, borderWidth: 1, borderColor: theme.color.border },
});
