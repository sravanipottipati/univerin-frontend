import React, { useState, useCallback } from 'react';
import {
  View, StyleSheet, TouchableOpacity, FlatList,
  ActivityIndicator, RefreshControl,
} from 'react-native';
import { Text } from '../../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import client from '../../api/client';

import { useLanguage } from '../../i18n';
import ScreenHeader from '../../components/ScreenHeader';
import { radius } from '../../theme';
import BottomSpace from '../../components/BottomSpace';
const TYPE_ICONS = {
  new_order:          { icon: 'cube-outline',            color: '#1669ef' },
  order_cancelled:    { icon: 'close-circle-outline',     color: '#DC2626' },
  order_delivered:    { icon: 'checkmark-circle-outline', color: '#16a34a' },
  settlement:         { icon: 'wallet-outline',           color: '#16a34a' },
};

export default function DPNotificationsScreen({ navigation }) {
  const { t } = useLanguage();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchNotifications = async () => {
    try {
      const token = await AsyncStorage.getItem('access_token');
      const res = await client.get('/orders/notifications/', {
        headers: { Authorization: `Bearer ${token}` },
      });
      setNotifications(res.data.notifications || []);
    } catch (e) {
      // fail silently, show empty state
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchNotifications();
    }, [])
  );

  const handleRefresh = () => {
    setRefreshing(true);
    fetchNotifications();
  };

  const handleMarkRead = async (id) => {
    try {
      const token = await AsyncStorage.getItem('access_token');
      await client.post(`/orders/notifications/${id}/read/`, {}, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    } catch (e) {
      // ignore
    }
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#1669ef" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScreenHeader title={t('dpnotif.notifications')} onBack={() => navigation.goBack()} />

      <FlatList
        data={notifications}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        ListFooterComponent={<BottomSpace have={40} />}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="notifications-outline" size={48} color="#CBD3E3" />
            <Text style={styles.emptyText}>{t('dpnotif.no_notifications_yet')}</Text>
          </View>
        }
        renderItem={({ item }) => {
          const typeInfo = TYPE_ICONS[item.type] || { icon: 'notifications-outline', color: '#5B6785' };
          return (
            <TouchableOpacity
              style={[styles.notifCard, !item.is_read && styles.notifCardUnread]}
              onPress={() => !item.is_read && handleMarkRead(item.id)}
            >
              <Ionicons name={typeInfo.icon} size={22} color={typeInfo.color} />
              <View style={{ flex: 1 }}>
                <Text style={styles.notifTitle}>{item.title}</Text>
                <Text style={styles.notifMessage}>{item.message}</Text>
              </View>
              {!item.is_read && <View style={styles.unreadDot} />}
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F7FC' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  backBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 2,
    marginBottom: 16, marginTop: 44, alignSelf: 'flex-start',
    paddingVertical: 8, paddingRight: 12,
  },
  backBtnText: { fontSize: 16, color: '#1669ef', fontWeight: '600' },
  title: { fontSize: 22, fontWeight: '700', color: '#0B1F4D', marginBottom: 16 },
  emptyState: { alignItems: 'center', justifyContent: 'center', paddingTop: 80, gap: 8 },
  emptyText: { fontSize: 15, color: '#5B6785', fontWeight: '600' },
  notifCard: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 12,
    borderWidth: 1, borderColor: '#E6EAF2', borderRadius: radius.md, padding: 14, marginBottom: 10, backgroundColor: '#fff',
  },
  notifCardUnread: { backgroundColor: '#EAF1FE', borderColor: '#BFDBFE' },
  notifTitle: { fontSize: 14, fontWeight: '700', color: '#0B1F4D' },
  notifMessage: { fontSize: 13, color: '#5B6785', marginTop: 2 },
  unreadDot: { width: 8, height: 8, borderRadius: radius.sm, backgroundColor: '#1669ef', marginTop: 4 },
});