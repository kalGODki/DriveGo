import type { User } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { logDiagnostic } from '../lib/diagnostics';
import AdminPanel from './admin-panel';

import { supabase } from '../lib/supabase';

type ProfileModalProps = {
  visible: boolean;
  onClose: () => void;
  user: User | null;
  authLoading: boolean;
};

export default function ProfileModal({
  visible,
  onClose,
  user,
  authLoading,
}: ProfileModalProps) {

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [profileRole, setProfileRole] = useState<string | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [adminPanelVisible, setAdminPanelVisible] = useState(false);
useEffect(() => {
  let isActive = true;

  const loadProfile = async () => {
    if (!user) {
      setProfileRole(null);
      return;
    }

    setProfileLoading(true);

    const { data, error } = await supabase
      .from('profiles')
      .select('role, full_name, phone')
      .eq('id', user.id)
      .maybeSingle();

    if (!isActive) return;

    if (error) {
      setProfileRole(null);

      logDiagnostic(
        'AUTH',
        'ERROR',
        'Не удалось загрузить роль пользователя',
        {
          code: error.code,
          message: error.message,
        }
      );
    } else {
      setProfileRole(data?.role ?? null);

      logDiagnostic(
        'AUTH',
        'SUCCESS',
        'Роль пользователя загружена',
        { role: data?.role ?? 'unknown' }
      );
    }

    setProfileLoading(false);
  };

  void loadProfile();

  return () => {
    isActive = false;
  };
}, [user?.id]);

  const handleAuth = async () => {
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail || !password) {
      setMessage('Заполни электронную почту и пароль.');
      return;
    }
    if (mode === 'register') {
  if (fullName.trim().length < 3) {
    setMessage('Укажи своё ФИО.');
    return;
  }

  const phoneDigits = phone.replace(/\D/g, '');

  if (phoneDigits.length < 7 || phoneDigits.length > 15) {
    setMessage('Укажи корректный номер телефона.');
    return;
  }
}
    if (password.length < 6) {
      setMessage('Пароль должен содержать не менее 6 символов.');
      return;
    }

    setBusy(true);
    setMessage('');

    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });

        if (error) {
          setMessage(error.message);
        } else {
          setPassword('');
          onClose();
        }
      } else {
  const normalizedName = fullName.trim().replace(/\s+/g, ' ');
  const normalizedPhone = phone.trim();

  const { data, error } = await supabase.auth.signUp({
    email: normalizedEmail,
    password,
    options: {
      emailRedirectTo: 'drivego://auth/callback',
      data: {
        full_name: normalizedName,
        phone: normalizedPhone,
      },
    },
  });

  if (error) {
    setMessage(error.message);
  } else if (data.session && data.user) {
    const { error: profileError } = await supabase
      .from('profiles')
      .update({
        full_name: normalizedName,
        phone: normalizedPhone,
      })
      .eq('id', data.user.id);

    setPassword('');

    if (profileError) {
      setMessage(
        'Аккаунт создан, но не удалось сохранить ФИО и телефон: ' +
          profileError.message
      );
    } else {
      setFullName('');
      setPhone('');
      onClose();
    }
  } else {
    setPassword('');
    setMessage(
      'Аккаунт создан! Проверь почту и подтверди регистрацию. ФИО и телефон переданы при создании аккаунта.'
    );
  }
}
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Не удалось выполнить запрос. Попробуй ещё раз.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    setMessage('');
    setFullName('');
    setPhone('');
    try {
      const { error } = await supabase.auth.signOut();

      if (error) {
        setMessage(error.message);
      } else {
        setEmail('');
        setPassword('');
        setMode('login');
        setMessage('Ты вышел из аккаунта.');
      }
    } catch {
      setMessage('Не удалось выйти из аккаунта.');
    } finally {
      setBusy(false);
    }
  };

  const switchMode = () => {
  setMode(mode === 'login' ? 'register' : 'login');
  setPassword('');
  setFullName('');
  setPhone('');
  setMessage('');
};

  return (
  <>
    <Modal
      visible={visible && !adminPanelVisible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <KeyboardAvoidingView
          style={styles.keyboardContainer}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.sheet}>
            <View style={styles.header}>
              <Text style={styles.title}>Профиль</Text>

              <Pressable
                onPress={onClose}
                style={styles.closeButton}
              >
                <Text style={styles.closeText}>✕</Text>
              </Pressable>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.content}
            >
              {authLoading ? (
                <ActivityIndicator size="large" color="#A9CB27" />
              ) : user ? (
                <>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>👤</Text>
                  </View>

                  <Text style={styles.heading}>
                    Добро пожаловать!
                  </Text>

                  <Text style={styles.description}>
                    Ты авторизован в DriveGo
                  </Text>
{profileLoading ? (
  <ActivityIndicator color="#A9CB27" />
) : (
  <Text style={styles.description}>
    {profileRole === 'admin'
      ? 'Администратор DriveGo'
      : profileRole === 'user'
        ? 'Пользователь DriveGo'
        : 'Роль не определена'}
  </Text>
)}
                  <View style={styles.emailCard}>
                    <Text style={styles.emailLabel}>
                      Электронная почта
                    </Text>
                    <Text style={styles.email}>
                      {user.email ?? 'Не указана'}
                    </Text>
                  </View>
{profileRole === 'admin' && (
  <Pressable
    style={styles.primaryButton}
    onPress={() => setAdminPanelVisible(true)}
  >
    <Text style={styles.primaryButtonText}>
      Панель администратора
    </Text>
  </Pressable>
)}
                  <Pressable
                    style={styles.primaryButton}
                    onPress={handleSignOut}
                    disabled={busy}
                  >
                    {busy ? (
                      <ActivityIndicator color="#20251A" />
                    ) : (
                      <Text style={styles.primaryButtonText}>
                        Выйти из аккаунта
                      </Text>
                    )}
                  </Pressable>
                </>
              ) : (
                <>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>👤</Text>
                  </View>

                  <Text style={styles.heading}>
                    {mode === 'login'
                      ? 'С возвращением!'
                      : 'Создай аккаунт DriveGo'}
                  </Text>

                  <Text style={styles.description}>
                    {mode === 'login'
                      ? 'Войди, чтобы пользоваться арендой автомобилей.'
                      : 'Зарегистрируйся и отправляйся в путь.'}
                  </Text>
{mode === 'register' && (
  <>
    <TextInput
  style={styles.input}
  placeholder="ФИО"
  placeholderTextColor="#999"
  value={fullName}
  onChangeText={setFullName}
  keyboardType="default"
  autoCapitalize="words"
  autoCorrect={false}
/>

    <TextInput
      style={styles.input}
      placeholder="Номер телефона"
      placeholderTextColor="#999"
      value={phone}
      onChangeText={setPhone}
      keyboardType="phone-pad"
    />
  </>
)}
                  <TextInput
                    style={styles.input}
                    placeholder="Электронная почта"
                    placeholderTextColor="#999"
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />

                  <TextInput
                    style={styles.input}
                    placeholder="Пароль (от 6 символов)"
                    placeholderTextColor="#999"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    autoCapitalize="none"
                  />

                  {message ? (
                    <Text style={styles.message}>
                      {message}
                    </Text>
                  ) : null}

                  <Pressable
                    style={styles.primaryButton}
                    onPress={handleAuth}
                    disabled={busy}
                  >
                    {busy ? (
                      <ActivityIndicator color="#20251A" />
                    ) : (
                      <Text style={styles.primaryButtonText}>
                        {mode === 'login'
                          ? 'Войти'
                          : 'Зарегистрироваться'}
                      </Text>
                    )}
                  </Pressable>

                  <Pressable onPress={switchMode}>
                    <Text style={styles.switchText}>
                      {mode === 'login'
                        ? 'Нет аккаунта? Зарегистрироваться'
                        : 'Уже есть аккаунт? Войти'}
                    </Text>
                  </Pressable>
                </>
              )}

              {user && message ? (
                <Text style={styles.message}>{message}</Text>
              ) : null}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </View>
        </Modal>

    <AdminPanel
      visible={visible && adminPanelVisible}
      onClose={() => setAdminPanelVisible(false)}
    />
  </>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  keyboardContainer: {
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#F7F8F7',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 22,
    paddingBottom: 35,
    maxHeight: '90%',
    minHeight: 430,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 25,
  },
  title: {
    fontSize: 23,
    fontWeight: '900',
    color: '#171A17',
  },
  closeButton: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeText: {
    fontSize: 17,
    color: '#555',
  },
  content: {
    alignItems: 'center',
    paddingBottom: 15,
  },
  avatar: {
    width: 76,
    height: 76,
    borderRadius: 25,
    backgroundColor: '#D9F36C',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 17,
  },
  avatarText: {
    fontSize: 35,
  },
  heading: {
    fontSize: 21,
    fontWeight: '900',
    color: '#171A17',
    marginBottom: 8,
    textAlign: 'center',
  },
  description: {
    fontSize: 13,
    color: '#858B82',
    textAlign: 'center',
    marginBottom: 22,
  },
  input: {
    width: '100%',
    height: 54,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 17,
    fontSize: 14,
    color: '#171A17',
    marginBottom: 12,
  },
  message: {
    color: '#C04B3B',
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 12,
  },
  primaryButton: {
    width: '100%',
    height: 54,
    backgroundColor: '#D9F36C',
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 5,
  },
  primaryButtonText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#20251A',
  },
  switchText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#555D50',
    marginTop: 21,
    textAlign: 'center',
  },
  emailCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 17,
    marginBottom: 20,
  },
  emailLabel: {
    fontSize: 11,
    color: '#858B82',
    marginBottom: 6,
  },
  email: {
    fontSize: 15,
    fontWeight: '700',
    color: '#171A17',
  },
});