import React, { useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import {
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  Grid2x2,
  Home,
  Layers,
  Receipt,
  ShieldCheck,
  User,
} from 'lucide-react-native';
import { useAuth } from '@/auth/auth-context';
import { DashboardScreen } from '@/screens/DashboardScreen';
import { LoginScreen } from '@/screens/LoginScreen';
import { ProfileScreen } from '@/screens/ProfileScreen';
import { InteractiveSplashScreen } from '@/screens/SplashScreen';
import { AdminFinanceHubScreen, AdminMoreHubScreen, AdminOpsHubScreen } from '@/screens/admin/AdminHubs';
import { AppointmentsScreen } from '@/screens/features/AppointmentsScreen';
import { CatalogueScreen } from '@/screens/features/CatalogueScreen';
import { CustomersScreen } from '@/screens/features/CustomersScreen';
import { EnquiriesScreen } from '@/screens/features/EnquiriesScreen';
import { FinanceScreen } from '@/screens/features/FinanceScreen';
import { InspectionsListScreen } from '@/screens/features/InspectionsListScreen';
import { JobsBookingScreen } from '@/screens/features/JobsBookingScreen';
import { PlatformAdminScreen } from '@/screens/features/PlatformAdminScreen';
import { QuotationsScreen } from '@/screens/features/QuotationsScreen';
import { ReportsScreen } from '@/screens/features/ReportsScreen';
import { SettingsScreen } from '@/screens/features/SettingsScreen';
import { StaffScreen } from '@/screens/features/StaffScreen';
import { InspectionCaptureScreen } from '@/screens/supervisor/InspectionCaptureScreen';
import { JobsScreen } from '@/screens/supervisor/JobsScreen';
import { SiteVisitsScreen } from '@/screens/supervisor/SiteVisitsScreen';
import { COLORS } from '@/theme/tokens';

const Tab = createBottomTabNavigator();

type AppStackParamList = {
  TabsRoot: undefined;
  InspectionCapture: { inspectionId: string };
  Enquiries: undefined;
  Appointments: undefined;
  Inspections: undefined;
  Quotations: undefined;
  Jobs: undefined;
  Finance: undefined;
  Reports: undefined;
  Customers: undefined;
  Catalogue: undefined;
  Staff: undefined;
  Settings: undefined;
  Profile: undefined;
};

const Stack = createNativeStackNavigator<AppStackParamList>();

function SupervisorTabs({
  navigation,
}: {
  navigation: { navigate: <K extends keyof AppStackParamList>(name: K, params?: AppStackParamList[K]) => void };
}) {
  return (
    <Tab.Navigator
      screenOptions={{
        tabBarActiveTintColor: COLORS.brand,
        tabBarInactiveTintColor: COLORS.inkMuted,
        headerStyle: { backgroundColor: '#FFFFFF' },
        headerTitleStyle: { fontWeight: '800', color: COLORS.ink },
      }}
    >
      <Tab.Screen
        name="Home"
        options={{
          title: 'My Dashboard',
          tabBarIcon: ({ color, size }) => <Home size={size} color={color} />,
        }}
      >
        {(props) => <DashboardScreen onNavigateTab={(tab) => props.navigation.navigate(tab)} />}
      </Tab.Screen>
      <Tab.Screen
        name="MySites"
        options={{
          title: 'My Sites',
          tabBarIcon: ({ color, size }) => <ClipboardCheck size={size} color={color} />,
        }}
      >
        {() => (
          <SiteVisitsScreen
            onOpenInspection={(inspectionId) => navigation.navigate('InspectionCapture', { inspectionId })}
          />
        )}
      </Tab.Screen>
      <Tab.Screen
        name="MyServices"
        options={{
          title: 'My Services',
          tabBarIcon: ({ color, size }) => <Briefcase size={size} color={color} />,
        }}
      >
        {() => <JobsScreen mode="active" />}
      </Tab.Screen>
      <Tab.Screen
        name="Completed"
        options={{
          title: 'Completed',
          tabBarIcon: ({ color, size }) => <CheckCircle2 size={size} color={color} />,
        }}
      >
        {() => <JobsScreen mode="completed" />}
      </Tab.Screen>
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, size }) => <User size={size} color={color} />,
        }}
      />
    </Tab.Navigator>
  );
}

