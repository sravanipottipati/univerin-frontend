// Payment statement PDF (24 Dec 2026): downloads it with the user's login and opens the phone's
// share / open-with sheet, so they can view it, save it or send it on WhatsApp.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import client from '../api/client';

export async function openStatement(path, name, refreshPath) {
  const url = `${client.defaults.baseURL}${path}`;
  const file = `${FileSystem.cacheDirectory}${name.replace(/[^A-Za-z0-9 ._-]/g, '')}`;
  const get = async () => FileSystem.downloadAsync(url, file, { headers: { Authorization: `Bearer ${await AsyncStorage.getItem('access_token')}` } });
  let res = await get();
  if (res.status === 401 && refreshPath) {          // an old login: the app's client refreshes it, then try once more
    await client.get(refreshPath).catch(() => {});
    res = await get();
  }
  if (res.status !== 200) throw new Error(`status ${res.status}`);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(res.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: name });
  }
}
