import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  BarChart3,
  Briefcase,
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  FileText,
  Layers,
  MessageSquare,
  Receipt,
  Settings,
  UserCheck,
  Users,
} from 'lucide-react-native';
import { useAuth } from '@/auth/auth-context';
import { Card, ResponsiveContainer } from '@/components/UiPrimitives';
import { COLORS } from '@/theme/tokens';

interface HubItem {
  route: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  permission?: string;
}

function HubList({
  title,
  subtitle,
  items,
  onNavigate,
}: {
  title: string;
  subtitle: string;
  items: HubItem[];
  onNavigate: (route: string) => void;
}) {
  const { hasPermission } = useAuth();
  const visible = items.filter((i) => !i.permission || hasPermission(i.permission));

  return (
    <ResponsiveContainer>
      <View style={styles.header}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.sub}>{subtitle}</Text>
      </View>

      {visible.map((item) => (
        <Pressable key={item.route} onPress={() => onNavigate(item.route)}>
          <Card style={styles.rowCard}>
            <View style={styles.iconBox}>{item.icon}</View>
            <View style={styles.flex}>
              <Text style={styles.rowTitle}>{item.title}</Text>
              <Text style={styles.rowSub}>{item.subtitle}</Text>
            </View>
            <ChevronRight size={18} color={COLORS.inkSubtle} />
          </Card>
        </Pressable>
      ))}
    </ResponsiveContainer>
  );
}

export function AdminOpsHubScreen({ onNavigate }: { onNavigate: (route: string) => void }) {
  return (
    <HubList
      title="Operations"
      subtitle="Enquiries, scheduling, inspections, quotations, and jobs."
      onNavigate={onNavigate}
      items={[
        {
          route: 'Enquiries',
          title: 'Enquiries & WhatsApp',
          subtitle: 'Customer intake, chat threads, and inspection requests',
          icon: <MessageSquare size={20} color={COLORS.brand} />,
          permission: 'enquiries.read_all',
        },
        {
          route: 'Appointments',
          title: 'Appointments',
          subtitle: 'Slot availability, supervisor lanes, and rescheduling',
          icon: <CalendarDays size={20} color={COLORS.brand} />,
          permission: 'appointments.read_all',
        },
        {
          route: 'Inspections',
          title: 'Inspections',
          subtitle: 'Site rooms, measurements, photos, and approvals',
          icon: <ClipboardCheck size={20} color={COLORS.brand} />,
          permission: 'inspections.read_all',
        },
        {
          route: 'Quotations',
          title: 'Quotations',
          subtitle: 'Draft pricing, exception approvals, and customer links',
          icon: <FileText size={20} color={COLORS.brand} />,
          permission: 'quotations.read_all',
        },
        {
          route: 'Jobs',
          title: 'Bookings & Jobs',
          subtitle: 'Date queue, checklists, add-ons, and job completion',
          icon: <Briefcase size={20} color={COLORS.brand} />,
          permission: 'jobs.read_all',
        },
      ]}
    />
  );
}

export function AdminFinanceHubScreen({ onNavigate }: { onNavigate: (route: string) => void }) {
  return (
    <HubList
      title="Finance & Reports"
      subtitle="Customer invoicing, payments, receipts, and KPI reports."
      onNavigate={onNavigate}
      items={[
        {
          route: 'Finance',
          title: 'Invoices & Payments',
          subtitle: 'Issue invoices, record payments, and view receipts',
          icon: <Receipt size={20} color={COLORS.brand} />,
          permission: 'invoices.read_all',
        },
        {
          route: 'Reports',
          title: 'Operational Reports',
          subtitle: 'Enquiries, appointments, finance, workload, and CSV export',
          icon: <BarChart3 size={20} color={COLORS.brand} />,
          permission: 'reports.read',
        },
      ]}
    />
  );
}

export function AdminMoreHubScreen({ onNavigate }: { onNavigate: (route: string) => void }) {
  return (
    <HubList
      title="Workspace & More"
      subtitle="Customers, service catalogue, staff, settings, and profile."
      onNavigate={onNavigate}
      items={[
        {
          route: 'Customers',
          title: 'Customers & Sites',
          subtitle: 'Customer records and multi-site addresses',
          icon: <Users size={20} color={COLORS.brand} />,
          permission: 'customers.read_all',
        },
        {
          route: 'Catalogue',
          title: 'Service Catalogue',
          subtitle: 'Categories, unit rates, price versions, and materials',
          icon: <Layers size={20} color={COLORS.brand} />,
          permission: 'catalogue.read',
        },
        {
          route: 'Staff',
          title: 'Staff & Roles',
          subtitle: 'Manage supervisors, ops admins, and active status',
          icon: <UserCheck size={20} color={COLORS.brand} />,
          permission: 'staff.read',
        },
        {
          route: 'Settings',
          title: 'Business Settings',
          subtitle: 'Profile, tax rates, slot buffers, and guardrails',
          icon: <Settings size={20} color={COLORS.brand} />,
          permission: 'tenant.settings.read',
        },
        {
          route: 'Profile',
          title: 'My Profile & Sync',
          subtitle: 'Account info, offline sync queue, and sign out',
          icon: <UserCheck size={20} color={COLORS.brand} />,
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  header: { gap: 2 },
  title: { fontSize: 20, fontWeight: '800', color: COLORS.ink },
  sub: { fontSize: 12, color: COLORS.inkMuted },
  rowCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.warmSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  rowTitle: { fontSize: 15, fontWeight: '700', color: COLORS.ink },
  rowSub: { fontSize: 12, color: COLORS.inkMuted, marginTop: 2 },
});
