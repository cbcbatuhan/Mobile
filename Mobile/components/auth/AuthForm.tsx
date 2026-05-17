import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { brand } from "@/constants/theme";

type AuthFormProps = {
  mode: "login" | "register";
  onSubmit: (email: string, password: string) => Promise<void>;
  footer?: React.ReactNode;
};

export function AuthForm({ mode, onSubmit, footer }: AuthFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    const trimmed = email.trim().toLowerCase();
    if (!trimmed || password.length < 6) {
      Alert.alert("Hata", "Geçerli bir e-posta ve en az 6 karakterli şifre girin.");
      return;
    }
    setLoading(true);
    try {
      await onSubmit(trimmed, password);
    } catch (e) {
      const message = e instanceof Error ? e.message : "İşlem başarısız.";
      Alert.alert("Hata", message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.form}>
      <Text style={styles.heading}>{mode === "login" ? "Giriş yap" : "Hesap oluştur"}</Text>
      <Text style={styles.lead}>
        {mode === "login"
          ? "AnimaBuddy hesabınızla devam edin."
          : "Kayıt sonrası rollerinizi seçebilirsiniz."}
      </Text>
      <TextInput
        style={styles.input}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        placeholder="E-posta"
        placeholderTextColor={brand.textMuted}
        value={email}
        onChangeText={setEmail}
      />
      <TextInput
        style={styles.input}
        secureTextEntry
        placeholder="Şifre"
        placeholderTextColor={brand.textMuted}
        value={password}
        onChangeText={setPassword}
      />
      <Pressable
        style={[styles.button, loading && styles.buttonDisabled]}
        onPress={() => void handleSubmit()}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>{mode === "login" ? "Giriş" : "Kayıt ol"}</Text>
        )}
      </Pressable>
      {footer}
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: 12,
  },
  heading: {
    fontSize: 26,
    fontWeight: "700",
    color: brand.text,
  },
  lead: {
    fontSize: 15,
    color: brand.textMuted,
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: brand.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    backgroundColor: brand.surface,
    color: brand.text,
  },
  button: {
    marginTop: 8,
    backgroundColor: brand.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
});
