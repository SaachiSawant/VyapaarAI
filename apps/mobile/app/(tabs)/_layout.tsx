import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FontFamily } from '../../constants/Typography';
import { useAppStore, useT } from '../../hooks/useAppStore';
import { useTheme } from '../../hooks/useTheme';
import { Topbar } from '../../components/Topbar';
import { SettingsSheet } from '../../components/SettingsSheet';

export default function TabsLayout() {
  const t = useT();
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [settingsOpen, setSettingsOpen] = useState(false);

  const offerStatus = useAppStore((s) => s.offerStatus);
  const reorderStatus = useAppStore((s) => s.reorderStatus);
  const clearBell = useAppStore((s) => s.clearBell);
  const pendingCount =
    (offerStatus === 'pending' ? 1 : 0) + (reorderStatus === 'pending' ? 1 : 0);

  return (
    <View style={[styles.wrap, { backgroundColor: colors.bg }]}>
      <Topbar
        onPressBell={() => {
          clearBell();
          router.push('/(tabs)/actions');
        }}
        onPressSettings={() => setSettingsOpen(true)}
      />

      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.accent,
          tabBarInactiveTintColor: colors.faint,
          tabBarStyle: {
            backgroundColor: colors.tabBarBg,
            borderTopColor: colors.border,
            borderTopWidth: 1,
            height: 60 + Math.max(insets.bottom, 6),
            paddingBottom: Math.max(insets.bottom, 8),
            paddingTop: 6,
          },
          tabBarLabelStyle: {
            fontFamily: FontFamily.uiBold,
            fontSize: 10.5,
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: t('nav.today'),
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? 'home' : 'home-outline'} size={21} color={color as string} />
            ),
          }}
        />
        <Tabs.Screen
          name="briefing"
          options={{
            title: t('nav.brief'),
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? 'mic' : 'mic-outline'} size={21} color={color as string} />
            ),
          }}
        />
        <Tabs.Screen
          name="actions"
          options={{
            title: t('nav.actions'),
            tabBarBadge: pendingCount > 0 ? pendingCount : undefined,
            tabBarBadgeStyle: {
              backgroundColor: '#D97706',
              color: '#FFFFFF',
              fontFamily: FontFamily.uiExtra,
              fontSize: 10,
            },
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? 'flash' : 'flash-outline'} size={21} color={color as string} />
            ),
          }}
        />
        <Tabs.Screen
          name="money"
          options={{
            title: t('nav.money'),
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? 'wallet' : 'wallet-outline'} size={21} color={color as string} />
            ),
          }}
        />
        <Tabs.Screen
          name="trust"
          options={{
            title: t('nav.trust'),
            tabBarIcon: ({ color, focused }) => (
              <Ionicons
                name={focused ? 'shield-checkmark' : 'shield-checkmark-outline'}
                size={21}
                color={color as string}
              />
            ),
          }}
        />
      </Tabs>

      <SettingsSheet visible={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
  },
});