function AdminTabs({
  navigation,
}: {
  navigation: { navigate: <K extends keyof AppStackParamList>(name: K, params?: AppStackParamList[K]) => void };
}) {
  return (
    <Tab.Navigator
      screenOptions={{
        tabBarActiveTintColor: COLORS.brand,
        tabBarInactiveTintColor: COLORS.inkMuted,
        headerStyle: { backgroundColor: '#FFFFFF' },
        headerTitleStyle: { fontWeight: '800', color: COLORS.ink },
      }}
    >
      <Tab.Screen
        name="Home"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, size }) => <Home size={size} color={color} />,
        }}
      >
        {(props) => (
          <DashboardScreen
            onNavigateTab={(tab) =>
              tab === 'Appointments'
                ? navigation.navigate('Appointments')
                : tab === 'Ops'
                  ? props.navigation.navigate('Ops')
                  : props.navigation.navigate(tab)
            }
          />
        )}
      </Tab.Screen>
      <Tab.Screen
        name="Ops"
        options={{
          title: 'Operations',
          tabBarIcon: ({ color, size }) => <Layers size={size} color={color} />,
        }}
      >
        {() => <AdminOpsHubScreen onNavigate={(r) => navigation.navigate(r as keyof AppStackParamList)} />}
      </Tab.Screen>
      <Tab.Screen
        name="FinanceTab"
        options={{
          title: 'Finance',
          tabBarIcon: ({ color, size }) => <Receipt size={size} color={color} />,
        }}
      >
        {() => <AdminFinanceHubScreen onNavigate={(r) => navigation.navigate(r as keyof AppStackParamList)} />}
      </Tab.Screen>
      <Tab.Screen
        name="MoreTab"
        options={{
          title: 'More',
          tabBarIcon: ({ color, size }) => <Grid2x2 size={size} color={color} />,
        }}
      >
        {() => <AdminMoreHubScreen onNavigate={(r) => navigation.navigate(r as keyof AppStackParamList)} />}
      </Tab.Screen>
    </Tab.Navigator>
  );
}

function PlatformTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        tabBarActiveTintColor: COLORS.brand,
        tabBarInactiveTintColor: COLORS.inkMuted,
        headerStyle: { backgroundColor: '#FFFFFF' },
        headerTitleStyle: { fontWeight: '800', color: COLORS.ink },
      }}
    >
      <Tab.Screen
        name="PlatformConsole"
        component={PlatformAdminScreen}
        options={{
          title: 'Platform Admin',
          tabBarIcon: ({ color, size }) => <ShieldCheck size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, size }) => <User size={size} color={color} />,
        }}
      />
    </Tab.Navigator>
  );
}

function AuthenticatedStack({ isSupervisor }: { isSupervisor: boolean }) {
  return (
    <Stack.Navigator
      screenOptions={{
        headerTintColor: COLORS.brand,
        headerTitleStyle: { fontWeight: '800', color: COLORS.ink },
      }}
    >
      <Stack.Screen
        name="TabsRoot"
        component={isSupervisor ? SupervisorTabs : AdminTabs}
        options={{ headerShown: false }}
      />
      <Stack.Screen name="InspectionCapture" options={{ title: 'Inspection Capture' }}>
        {(props) => <InspectionCaptureScreen inspectionId={props.route.params.inspectionId} />}
      </Stack.Screen>
      <Stack.Screen name="Enquiries" component={EnquiriesScreen} options={{ title: 'Enquiries' }} />
      <Stack.Screen name="Appointments" options={{ title: 'Appointments' }}>
        {(props) => (
          <AppointmentsScreen
            onOpenInspection={(inspectionId) =>
              props.navigation.navigate('InspectionCapture', { inspectionId })
            }
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="Inspections" options={{ title: 'Inspections' }}>
        {(props) => (
          <InspectionsListScreen
            onOpenInspection={(inspectionId) =>
              props.navigation.navigate('InspectionCapture', { inspectionId })
            }
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="Quotations" component={QuotationsScreen} options={{ title: 'Quotations' }} />
      <Stack.Screen name="Jobs" options={{ title: 'Bookings & Jobs' }}>
        {(props) => <JobsBookingScreen onGoFinance={() => props.navigation.navigate('Finance')} />}
      </Stack.Screen>
      <Stack.Screen name="Finance" component={FinanceScreen} options={{ title: 'Invoices & Payments' }} />
      <Stack.Screen name="Reports" component={ReportsScreen} options={{ title: 'Reports' }} />
      <Stack.Screen name="Customers" component={CustomersScreen} options={{ title: 'Customers & Sites' }} />
      <Stack.Screen name="Catalogue" component={CatalogueScreen} options={{ title: 'Service Catalogue' }} />
      <Stack.Screen name="Staff" component={StaffScreen} options={{ title: 'Staff & Roles' }} />
      <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: 'Business Settings' }} />
      <Stack.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profile & Sync' }} />
    </Stack.Navigator>
  );
}

export function RootNavigator() {
  const { user, activeTenant, loading, isSupervisor } = useAuth();
  const [splashDone, setSplashDone] = useState(false);

  if (!splashDone) {
    return (
      <InteractiveSplashScreen
        readyToExit={!loading}
        onFinish={() => setSplashDone(true)}
      />
    );
  }

  const isPlatformConsole = Boolean(
    user && (user.platformRole === 'PLATFORM_ADMIN' || user.platformRole === 'PLATFORM_SUPPORT') && !activeTenant,
  );

  return (
    <NavigationContainer>
      {!user ? (
        <LoginScreen />
      ) : isPlatformConsole ? (
        <PlatformTabs />
      ) : (
        <AuthenticatedStack isSupervisor={isSupervisor} />
      )}
    </NavigationContainer>
  );
}
