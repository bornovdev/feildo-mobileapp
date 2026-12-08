import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Calendar, CheckCircle2, ClipboardCheck, PhoneCall } from 'lucide-react-native';
import { apiRequest } from '@/api/client';
import { useAuth } from '@/auth/auth-context';
import { AppButton, Card, KpiCard, StatusChip } from '@/components/UiPrimitives';
import { COLORS } from '@/theme/tokens';

interface DashboardSummary {
  kpis?: {
    todaysVisits?: number;
    inProgress?: number;
    pendingQuotations?: number;
    pendingPayments?: number;
    todaysAssignments?: number;
    completedToday?: number;
  };
  todaySchedule?: Array<{
    id: string;
    appointmentNumber: string;
    status: string;
    scheduledStart: string;
    customerName?: string;
    siteLabel?: string;
  }>;
}

export function DashboardScreen({ onNavigateTab }: { onNavigateTab?: (tabName: string) => void }) {
  const { user, activeTenant, isSupervisor } = useAuth();

  const summaryQuery = useQuery({
    queryKey: ['mobile-dashboard', activeTenant?.id, user?.id],
    queryFn: () => apiRequest<DashboardSummary>('/dashboard/summary'),
  });

  const kpis = summaryQuery.data?.kpis ?? {};
  const schedule = summaryQuery.data?.todaySchedule ?? [];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={summaryQuery.isRefetching}
          onRefresh={() => void summaryQuery.refetch()}
          tintColor={COLORS.brand}
        />
      }
    >
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Hello, {user?.fullName ?? 'Team'}</Text>
          <Text style={styles.subGreeting}>
            {activeTenant?.name ?? 'Fieldo'} • {activeTenant?.roleName ?? 'Member'}
          </Text>
        </View>
        <StatusChip label={isSupervisor ? 'FIELD' : 'ADMIN'} tone="orange" />
      </View>

      {isSupervisor ? (
        <View style={styles.kpiGrid}>
          <KpiCard
            label="Today's Assignments"
            value={kpis.todaysAssignments ?? kpis.todaysVisits ?? 0}
            accent={COLORS.brand}
          />
          <KpiCard
            label="Completed"
            value={kpis.completedToday ?? 0}
            accent={COLORS.greenText}
          />
        </View>
      ) : (
        <View style={styles.kpiGrid}>
          <KpiCard label="Today's Visits" value={kpis.todaysVisits ?? 0} accent={COLORS.brand} />
          <KpiCard label="In Progress" value={kpis.inProgress ?? 0} accent={COLORS.blue} />
          <KpiCard label="Pending Quotes" value={kpis.pendingQuotations ?? 0} accent={COLORS.purple} />
          <KpiCard label="Pending Payments" value={kpis.pendingPayments ?? 0} accent={COLORS.amber} />
        </View>
      )}

      <Card style={styles.quickCard}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.quickRow}>
          {isSupervisor ? (
            <>
              <AppButton
                title="My Sites"
                variant="secondary"
                icon={<ClipboardCheck size={16} color={COLORS.brandPressed} />}
                onPress={() => onNavigateTab?.('MySites')}
                style={styles.quickBtn}
              />
              <AppButton
                title="My Services"
                variant="secondary"
                icon={<CheckCircle2 size={16} color={COLORS.brandPressed} />}
                onPress={() => onNavigateTab?.('MyServices')}
                style={styles.quickBtn}
              />
            </>
          ) : (
            <>
              <AppButton
                title="Appointments"
                variant="secondary"
                icon={<Calendar size={16} color={COLORS.brandPressed} />}
                onPress={() => onNavigateTab?.('Appointments')}
                style={styles.quickBtn}
              />
              <AppButton
                title="Ops & Quotes"
                variant="secondary"
                icon={<ClipboardCheck size={16} color={COLORS.brandPressed} />}
                onPress={() => onNavigateTab?.('Ops')}
                style={styles.quickBtn}
              />
            </>
          )}
        </View>
      </Card>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Today&apos;s Schedule</Text>
        {schedule.length === 0 ? (
          <Card>
            <Text style={styles.emptyText}>No visits scheduled for today yet.</Text>
          </Card>
        ) : (
          schedule.map((item, index) => (
            <Card key={item.id} style={styles.scheduleCard}>
              <View style={styles.scheduleTop}>
                <Text style={styles.apptCode}>{item.appointmentNumber}</Text>
                <View style={styles.badgeRow}>
                  {index === 0 ? <StatusChip label="NEXT" tone="orange" /> : null}
                  <StatusChip
                    label={item.status}
                    tone={item.status === 'COMPLETED' ? 'green' : 'blue'}
                  />
                </View>
              </View>
              <Text style={styles.customerName}>{item.customerName ?? 'Customer Visit'}</Text>
              <Text style={styles.metaText}>
                {item.siteLabel ?? 'Site'} • {new Date(item.scheduledStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </Text>
            </Card>
          ))
        )}
      </View>

      {isSupervisor ? (
        <Card style={styles.supportCard}>
          <View style={styles.supportRow}>
            <PhoneCall size={18} color={COLORS.brandPressed} />
            <View style={styles.supportTextWrap}>
              <Text style={styles.supportTitle}>Need Support?</Text>
              <Text style={styles.supportSub}>Contact your tenant operations admin for schedule overrides.</Text>
            </View>
          </View>
        </Card>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.canvas,
  },
  content: {
    padding: 16,
    gap: 16,
    paddingBottom: 32,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  greeting: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.ink,
  },
  subGreeting: {
    marginTop: 2,
    fontSize: 13,
    color: COLORS.inkMuted,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  quickCard: {
    gap: 12,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 10,
  },
  quickBtn: {
    flex: 1,
  },
  section: {
    gap: 10,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.ink,
  },
  scheduleCard: {
    gap: 6,
  },
  scheduleTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 6,
  },
  apptCode: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.brand,
  },
  customerName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.ink,
  },
  metaText: {
    fontSize: 12,
    color: COLORS.inkMuted,
  },
  emptyText: {
    fontSize: 13,
    color: COLORS.inkMuted,
    textAlign: 'center',
  },
  supportCard: {
    backgroundColor: COLORS.warmSurface,
    borderColor: COLORS.warmBorder,
  },
  supportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  supportTextWrap: {
    flex: 1,
  },
  supportTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.brandDark,
  },
  supportSub: {
    fontSize: 12,
    color: COLORS.brandPressed,
    marginTop: 2,
  },
});
