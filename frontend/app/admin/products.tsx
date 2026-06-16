import { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, TextInput, Modal, KeyboardAvoidingView, Platform } from "react-native";
import { Image } from "expo-image";
import { useRouter, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/api";
import { theme } from "@/src/theme";

const initial = { name: "", category_id: "", price: "", mrp: "", description: "", images: "", stock: "10", festival: "", is_bundle: false };

export default function AdminProducts() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [products, setProducts] = useState<any[]>([]);
  const [cats, setCats] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState<any>(initial);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [p, c] = await Promise.all([api.products(), api.categories()]);
      setProducts(p);
      setCats(c);
    } finally { setLoading(false); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const openCreate = () => {
    setEditing(null);
    setForm({ ...initial, category_id: cats[0]?.id || "" });
    setShowForm(true);
    setError(null);
  };

  const openEdit = (p: any) => {
    setEditing(p);
    setForm({
      name: p.name,
      category_id: p.category_id,
      price: String(p.price),
      mrp: String(p.mrp),
      description: p.description,
      images: p.images.join(", "),
      stock: String(p.stock),
      festival: p.festival || "",
      is_bundle: p.is_bundle || false,
    });
    setShowForm(true);
    setError(null);
  };

  const save = async () => {
    if (!form.name || !form.category_id || !form.price || !form.mrp) {
      setError("Fill name, category, price, mrp"); return;
    }
    const body = {
      name: form.name,
      category_id: form.category_id,
      price: parseFloat(form.price),
      mrp: parseFloat(form.mrp),
      description: form.description,
      images: form.images.split(",").map((s: string) => s.trim()).filter(Boolean),
      stock: parseInt(form.stock || "0", 10),
      is_featured: false,
      is_trending: false,
      is_best_seller: false,
      is_bundle: form.is_bundle,
      festival: form.festival || null,
      bundle_items: [],
      tags: [],
    };
    try {
      if (editing) await api.adminUpdateProduct(editing.id, body);
      else await api.adminCreateProduct(body);
      setShowForm(false);
      load();
    } catch (e: any) { setError(e.message); }
  };

  const del = async (id: string) => {
    await api.adminDeleteProduct(id);
    load();
  };

  if (loading) return <View style={styles.center}><ActivityIndicator color={theme.color.brandPrimary} /></View>;

  return (
    <View style={{ flex: 1, backgroundColor: theme.color.surface }} testID="admin-products-screen">
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={theme.color.brandSecondary} />
        </Pressable>
        <Text style={styles.title}>Products ({products.length})</Text>
        <Pressable onPress={openCreate} testID="admin-product-add">
          <Ionicons name="add-circle" size={28} color={theme.color.brandPrimary} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        {products.map(p => (
          <View key={p.id} style={styles.card}>
            <Image source={{ uri: p.images[0] }} style={styles.img} contentFit="cover" />
            <View style={{ flex: 1 }}>
              <Text style={styles.name} numberOfLines={2}>{p.name}</Text>
              <Text style={styles.meta}>{p.category_name} · ₹{p.price} · stock {p.stock}</Text>
            </View>
            <Pressable onPress={() => openEdit(p)} style={styles.iconBtn} testID={`admin-edit-${p.id}`}>
              <Ionicons name="create" size={18} color={theme.color.brandPrimary} />
            </Pressable>
            <Pressable onPress={() => del(p.id)} style={styles.iconBtn} testID={`admin-del-${p.id}`}>
              <Ionicons name="trash" size={18} color={theme.color.error} />
            </Pressable>
          </View>
        ))}
      </ScrollView>

      <Modal visible={showForm} animationType="slide" onRequestClose={() => setShowForm(false)}>
        <KeyboardAvoidingView style={{ flex: 1, backgroundColor: theme.color.surface }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
            <Pressable onPress={() => setShowForm(false)}>
              <Ionicons name="close" size={24} color={theme.color.brandSecondary} />
            </Pressable>
            <Text style={styles.title}>{editing ? "Edit Product" : "Add Product"}</Text>
            <View style={{ width: 24 }} />
          </View>
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
            <Field label="Name" v={form.name} on={(v: string) => setForm({ ...form, name: v })} />
            <Text style={styles.lbl}>Category</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }} style={{ marginBottom: 10 }}>
              {cats.map(c => (
                <Pressable key={c.id} onPress={() => setForm({ ...form, category_id: c.id })}
                  style={[styles.chip, form.category_id === c.id && styles.chipActive]}>
                  <Text style={[styles.chipText, form.category_id === c.id && { color: "#fff" }]}>{c.icon} {c.name}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <Field label="Price (₹)" v={form.price} on={(v: string) => setForm({ ...form, price: v })} kb="numeric" />
            <Field label="MRP (₹)" v={form.mrp} on={(v: string) => setForm({ ...form, mrp: v })} kb="numeric" />
            <Field label="Stock" v={form.stock} on={(v: string) => setForm({ ...form, stock: v })} kb="numeric" />
            <Field label="Description" v={form.description} on={(v: string) => setForm({ ...form, description: v })} multiline />
            <Field label="Image URLs (comma separated)" v={form.images} on={(v: string) => setForm({ ...form, images: v })} />
            <Field label="Festival (optional: diwali/navratri/holi)" v={form.festival} on={(v: string) => setForm({ ...form, festival: v })} />
            <Pressable style={styles.toggle} onPress={() => setForm({ ...form, is_bundle: !form.is_bundle })}>
              <Ionicons name={form.is_bundle ? "checkbox" : "square-outline"} size={20} color={theme.color.brandPrimary} />
              <Text style={{ marginLeft: 8, color: theme.color.onSurface, fontWeight: "600" }}>Mark as bundle</Text>
            </Pressable>
            {error && <Text style={{ color: theme.color.error, marginTop: 8 }}>{error}</Text>}
            <Pressable style={styles.saveBtn} onPress={save} testID="admin-save-product">
              <Text style={styles.saveBtnText}>{editing ? "Update" : "Create"} Product</Text>
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

function Field({ label, v, on, kb, multiline }: any) {
  return (
    <View style={{ marginBottom: 10 }}>
      <Text style={{ fontSize: 12, color: theme.color.muted, marginBottom: 4, fontWeight: "600" }}>{label}</Text>
      <TextInput value={v} onChangeText={on} keyboardType={kb} multiline={multiline}
        style={{ borderWidth: 1, borderColor: theme.color.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, backgroundColor: theme.color.surfaceSecondary, color: theme.color.onSurface, minHeight: multiline ? 60 : undefined }} />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: theme.color.surface },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: theme.color.divider },
  title: { fontSize: 18, fontWeight: "700", color: theme.color.brandSecondary },
  card: { flexDirection: "row", gap: 12, padding: 12, backgroundColor: theme.color.surfaceSecondary, borderRadius: 12, borderWidth: 1, borderColor: theme.color.border, marginBottom: 8, alignItems: "center" },
  img: { width: 50, height: 50, borderRadius: 8, backgroundColor: theme.color.surface },
  name: { fontSize: 13, fontWeight: "600", color: theme.color.onSurface },
  meta: { fontSize: 11, color: theme.color.muted, marginTop: 2 },
  iconBtn: { padding: 8 },
  lbl: { fontSize: 12, color: theme.color.muted, marginBottom: 4, fontWeight: "600" },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, borderWidth: 1, borderColor: theme.color.border, backgroundColor: theme.color.surface, flexShrink: 0 },
  chipActive: { backgroundColor: theme.color.brandPrimary, borderColor: theme.color.brandPrimary },
  chipText: { fontSize: 12, color: theme.color.muted, fontWeight: "600" },
  toggle: { flexDirection: "row", alignItems: "center", padding: 10 },
  saveBtn: { backgroundColor: theme.color.brandPrimary, padding: 14, borderRadius: 12, alignItems: "center", marginTop: 16 },
  saveBtnText: { color: "#fff", fontWeight: "700" },
});
