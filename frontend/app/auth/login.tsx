import { useState, useEffect } from "react";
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
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { Ionicons } from "@expo/vector-icons";
import { api, setAuth } from "@/src/api";
import { theme } from "@/src/theme";

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Handle web cold-start with session_id in URL hash
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const hash = typeof window !== "undefined" ? window.location.hash : "";
    const m = hash.match(/session_id=([^&]+)/);
    if (m) {
      processSessionId(m[1]);
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  const processSessionId = async (sessionId: string) => {
    setGoogleLoading(true);
    setError(null);
    try {
      // exchange session_id with Emergent for session_token
      const r = await fetch(
        "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
        { headers: { "X-Session-ID": sessionId } }
      );
      if (!r.ok) throw new Error("Google auth failed");
      const data = await r.json();
      const res = await api.googleAuth(data.session_token);
      await setAuth(res.token, res.user);
      router.replace(res.user.is_admin ? "/admin" : "/(tabs)");
    } catch (e: any) {
      setError(e.message || "Google login failed");
    } finally {
      setGoogleLoading(false);
    }
  };

  const googleSignIn = async () => {
    setError(null);
    const redirectUrl =
      Platform.OS === "web"
        ? window.location.origin + "/auth/login"
        : Linking.createURL("auth/login");
    const authUrl = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
    if (Platform.OS === "web") {
      window.location.href = authUrl;
      return;
    }
    try {
      setGoogleLoading(true);
      const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUrl);
      if (result.type === "success" && result.url) {
        const url = result.url;
        const m = url.match(/session_id=([^&]+)/);
        if (m) await processSessionId(m[1]);
      }
    } catch (e: any) {
      setError(e.message || "Google sign-in failed");
    } finally {
      setGoogleLoading(false);
    }
  };

  const submit = async () => {
    setError(null);
    if (!email || !password) {
      setError("Enter email and password");
      return;
    }
    setLoading(true);
    try {
      const res = await api.login({ email, password });
      await setAuth(res.token, res.user);
      router.replace(res.user.is_admin ? "/admin" : "/(tabs)");
    } catch (e: any) {
      setError(e.message || "Login failed");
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
        <Text style={styles.om}>🕉️</Text>
        <Text style={styles.brand}>Divine Puja Store</Text>
        <Text style={styles.tagline}>Where devotion meets convenience</Text>
      </LinearGradient>
      <ScrollView
        style={styles.card}
        contentContainerStyle={{ padding: theme.spacing.xl, paddingBottom: 48 }}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>Welcome back</Text>
        <Text style={styles.subtitle}>Sign in to continue your sacred journey</Text>

        <Text style={styles.label}>Email</Text>
        <TextInput
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          placeholderTextColor={theme.color.muted}
          keyboardType="email-address"
          autoCapitalize="none"
          testID="login-email-input"
        />
        <Text style={styles.label}>Password</Text>
        <TextInput
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          placeholder="••••••••"
          placeholderTextColor={theme.color.muted}
          secureTextEntry
          testID="login-password-input"
        />

        {error ? (
          <Text style={styles.error} testID="login-error">
            {error}
          </Text>
        ) : null}

        <Pressable
          style={({ pressed }) => [styles.button, pressed && { opacity: 0.85 }]}
          onPress={submit}
          disabled={loading}
          testID="login-submit-button"
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Sign In</Text>
          )}
        </Pressable>

        <View style={styles.divRow}>
          <View style={styles.divLine} />
          <Text style={styles.divText}>or</Text>
          <View style={styles.divLine} />
        </View>

        <Pressable
          style={({ pressed }) => [styles.gButton, pressed && { opacity: 0.85 }]}
          onPress={googleSignIn}
          disabled={googleLoading}
          testID="login-google-button"
        >
          {googleLoading ? (
            <ActivityIndicator color={theme.color.brandSecondary} />
          ) : (
            <>
              <Ionicons name="logo-google" size={18} color="#DB4437" />
              <Text style={styles.gButtonText}>Continue with Google</Text>
            </>
          )}
        </Pressable>

        <Pressable
          onPress={() => router.push("/auth/signup")}
          testID="login-go-signup"
        >
          <Text style={styles.linkText}>
            New devotee? <Text style={styles.linkBold}>Create account</Text>
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  hero: {
    paddingTop: 64,
    paddingBottom: 36,
    alignItems: "center",
  },
  om: { fontSize: 56 },
  brand: {
    color: "#fff",
    fontSize: 26,
    fontWeight: "700",
    marginTop: 8,
    letterSpacing: 0.5,
  },
  tagline: { color: "rgba(255,255,255,0.85)", fontSize: 14, marginTop: 4 },
  card: {
    flex: 1,
    backgroundColor: theme.color.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    marginTop: -20,
  },
  title: {
    fontSize: 26,
    fontWeight: "700",
    color: theme.color.brandSecondary,
    marginTop: 8,
  },
  subtitle: { color: theme.color.muted, marginTop: 4, marginBottom: 24 },
  label: {
    fontSize: 13,
    color: theme.color.onSurfaceSecondary,
    fontWeight: "600",
    marginTop: 12,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 15,
    color: theme.color.onSurface,
    backgroundColor: theme.color.surfaceSecondary,
  },
  button: {
    backgroundColor: theme.color.brandPrimary,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: "center",
    marginTop: 24,
  },
  buttonText: { color: "#fff", fontWeight: "700", fontSize: 16, letterSpacing: 0.5 },
  linkText: {
    color: theme.color.muted,
    textAlign: "center",
    marginTop: 18,
    fontSize: 14,
  },
  linkBold: { color: theme.color.brandSecondary, fontWeight: "700" },
  error: {
    color: theme.color.error,
    marginTop: 12,
    fontSize: 13,
  },
  divRow: { flexDirection: "row", alignItems: "center", gap: 12, marginVertical: 16 },
  divLine: { flex: 1, height: 1, backgroundColor: theme.color.border },
  divText: { color: theme.color.muted, fontSize: 12 },
  gButton: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingVertical: 14, borderRadius: 14, borderWidth: 1, borderColor: theme.color.border, backgroundColor: theme.color.surface },
  gButtonText: { color: theme.color.onSurface, fontWeight: "600", fontSize: 15 },
});
