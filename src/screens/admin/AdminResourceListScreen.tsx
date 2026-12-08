import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/api/client';
import { useAuth } from '@/auth/auth-context';
import { Card, StatusChip } from '@/components/UiPrimitives';
import { COLORS } from '@/theme/tokens';

interface SimpleRow {
  id: string;
  status?: string;
  enquiryNumber?: string;
  quotationNumber?: string;
  invoiceNumber?: string;
  requestedServiceSummary?: string;
  totalAmount?: string;
  currency?: string;
  customer?: { fullName?: string } | null;
}

export function AdminResourceListScreen({
  endpoint,
  title,
  emptyLabel,
}: {
  endpoint: string;
  title: string;
  emptyLabel: string;
}) {
  const { activeTenant } = useAuth();
  const query = useQuery({
    queryKey: ['mobile-admin', activeTenant?.id, endpoint],
    queryFn: () => apiRequest<SimpleRow[]>(endpoint),
  });

  const rows = query.data ?? [];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={query.isRefetching}
          onRefresh={() => void query.refetch()}
          tintColor={COLORS.brand}
        />
      }
    >
      <Text style={styles.heading}>{title}</Text>
      {rows.length === 0 ? (
        <Card>
          <Text style={styles.empty}>{emptyLabel}</Text>
        </Card>
      ) : (
        rows.map((r) => (
          <Card key={r.id} style={styles.card}>
            <View style={styles.top}>
              <Text style={styles.code}>
                {r.enquiryNumber ?? r.quotationNumber ?? r.invoiceNumber ?? r.id.slice(0, 8)}
              </Text>
              {r.status ? (
                <StatusChip
                  label={r.status}
                  tone={r.status === 'PAID' || r.status === 'CUSTOMER_APPROVED' ? 'green' : 'orange'}
                />
              ) : null}
            </View>
            <Text style={styles.title}>{r.customer?.fullName ?? 'Customer'}</Text>
            {r.requestedServiceSummary ? (
              <Text style={styles.sub}>{r.requestedServiceSummary}</Text>
            ) : null}
            {r.totalAmount ? (
              <Text style={styles.amount}>
                {r.currency ?? activeTenant?.currency ?? 'INR'} {r.totalAmount}
              </Text>
            ) : null}
          </Card>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.canvas },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  heading: { fontSize: 18, fontWeight: '800', color: COLORS.ink },
  empty: { textAlign: 'center', color: COLORS.inkMuted, fontSize: 13 },
  card: { gap: 6 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  code: { fontSize: 12, fontWeight: '700', color: COLORS.brand },
  title: { fontSize: 15, fontWeight: '700', color: COLORS.ink },
  sub: { fontSize: 13, color: COLORS.inkSecondary },
  amount: { fontSize: 14, fontWeight: '800', color: COLORS.ink },
});
