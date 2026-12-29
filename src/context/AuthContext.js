import React, { createContext, useState, useContext, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import client from '../api/client';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser]       = useState(null);
  const [loading, setLoading] = useState(true);
  // Goes up when the background check signs the user out, so the app
  // restarts its screens on the login page.
  const [sessionKey, setSessionKey] = useState(0);
  // Founder, 29 Dec 2026: a phone that never signed in opens on "Create account", not on Log in.
  const [firstOpen, setFirstOpen] = useState(false);

  useEffect(() => { loadUser(); }, []);

  // Open the app straight away with the user saved on this phone, and check
  // the session with the server in the background. Before Dec 2026 the app
  // waited for the server on every start, which showed a blank screen for
  // several seconds whenever the server or the network was slow.
  const clearSession = async () => {
    await AsyncStorage.multiRemove(['user', 'access_token', 'refresh_token']);
    setUser(null);
  };

  const loadUser = async () => {
    let savedUser = null;
    try {
      try { setFirstOpen(!(await AsyncStorage.getItem('univerin.seen'))); } catch { setFirstOpen(false); }
      const [userData, accessToken, refreshToken] = await Promise.all([
        AsyncStorage.getItem('user'),
        AsyncStorage.getItem('access_token'),
        AsyncStorage.getItem('refresh_token'),
      ]);

      if (!userData || (!accessToken && !refreshToken)) {
        await clearSession();
        return;
      }
      try { savedUser = JSON.parse(userData); } catch { savedUser = null; }
      if (savedUser) { setUser(savedUser); setFirstOpen(false); AsyncStorage.setItem('univerin.seen', '1').catch(() => {}); }
    } catch (e) {
      console.error('[AUTH] Session restoration failed:', e);
      setUser(null);
      return;
    } finally {
      setLoading(false);
    }

    // Background check: refresh the saved user, or sign out if the server
    // says the session is no longer valid. A network error keeps the user
    // signed in; every API call is still checked by the server.
    try {
      const response = await client.get('/users/profile/');
      const currentUser = response.data;
      if (currentUser.is_active === false) {
        await clearSession();
        if (savedUser) setSessionKey(k => k + 1);
        return;
      }
      AsyncStorage.setItem('univerin.seen', '1').catch(() => {}); await AsyncStorage.setItem('user', JSON.stringify(currentUser));
      setUser(currentUser);
    } catch (error) {
      const status = error.response?.status;
      if (status === 401 || status === 403) {
        await clearSession();
        if (savedUser) setSessionKey(k => k + 1);
      } else {
        console.warn('[AUTH] Unable to validate saved session:', error.message);
        if (!savedUser) setUser(null);
      }
    }
  };

  const login = async (phone_number, password) => {
    const response = await client.post('/users/login/', { phone_number, password });
    const { user, tokens } = response.data;
    await AsyncStorage.setItem('access_token', tokens.access);
    await AsyncStorage.setItem('refresh_token', tokens.refresh);
    AsyncStorage.setItem('univerin.seen', '1').catch(() => {}); await AsyncStorage.setItem('user', JSON.stringify(user));
    setUser(user);
    return user;
  };

  const register = async (full_name, phone_number, password, user_type) => {
    // Step 1: Create the account on the server - if this fails, it's a real registration error
    const response = await client.post('/users/register/', {
      full_name, phone_number, password, user_type,
    });
    const { user, tokens } = response.data;
    // Step 2: Save locally - even if storage hiccups, the account was already created successfully,
    // so we don't want a storage error to look like a "registration failed" error to the user
    try {
      await AsyncStorage.setItem('access_token', tokens.access);
      await AsyncStorage.setItem('refresh_token', tokens.refresh);
      AsyncStorage.setItem('univerin.seen', '1').catch(() => {}); await AsyncStorage.setItem('user', JSON.stringify(user));
    } catch (storageErr) {
      console.log('Storage write error after successful registration:', storageErr.message);
    }
    setUser(user);
    return user;
  };

  const loginWithTokens = async (tokens, userData) => {
    await AsyncStorage.setItem('access_token', tokens.access);
    await AsyncStorage.setItem('refresh_token', tokens.refresh);
    AsyncStorage.setItem('univerin.seen', '1').catch(() => {}); await AsyncStorage.setItem('user', JSON.stringify(userData));
    setUser(userData);
    return userData;
  };

  const logout = async () => {
    console.log('[AUTH] Logout started');
    try {
      await AsyncStorage.removeItem('access_token');
      await AsyncStorage.removeItem('refresh_token');
      await AsyncStorage.removeItem('user');
      console.log('[AUTH] Storage cleared');
      setUser(null);
      console.log('[AUTH] User state set to null');
    } catch (error) {
      console.error('[AUTH] Logout failed:', error);
      throw error;
    }
  };

  return (
    <AuthContext.Provider value={{ user, setUser, loading, sessionKey, firstOpen, login, loginWithTokens, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);