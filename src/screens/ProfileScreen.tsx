import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { LogOut, RefreshCw, ShieldCheck } from 'lucide-react-native';
import { useAuth } from '@/auth/auth-context';
import { AppButton, Card, StatusChip } from '@/components/UiPrimitives';
import { flushOfflineSyncQueue, getPendingSyncCount } from '@/offline/sync-queue';
import { COLORS } from '@/theme/tokens';

export function ProfileScreen() {
  const { user, activeTenant, logout } = useAuth();
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const refreshPending = useCallback(() => {
    try {
      setPendingCount(getPendingSyncCount());
    } catch {
      setPendingCount(0);
    }
  }, []);

  useEffect(() => {
    refreshPending();
  }, [refreshPending]);

  const handleSyncNow = async () => {
    setSyncing(true);
    try {
      const res = await flushOfflineSyncQueue();
      refreshPending();
      setSyncNotice(`Synced ${res.synced} item(s)${res.failed > 0 ? `, ${res.failed} remaining` : ''}.`);
    } finally {
      setSyncing(false);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Card style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{user?.fullName?.slice(0, 1).toUpperCase() ?? 'F'}</Text>
        </View>
        <Text style={styles.name}>{user?.fullName ?? 'Staff Member'}</Text>
        <Text style={styles.email}>{user?.email}</Text>
        <View style={styles.badgeWrap}>
          <StatusChip label={activeTenant?.roleName ?? 'Member'} tone="orange" />
        </View>
      </Card>

      <Card style={styles.infoCard}>
        <View style={styles.row}>
          <ShieldCheck size={18} color={COLORS.brand} />
          <Text style={styles.sectionTitle}>Workspace &amp; Offline Sync</Text>
        </View>
        <Text style={styles.meta}>Tenant: {activeTenant?.name ?? 'N/A'}</Text>
        <Text style={styles.meta}>Timezone: {activeTenant?.timezone ?? 'Asia/Kolkata'}</Text>
        <Text style={styles.meta}>Pending Offline Queue: {pendingCount} item(s)</Text>
        {syncNotice ? <Text style={styles.notice}>{syncNotice}</Text> : null}
        <AppButton
          title="Sync Offline Queue Now"
          variant="secondary"
          loading={syncing}
          onPress={handleSyncNow}
          icon={<RefreshCw size={15} color={COLORS.brandPressed} />}
        />
      </Card>

      <AppButton
        title="Sign Out"
        variant="danger"
        onPress={() => void logout()}
        icon={<LogOut size={16} color="#FFFFFF" />}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.canvas },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  profileCard: { alignItems: 'center', gap: 6, paddingVertical: 24 },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.warmChip,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  avatarText: { fontSize: 24, fontWeight: '800', color: COLORS.brandPressed },
  name: { fontSize: 18, fontWeight: '800', color: COLORS.ink },
  email: { fontSize: 13, color: COLORS.inkMuted },
  badgeWrap: { marginTop: 6 },
  infoCard: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: COLORS.ink },
  meta: { fontSize: 13, color: COLORS.inkSecondary },
  notice: { fontSize: 12, fontWeight: '600', color: COLORS.brandDark },
});
