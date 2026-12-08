import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { X } from 'lucide-react-native';
import { useResponsive } from '@/theme/responsive';
import { COLORS, RADII } from '@/theme/tokens';

export type ChipTone = 'orange' | 'green' | 'blue' | 'purple' | 'slate' | 'red';

const CHIP_STYLES: Record<ChipTone, { bg: string; fg: string }> = {
  orange: { bg: COLORS.warmChip, fg: COLORS.brandPressed },
  green: { bg: COLORS.greenBg, fg: COLORS.greenText },
  blue: { bg: COLORS.blueBg, fg: COLORS.blue },
  purple: { bg: COLORS.purpleBg, fg: COLORS.purple },
  slate: { bg: '#F1F5F9', fg: '#475569' },
  red: { bg: COLORS.redBg, fg: COLORS.red },
};

export function StatusChip({ label, tone = 'slate' }: { label: string; tone?: ChipTone }) {
  const s = CHIP_STYLES[tone];
  return (
    <View style={[styles.chip, { backgroundColor: s.bg }]}>
      <Text style={[styles.chipText, { color: s.fg }]}>{label.replace(/_/g, ' ')}</Text>
    </View>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function KpiCard({
  label,
  value,
  hint,
  accent,
}: {
  label: string;
  value: string | number;
  hint?: string;
  accent?: string;
}) {
  const { kpiColumns } = useResponsive();
  return (
    <Card style={[styles.kpiCard, { flexBasis: kpiColumns === 4 ? '23%' : '47%' }]}>
      <Text style={styles.kpiLabel}>{label}</Text>
      <Text style={[styles.kpiValue, accent ? { color: accent } : null]}>{value}</Text>
      {hint ? <Text style={styles.kpiHint}>{hint}</Text> : null}
    </Card>
  );
}

export function ResponsiveContainer({
  children,
  refreshControl,
}: {
  children: React.ReactNode;
  refreshControl?: React.ReactElement;
}) {
  const { horizontalPadding, maxContentWidth } = useResponsive();
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.scrollContent,
        { paddingHorizontal: horizontalPadding },
      ]}
      refreshControl={refreshControl}
      keyboardShouldPersistTaps="handled"
    >
      <View style={[styles.innerContainer, { maxWidth: maxContentWidth }]}>
        {children}
      </View>
    </ScrollView>
  );
}

export function Banner({
  message,
  tone,
}: {
  message: string | null | undefined;
  tone: 'error' | 'notice' | 'warning';
}) {
  if (!message) return null;
  return (
    <Card
      style={
        tone === 'error'
          ? styles.errorBanner
          : tone === 'warning'
            ? styles.warningBanner
            : styles.noticeBanner
      }
    >
      <Text
        style={
          tone === 'error'
            ? styles.errorBannerText
            : tone === 'warning'
              ? styles.warningBannerText
              : styles.noticeBannerText
        }
      >
        {message}
      </Text>
    </Card>
  );
}

export function FormModal({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.modalWrap}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>{title}</Text>
          <Pressable onPress={onClose} hitSlop={10} style={styles.modalClose}>
            <X size={20} color={COLORS.inkSecondary} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      </View>
    </Modal>
  );
}

export function AppButton({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  icon,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const isDisabled = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.button,
        variant === 'primary' && styles.btnPrimary,
        variant === 'secondary' && styles.btnSecondary,
        variant === 'ghost' && styles.btnGhost,
        variant === 'danger' && styles.btnDanger,
        pressed && !isDisabled && styles.btnPressed,
        isDisabled && styles.btnDisabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={variant === 'primary' || variant === 'danger' ? '#FFFFFF' : COLORS.brand}
        />
      ) : (
        <View style={styles.btnInner}>
          {icon}
          <Text
            style={[
              styles.btnText,
              variant === 'primary' && styles.btnTextPrimary,
              variant === 'secondary' && styles.btnTextSecondary,
              variant === 'ghost' && styles.btnTextGhost,
              variant === 'danger' && styles.btnTextPrimary,
            ]}
          >
            {title}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.canvas,
  },
  scrollContent: {
    paddingTop: 16,
    paddingBottom: 36,
    alignItems: 'center',
  },
  innerContainer: {
    width: '100%',
    gap: 14,
  },
  chip: {
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  chipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
  },
  kpiCard: {
    flexGrow: 1,
  },
  kpiLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.inkMuted,
  },
  kpiValue: {
    marginTop: 6,
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.ink,
  },
  kpiHint: {
    marginTop: 4,
    fontSize: 11,
    color: COLORS.inkSubtle,
  },
  errorBanner: {
    backgroundColor: COLORS.redBg,
    borderColor: COLORS.redBorder,
  },
  errorBannerText: {
    color: COLORS.red,
    fontSize: 12,
    fontWeight: '600',
  },
  noticeBanner: {
    backgroundColor: COLORS.warmSurface,
    borderColor: COLORS.warmBorder,
  },
  noticeBannerText: {
    color: COLORS.brandDark,
    fontSize: 12,
    fontWeight: '600',
  },
  warningBanner: {
    backgroundColor: COLORS.amberBg,
    borderColor: COLORS.amberBorder,
  },
  warningBannerText: {
    color: COLORS.amber,
    fontSize: 12,
    fontWeight: '600',
  },
  modalWrap: {
    flex: 1,
    backgroundColor: COLORS.canvas,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: COLORS.card,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.ink,
  },
  modalClose: {
    padding: 4,
  },
  modalBody: {
    padding: 16,
    gap: 12,
    paddingBottom: 40,
  },
  button: {
    borderRadius: RADII.button,
    paddingHorizontal: 14,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  btnPrimary: {
    backgroundColor: COLORS.brand,
  },
  btnSecondary: {
    backgroundColor: COLORS.warmSurface,
    borderWidth: 1,
    borderColor: COLORS.warmBorderStrong,
  },
  btnGhost: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.inputBorder,
  },
  btnDanger: {
    backgroundColor: COLORS.red,
  },
  btnPressed: {
    opacity: 0.85,
  },
  btnDisabled: {
    opacity: 0.5,
  },
  btnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  btnTextPrimary: {
    color: '#FFFFFF',
  },
  btnTextSecondary: {
    color: COLORS.brandPressed,
  },
  btnTextGhost: {
    color: COLORS.inkSecondary,
  },
});
