import { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, TextInput, KeyboardAvoidingView, Platform } from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/api";
import { theme } from "@/src/theme";

export default function Addresses() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [addr, setAddr] = useState({ full_name: "", phone: "", line1: "", line2: "", city: "", state: "", pincode: "", is_default: false });
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { setList(await api.addresses()); } finally { setLoading(false); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const save = async () => {
    if (!addr.full_name || !addr.phone || !addr.line1 || !addr.city || !addr.state || !addr.pincode) {
      setErr("Please fill all fields"); return;
    }
    try {
      await api.addAddress(addr);
      setShowForm(false);
      setAddr({ full_name: "", phone: "", line1: "", line2: "", city: "", state: "", pincode: "", is_default: false });
      setErr(null);
      load();
    } catch (e: any) { setErr(e.message); }
  };

  const del = async (id: string) => {
    await api.delAddress(id); load();
  };

  if (loading) return <View style={styles.center}><ActivityIndicator color={theme.color.brandPrimary} /></View>;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: theme.color.surface }} behavior={Platform.OS === "ios" ? "padding" : undefined} testID="addresses-screen">
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={theme.color.brandSecondary} />
        </Pressable>
        <Text style={styles.title}>Addresses</Text>
        <View style={{ width: 24 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
        {list.map((a) => (
          <View key={a.id} style={styles.card} testID={`addr-row-${a.id}`}>
            <View style={{ flex: 1 }}>
              <Text style={styles.aName}>{a.full_name} · {a.phone} {a.is_default && <Text style={styles.def}>· DEFAULT</Text>}</Text>
              <Text style={styles.aLine}>{a.line1}{a.line2 ? `, ${a.line2}` : ""}</Text>
              <Text style={styles.aLine}>{a.city}, {a.state} - {a.pincode}</Text>
            </View>
            <Pressable onPress={() => del(a.id)} style={{ padding: 8 }} testID={`addr-del-${a.id}`}>
              <Ionicons name="trash" size={18} color={theme.color.error} />
            </Pressable>
          </View>
        ))}

        {!showForm && (
          <Pressable style={styles.addBtn} onPress={() => setShowForm(true)} testID="addresses-add">
            <Ionicons name="add-circle-outline" size={18} color={theme.color.brandPrimary} />
            <Text style={styles.addBtnText}>Add new address</Text>
          </Pressable>
        )}

        {showForm && (
          <View style={styles.form}>
            <Field label="Full Name" v={addr.full_name} on={(v) => setAddr({ ...addr, full_name: v })} />
            <Field label="Phone" v={addr.phone} on={(v) => setAddr({ ...addr, phone: v })} kb="phone-pad" />
            <Field label="Address Line 1" v={addr.line1} on={(v) => setAddr({ ...addr, line1: v })} />
            <Field label="Address Line 2 (optional)" v={addr.line2} on={(v) => setAddr({ ...addr, line2: v })} />
            <Field label="City" v={addr.city} on={(v) => setAddr({ ...addr, city: v })} />
            <Field label="State" v={addr.state} on={(v) => setAddr({ ...addr, state: v })} />
            <Field label="Pincode" v={addr.pincode} on={(v) => setAddr({ ...addr, pincode: v })} kb="number-pad" />
            {err && <Text style={{ color: theme.color.error, marginTop: 8 }}>{err}</Text>}
            <Pressable style={styles.saveBtn} onPress={save} testID="addresses-save">
              <Text style={styles.saveBtnText}>Save Address</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({ label, v, on, kb }: any) {
  return (
    <View style={{ marginBottom: 10 }}>
      <Text style={{ fontSize: 12, color: theme.color.muted, marginBottom: 4, fontWeight: "600" }}>{label}</Text>
      <TextInput value={v} onChangeText={on} keyboardType={kb} style={{ borderWidth: 1, borderColor: theme.color.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, backgroundColor: theme.color.surfaceSecondary, color: theme.color.onSurface }} />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: theme.color.surface },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: theme.color.divider },
  title: { fontSize: 18, fontWeight: "700", color: theme.color.brandSecondary },
  card: { flexDirection: "row", padding: 14, backgroundColor: theme.color.surfaceSecondary, borderRadius: 12, borderWidth: 1, borderColor: theme.color.border, marginBottom: 8 },
  aName: { fontSize: 14, fontWeight: "700", color: theme.color.onSurface },
  def: { color: theme.color.brandPrimary, fontSize: 11 },
  aLine: { fontSize: 12, color: theme.color.muted, marginTop: 2 },
  addBtn: { flexDirection: "row", alignItems: "center", gap: 8, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: theme.color.brandPrimary, borderStyle: "dashed", justifyContent: "center" },
  addBtnText: { color: theme.color.brandPrimary, fontWeight: "700" },
  form: { marginTop: 16, padding: 14, backgroundColor: theme.color.surfaceSecondary, borderRadius: 12, borderWidth: 1, borderColor: theme.color.border },
  saveBtn: { backgroundColor: theme.color.brandPrimary, padding: 14, borderRadius: 12, alignItems: "center", marginTop: 8 },
  saveBtnText: { color: "#fff", fontWeight: "700" },
});
