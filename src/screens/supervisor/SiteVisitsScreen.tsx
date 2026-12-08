import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Play } from 'lucide-react-native';
import { apiRequest, ApiError } from '@/api/client';
import { useAuth } from '@/auth/auth-context';
import { AppButton, Card, StatusChip } from '@/components/UiPrimitives';
import { COLORS } from '@/theme/tokens';

interface AppointmentItem {
  id: string;
  appointmentNumber: string;
  status: string;
  scheduledStart: string;
  customer: { fullName: string; phoneE164: string } | null;
  site: { label: string; addressLine1: string; city: string } | null;
  inspection: { id: string; status: string } | null;
}

export function SiteVisitsScreen({
  onOpenInspection,
}: {
  onOpenInspection: (inspectionId: string) => void;
}) {
  const { activeTenant } = useAuth();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<'ALL' | 'CONFIRMED' | 'IN_PROGRESS'>('ALL');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const apptsQuery = useQuery({
    queryKey: ['mobile-site-visits', activeTenant?.id],
    queryFn: () => apiRequest<AppointmentItem[]>('/appointments?limit=50'),
  });

  const arriveMut = useMutation({
    mutationFn: (appointmentId: string) =>
      apiRequest<{ inspection: { id: string } }>(`/appointments/${appointmentId}/arrive`, {
        method: 'POST',
      }),
    onSuccess: (res) => {
      setErrorMsg(null);
      void qc.invalidateQueries({ queryKey: ['mobile-site-visits'] });
      onOpenInspection(res.inspection.id);
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Unable to start visit'),
  });

  const items = (apptsQuery.data ?? []).filter((a) => {
    if (filter === 'CONFIRMED') return a.status === 'CONFIRMED';
    if (filter === 'IN_PROGRESS') return a.inspection?.status === 'IN_PROGRESS';
    return a.status !== 'CANCELLED';
  });

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={apptsQuery.isRefetching}
          onRefresh={() => void apptsQuery.refetch()}
          tintColor={COLORS.brand}
        />
      }
    >
      <View style={styles.filterRow}>
        {(['ALL', 'CONFIRMED', 'IN_PROGRESS'] as const).map((f) => (
          <AppButton
            key={f}
            title={f === 'ALL' ? 'All Visits' : f === 'CONFIRMED' ? 'Upcoming' : 'In Capture'}
            variant={filter === f ? 'primary' : 'ghost'}
            onPress={() => setFilter(f)}
            style={styles.filterBtn}
          />
        ))}
      </View>

      {errorMsg ? (
        <Card style={styles.errorCard}>
          <Text style={styles.errorText}>{errorMsg}</Text>
        </Card>
      ) : null}

      {items.length === 0 ? (
        <Card>
          <Text style={styles.emptyText}>No site visits in this view.</Text>
        </Card>
      ) : (
        items.map((apt) => (
          <Card key={apt.id} style={styles.visitCard}>
            <View style={styles.topRow}>
              <Text style={styles.code}>{apt.appointmentNumber}</Text>
              <StatusChip
                label={apt.inspection?.status ?? apt.status}
                tone={apt.status === 'COMPLETED' ? 'green' : 'orange'}
              />
            </View>
            <Text style={styles.customer}>{apt.customer?.fullName ?? 'Customer'}</Text>
            <View style={styles.siteRow}>
              <MapPin size={14} color={COLORS.inkMuted} />
              <Text style={styles.siteText}>
                {apt.site ? `${apt.site.label} • ${apt.site.city}` : 'Site'}
              </Text>
            </View>
            <Text style={styles.timeText}>
              {new Date(apt.scheduledStart).toLocaleString()}
            </Text>
            <View style={styles.actions}>
              {apt.inspection ? (
                <AppButton
                  title="Open Inspection Capture"
                  onPress={() => onOpenInspection(apt.inspection!.id)}
                  icon={<Play size={15} color="#FFFFFF" />}
                />
              ) : apt.status === 'CONFIRMED' ? (
                <AppButton
                  title="Arrive & Start Inspection"
                  loading={arriveMut.isPending}
                  onPress={() => arriveMut.mutate(apt.id)}
                  icon={<Play size={15} color="#FFFFFF" />}
                />
              ) : null}
            </View>
          </Card>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.canvas },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  filterRow: { flexDirection: 'row', gap: 8 },
  filterBtn: { flex: 1, paddingVertical: 8, paddingHorizontal: 8 },
  errorCard: { borderColor: COLORS.redBorder, backgroundColor: COLORS.redBg },
  errorText: { color: COLORS.red, fontSize: 12, fontWeight: '600' },
  emptyText: { textAlign: 'center', color: COLORS.inkMuted, fontSize: 13 },
  visitCard: { gap: 8 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  code: { fontSize: 12, fontWeight: '700', color: COLORS.brand },
  customer: { fontSize: 16, fontWeight: '700', color: COLORS.ink },
  siteRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  siteText: { fontSize: 13, color: COLORS.inkSecondary },
  timeText: { fontSize: 12, color: COLORS.inkMuted },
  actions: { marginTop: 4 },
});
