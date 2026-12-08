import React from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useInfiniteQuery } from '@tanstack/react-query';
import { ClipboardCheck, Play } from 'lucide-react-native';
import { apiRequestWithMeta } from '@/api/client';
import { useAuth } from '@/auth/auth-context';
import {
  AppButton,
  Banner,
  Card,
  ResponsiveContainer,
  StatusChip,
} from '@/components/UiPrimitives';
import { COLORS } from '@/theme/tokens';

interface InspectionSummary {
  id: string;
  status: string;
  appointment: { appointmentNumber: string; scheduledStart: string };
  customer: { fullName: string } | null;
  site: { label: string; city: string } | null;
  _count: { rooms: number; measurements: number };
}

export function InspectionsListScreen({
  onOpenInspection,
}: {
  onOpenInspection: (inspectionId: string) => void;
}) {
  const { activeTenant } = useAuth();
  const listQuery = useInfiniteQuery({
    queryKey: ['inspections', activeTenant?.id],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      apiRequestWithMeta<InspectionSummary[]>(
        pageParam ? `/inspections?limit=50&cursor=${encodeURIComponent(pageParam)}` : '/inspections?limit=50',
      ),
    getNextPageParam: (last) => (last.meta?.hasMore ? last.meta.nextCursor ?? undefined : undefined),
  });

  const rows = (listQuery.data?.pages ?? []).flatMap((p) => p.data);

  return (
    <ResponsiveContainer
      refreshControl={
        <RefreshControl
          refreshing={listQuery.isRefetching}
          onRefresh={() => void listQuery.refetch()}
          tintColor={COLORS.brand}
        />
      }
    >
      <View style={styles.header}>
        <Text style={styles.title}>Site Inspections</Text>
        <Text style={styles.sub}>Rooms, measurements, photos, and approval sign-off.</Text>
      </View>

      {listQuery.isError ? (
        <Banner message="Failed to load inspections." tone="error" />
      ) : null}

      {rows.length === 0 ? (
        <Card>
          <View style={styles.emptyWrap}>
            <ClipboardCheck size={24} color={COLORS.inkSubtle} />
            <Text style={styles.meta}>No inspections started yet.</Text>
          </View>
        </Card>
      ) : (
        rows.map((item) => (
          <Pressable key={item.id} onPress={() => onOpenInspection(item.id)}>
            <Card style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.code}>{item.appointment.appointmentNumber}</Text>
                <StatusChip
                  label={item.status}
                  tone={item.status === 'APPROVED' ? 'green' : item.status === 'SUBMITTED' ? 'blue' : 'orange'}
                />
              </View>
              <Text style={styles.customer}>{item.customer?.fullName ?? 'Customer'}</Text>
              <Text style={styles.meta}>
                {item.site?.label ?? 'Site'} • {item._count.rooms} rooms • {item._count.measurements} measurements
              </Text>
              <AppButton
                title={item.status === 'APPROVED' ? 'View Inspection' : 'Open Capture'}
                variant="secondary"
                onPress={() => onOpenInspection(item.id)}
                icon={<Play size={14} color={COLORS.brandPressed} />}
              />
            </Card>
          </Pressable>
        ))
      )}

      {listQuery.hasNextPage ? (
        <AppButton
          title={listQuery.isFetchingNextPage ? 'Loading...' : 'Load More Inspections'}
          variant="secondary"
          loading={listQuery.isFetchingNextPage}
          onPress={() => void listQuery.fetchNextPage()}
        />
      ) : null}
    </ResponsiveContainer>
  );
}

const styles = StyleSheet.create({
  header: { gap: 2 },
  title: { fontSize: 20, fontWeight: '800', color: COLORS.ink },
  sub: { fontSize: 12, color: COLORS.inkMuted },
  emptyWrap: { alignItems: 'center', gap: 8, paddingVertical: 16 },
  card: { gap: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  code: { fontSize: 12, fontWeight: '700', color: COLORS.brand },
  customer: { fontSize: 15, fontWeight: '700', color: COLORS.ink },
  meta: { fontSize: 12, color: COLORS.inkMuted },
});
