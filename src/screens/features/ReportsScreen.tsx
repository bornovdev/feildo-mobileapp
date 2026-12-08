import React, { useState } from 'react';
import { RefreshControl, Share, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react-native';
import { API_BASE_URL, apiRequestWithMeta, getAccessToken } from '@/api/client';
import { useAuth } from '@/auth/auth-context';
import {
  AppButton,
  Banner,
  Card,
  ResponsiveContainer,
} from '@/components/UiPrimitives';
import { COLORS } from '@/theme/tokens';

type ReportType = 'enquiries' | 'appointments' | 'quotations' | 'jobs' | 'finance' | 'workload';

const REPORT_TYPES: Array<{ id: ReportType; label: string }> = [
  { id: 'finance', label: 'Finance' },
  { id: 'enquiries', label: 'Enquiries' },
  { id: 'appointments', label: 'Appointments' },
  { id: 'quotations', label: 'Quotations' },
  { id: 'jobs', label: 'Jobs' },
  { id: 'workload', label: 'Workload' },
];

export function ReportsScreen() {
  const { activeTenant } = useAuth();
  const [reportType, setReportType] = useState<ReportType>('finance');
  const [exportErr, setExportErr] = useState<string | null>(null);

  const reportQuery = useQuery({
    queryKey: ['mobile-report', activeTenant?.id, reportType],
    queryFn: () =>
      apiRequestWithMeta<
        { reportType: ReportType; rows: Array<Record<string, unknown>> },
        { requestId?: string; truncated?: boolean; limit?: number; notice?: string }
      >(`/reports/${reportType}`),
  });

  const rows = reportQuery.data?.data.rows ?? [];
  const truncNotice = reportQuery.data?.meta?.truncated
    ? (reportQuery.data.meta.notice ??
      `Showing the latest ${reportQuery.data.meta.limit ?? 200} records. Export CSV for the complete report.`)
    : null;

  const handleExportCsv = async () => {
    setExportErr(null);
    try {
      const token = getAccessToken();
      const res = await fetch(`${API_BASE_URL}/reports/${reportType}?format=csv`, {
        headers: token ? { Authorization: `Bearer ${token}`, 'X-Client-Type': 'MOBILE' } : {},
      });
      if (!res.ok) {
        setExportErr(`Failed to export CSV (status ${res.status})`);
        return;
      }
      const csv = await res.text();
      await Share.share({ message: csv, title: `fieldo-${reportType}-report.csv` });
    } catch {
      setExportErr('Unable to export CSV report.');
    }
  };

  return (
    <ResponsiveContainer
      refreshControl={
        <RefreshControl
          refreshing={reportQuery.isRefetching}
          onRefresh={() => void reportQuery.refetch()}
          tintColor={COLORS.brand}
        />
      }
    >
      <View style={styles.header}>
        <View style={styles.flex}>
          <Text style={styles.title}>Operational Reports</Text>
          <Text style={styles.sub}>Live KPI tables and one-tap CSV export.</Text>
        </View>
        <AppButton
          title="CSV"
          onPress={() => void handleExportCsv()}
          icon={<Download size={14} color="#FFFFFF" />}
        />
      </View>

      <View style={styles.chipWrap}>
        {REPORT_TYPES.map((rt) => (
          <AppButton
            key={rt.id}
            title={rt.label}
            variant={reportType === rt.id ? 'primary' : 'ghost'}
            onPress={() => setReportType(rt.id)}
            style={styles.smallBtn}
          />
        ))}
      </View>

      <Banner message={truncNotice} tone="warning" />
      <Banner message={exportErr} tone="error" />

      {rows.length === 0 ? (
        <Card>
          <Text style={styles.empty}>No records available for this report yet.</Text>
        </Card>
      ) : (
        rows.map((row, idx) => (
          <Card key={idx} style={styles.card}>
            {Object.entries(row).map(([k, v]) => (
              <View key={k} style={styles.rowBetween}>
                <Text style={styles.key}>{k}</Text>
                <Text style={styles.val}>{String(v ?? '')}</Text>
              </View>
            ))}
          </Card>
        ))
      )}
    </ResponsiveContainer>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  title: { fontSize: 20, fontWeight: '800', color: COLORS.ink },
  sub: { fontSize: 12, color: COLORS.inkMuted },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  smallBtn: { paddingVertical: 7, paddingHorizontal: 10 },
  empty: { textAlign: 'center', color: COLORS.inkMuted, fontSize: 13 },
  card: { gap: 6 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  key: { fontSize: 12, fontWeight: '700', color: COLORS.inkMuted },
  val: { fontSize: 12, fontWeight: '600', color: COLORS.ink },
});
