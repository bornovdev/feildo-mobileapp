import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ChevronDown, ChevronUp, Eye, EyeOff, Lock, Mail } from 'lucide-react-native';
import { ApiError } from '@/api/client';
import { useAuth } from '@/auth/auth-context';
import { FieldoLogo } from '@/components/FieldoLogo';
import { AppButton, Card } from '@/components/UiPrimitives';
import { COLORS, RADII } from '@/theme/tokens';

export function LoginScreen() {
  const { login, sessionError } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showWorkspace, setShowWorkspace] = useState(false);
  const [tenantSlug, setTenantSlug] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!email.trim() || !password) {
      setErrorMsg('Enter your email address and password.');
      return;
    }
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await login(email, password, tenantSlug);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : 'Unable to sign in. Check your network and credentials.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const displayError = errorMsg ?? sessionError;

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.brandHeader}>
          <FieldoLogo size={44} wordmarkSize={28} />
          <Text style={styles.subtitle}>
            Sign in once to access your Admin or Field Supervisor workspace.
          </Text>
        </View>

        <Card style={styles.formCard}>
          {displayError ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{displayError}</Text>
            </View>
          ) : null}

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Work Email</Text>
            <View style={styles.inputRow}>
              <Mail size={18} color={COLORS.inkMuted} />
              <TextInput
                style={styles.input}
                placeholder="name@company.com"
                placeholderTextColor={COLORS.inkSubtle}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
              />
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Password</Text>
            <View style={styles.inputRow}>
              <Lock size={18} color={COLORS.inkMuted} />
              <TextInput
                style={styles.input}
                placeholder="Enter password"
                placeholderTextColor={COLORS.inkSubtle}
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
              />
              <Pressable onPress={() => setShowPassword((v) => !v)} hitSlop={8}>
                {showPassword ? (
                  <EyeOff size={18} color={COLORS.inkMuted} />
                ) : (
                  <Eye size={18} color={COLORS.inkMuted} />
                )}
              </Pressable>
            </View>
          </View>

          <Pressable
            onPress={() => setShowWorkspace((v) => !v)}
            style={styles.workspaceToggle}
          >
            <Text style={styles.workspaceToggleText}>Advanced / Multi-workspace slug</Text>
            {showWorkspace ? (
              <ChevronUp size={16} color={COLORS.brandPressed} />
            ) : (
              <ChevronDown size={16} color={COLORS.brandPressed} />
            )}
          </Pressable>

          {showWorkspace ? (
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Workspace Slug (Optional)</Text>
              <TextInput
                style={styles.plainInput}
                placeholder="e.g. sparkle-care-kochi"
                placeholderTextColor={COLORS.inkSubtle}
                autoCapitalize="none"
                autoCorrect={false}
                value={tenantSlug}
                onChangeText={setTenantSlug}
              />
            </View>
          ) : null}

          <AppButton
            title="Sign In"
            onPress={handleSubmit}
            loading={submitting}
            style={styles.submitBtn}
          />
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: COLORS.canvas,
  },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  brandHeader: {
    alignItems: 'center',
    marginBottom: 24,
  },
  subtitle: {
    marginTop: 10,
    fontSize: 13,
    color: COLORS.inkMuted,
    textAlign: 'center',
    maxWidth: 300,
    lineHeight: 19,
  },
  formCard: {
    padding: 20,
    gap: 14,
  },
  errorBox: {
    borderRadius: RADII.button,
    borderWidth: 1,
    borderColor: COLORS.redBorder,
    backgroundColor: COLORS.redBg,
    padding: 12,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.red,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.inkSecondary,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: RADII.input,
    borderWidth: 1,
    borderColor: COLORS.inputBorder,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    height: 46,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: COLORS.ink,
  },
  plainInput: {
    borderRadius: RADII.input,
    borderWidth: 1,
    borderColor: COLORS.inputBorder,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    height: 46,
    fontSize: 14,
    color: COLORS.ink,
  },
  workspaceToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  workspaceToggleText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.brandPressed,
  },
  submitBtn: {
    marginTop: 6,
  },
});
