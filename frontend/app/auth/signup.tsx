import { useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { api, setAuth } from "@/src/api";
import { theme } from "@/src/theme";

export default function Signup() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    if (!name || !email || !password) {
      setError("Please fill all required fields");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }
    setLoading(true);
    try {
      const res = await api.signup({ name, email, password, phone });
      await setAuth(res.token, res.user);
      router.replace("/(tabs)");
    } catch (e: any) {
      setError(e.message || "Signup failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <LinearGradient
        colors={[theme.color.brandPrimary, theme.color.brandSecondary]}
        style={styles.hero}
      >
        <Text style={styles.om}>🪔</Text>
        <Text style={styles.brand}>Join Divine Puja</Text>
        <Text style={styles.tagline}>Begin your spiritual journey today</Text>
      </LinearGradient>
      <ScrollView
        style={styles.card}
        contentContainerStyle={{ padding: theme.spacing.xl, paddingBottom: 48 }}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>Create account</Text>

        <Text style={styles.label}>Full Name</Text>
        <TextInput
          style={styles.input}
          value={name}
          onChangeText={setName}
          placeholder="Your name"
          placeholderTextColor={theme.color.muted}
          testID="signup-name-input"
        />
        <Text style={styles.label}>Email</Text>
        <TextInput
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          placeholderTextColor={theme.color.muted}
          keyboardType="email-address"
          autoCapitalize="none"
          testID="signup-email-input"
        />
        <Text style={styles.label}>Phone (optional)</Text>
        <TextInput
          style={styles.input}
          value={phone}
          onChangeText={setPhone}
          placeholder="+91 9999999999"
          placeholderTextColor={theme.color.muted}
          keyboardType="phone-pad"
          testID="signup-phone-input"
        />
        <Text style={styles.label}>Password</Text>
        <TextInput
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          placeholder="Min 6 characters"
          placeholderTextColor={theme.color.muted}
          secureTextEntry
          testID="signup-password-input"
        />

        {error ? <Text style={styles.error} testID="signup-error">{error}</Text> : null}

        <Pressable
          style={({ pressed }) => [styles.button, pressed && { opacity: 0.85 }]}
          onPress={submit}
          disabled={loading}
          testID="signup-submit-button"
        >
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Create Account</Text>}
        </Pressable>

        <Pressable onPress={() => router.back()} testID="signup-go-login">
          <Text style={styles.linkText}>
            Already a devotee? <Text style={styles.linkBold}>Sign in</Text>
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  hero: { paddingTop: 64, paddingBottom: 36, alignItems: "center" },
  om: { fontSize: 56 },
  brand: { color: "#fff", fontSize: 26, fontWeight: "700", marginTop: 8 },
  tagline: { color: "rgba(255,255,255,0.85)", fontSize: 14, marginTop: 4 },
  card: { flex: 1, backgroundColor: theme.color.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, marginTop: -20 },
  title: { fontSize: 26, fontWeight: "700", color: theme.color.brandSecondary, marginTop: 8, marginBottom: 12 },
  label: { fontSize: 13, color: theme.color.onSurfaceSecondary, fontWeight: "600", marginTop: 12, marginBottom: 6 },
  input: { borderWidth: 1, borderColor: theme.color.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 14, fontSize: 15, color: theme.color.onSurface, backgroundColor: theme.color.surfaceSecondary },
  button: { backgroundColor: theme.color.brandPrimary, paddingVertical: 16, borderRadius: 14, alignItems: "center", marginTop: 24 },
  buttonText: { color: "#fff", fontWeight: "700", fontSize: 16, letterSpacing: 0.5 },
  linkText: { color: theme.color.muted, textAlign: "center", marginTop: 18, fontSize: 14 },
  linkBold: { color: theme.color.brandSecondary, fontWeight: "700" },
  error: { color: theme.color.error, marginTop: 12, fontSize: 13 },
});
