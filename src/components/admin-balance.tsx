import { useCallback, useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { supabase } from '../lib/supabase';

type WalletAccount = {
  user_id: string;
  balance: number;
  currency: string;
  profiles: {
    full_name: string | null;
    phone: string | null;
  }[] | null;
};

type Props = {
  onBack: () => void;
};

export default function AdminBalance({ onBack }: Props) {
  const [accounts, setAccounts] = useState<WalletAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState<WalletAccount | null>(null);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadAccounts = useCallback(async () => {
    setLoading(true);

    const { data, error } = await supabase
      .from('wallet_accounts')
      .select('user_id, balance, currency, profiles(full_name, phone)')
      .order('balance', { ascending: false });

    if (error) {
      Alert.alert('Ошибка', 'Не удалось загрузить балансы: ' + error.message);
      setLoading(false);
      return;
    }

    setAccounts((data ?? []) as WalletAccount[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  const handleTopUp = async () => {
    if (!selectedUser) {
      Alert.alert('Внимание', 'Сначала выбери пользователя.');
      return;
    }

    const normalizedAmount = Number(amount.replace(',', '.'));

    if (!Number.isFinite(normalizedAmount) || normalizedAmount <= 0) {
      Alert.alert('Ошибка', 'Укажи корректную сумму пополнения.');
      return;
    }

    if (normalizedAmount > 10000) {
      Alert.alert('Ошибка', 'Максимальная сумма начисления — 10 000 BYN.');
      return;
    }

    if (
      Math.abs(
        normalizedAmount * 100 - Math.round(normalizedAmount * 100)
      ) > 0.000001
    ) {
      Alert.alert(
        'Ошибка',
        'Сумма должна содержать не более двух знаков после запятой.'
      );
      return;
    }

    if (!description.trim()) {
      Alert.alert('Ошибка', 'Укажи описание операции.');
      return;
    }

    setSubmitting(true);

    const { data, error } = await supabase.rpc('admin_adjust_balance', {
      p_user_id: selectedUser.user_id,
      p_amount: normalizedAmount,
      p_description: description.trim(),
    });

    setSubmitting(false);

    if (error) {
      Alert.alert('Ошибка', error.message);
      return;
    }

    if (!data?.success) {
      Alert.alert('Ошибка', data?.message ?? 'Не удалось начислить средства.');
      return;
    }

    Alert.alert(
      'Успешно',
      `Начислено ${normalizedAmount.toFixed(2)} BYN.\nНовый баланс: ${Number(data.balance).toFixed(2)} BYN.`
    );

    setAmount('');
    setDescription('');
    setSelectedUser(null);
    await loadAccounts();
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={onBack}>
  <Text style={styles.backText}>← Назад к автопарку</Text>
</TouchableOpacity>

        <TouchableOpacity
          onPress={loadAccounts}
          style={styles.refreshButton}
          disabled={loading}
        >
          <Text style={styles.refreshText}>Обновить</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.title}>Управление балансами</Text>
      <Text style={styles.subtitle}>
        Просмотр счетов и начисление средств пользователям DriveGo.
      </Text>

      <View style={styles.summaryCard}>
        <View>
          <Text style={styles.summaryLabel}>Всего пользователей</Text>
          <Text style={styles.summaryValue}>{accounts.length}</Text>
        </View>
        <View style={styles.summaryIcon}>
          <Text style={styles.summaryIconText}>₿</Text>
        </View>
      </View>

      {loading ? (
        <ActivityIndicator
          size="large"
          color="#A9CB27"
          style={styles.loader}
        />
      ) : (
        <ScrollView
          style={styles.list}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.sectionTitle}>Пользователи</Text>

          {accounts.length === 0 ? (
            <Text style={styles.emptyText}>
              Пользователи с балансами не найдены.
            </Text>
          ) : (
            accounts.map((account) => {
              const selected = selectedUser?.user_id === account.user_id;

              return (
                <TouchableOpacity
                  key={account.user_id}
                  style={[
                    styles.userCard,
                    selected && styles.selectedCard,
                  ]}
                  onPress={() => setSelectedUser(account)}
                  activeOpacity={0.8}
                >
                  <View style={styles.userInfo}>
                    <Text style={styles.userName}>
                      {account.profiles?.[0]?.full_name || 'Без имени'}
                    </Text>

                    <Text style={styles.userPhone}>
                      {account.profiles?.[0]?.phone || 'Телефон не указан'}
                    </Text>

                    {selected && (
                      <Text style={styles.selectedLabel}>
                        Выбран для начисления
                      </Text>
                    )}
                  </View>

                  <View style={styles.balanceInfo}>
                    <Text style={styles.balanceValue}>
                      {Number(account.balance).toFixed(2)}
                    </Text>
                    <Text style={styles.currency}>
                      {account.currency}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })
          )}

          {selectedUser && (
            <View style={styles.form}>
              <Text style={styles.formTitle}>Начисление средств</Text>

              <View style={styles.selectedUserCard}>
                <Text style={styles.selectedUserLabel}>
                  Выбранный пользователь
                </Text>
                <Text style={styles.selectedUser}>
                  {selectedUser.profiles?.[0]?.full_name || 'Без имени'}
                </Text>
                <Text style={styles.selectedBalance}>
                  Текущий баланс: {Number(selectedUser.balance).toFixed(2)}{' '}
                  {selectedUser.currency}
                </Text>
              </View>

              <Text style={styles.label}>Сумма пополнения (BYN)</Text>
              <TextInput
                style={styles.input}
                value={amount}
                onChangeText={setAmount}
                placeholder="Например, 20"
                keyboardType="decimal-pad"
                placeholderTextColor="#A0A49B"
              />

              <Text style={styles.label}>Описание операции</Text>
              <TextInput
                style={[styles.input, styles.descriptionInput]}
                value={description}
                onChangeText={setDescription}
                placeholder="Например, Бонусное пополнение"
                placeholderTextColor="#A0A49B"
                multiline
              />

              <TouchableOpacity
                style={[
                  styles.submitButton,
                  submitting && styles.disabledButton,
                ]}
                onPress={handleTopUp}
                disabled={submitting}
                activeOpacity={0.8}
              >
                {submitting ? (
                  <ActivityIndicator color="#20251A" />
                ) : (
                  <Text style={styles.submitText}>
                    Начислить средства
                  </Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => {
                  setSelectedUser(null);
                  setAmount('');
                  setDescription('');
                }}
              >
                <Text style={styles.cancelText}>Отмена</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingBottom: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  backButton: {
  backgroundColor: '#F1F3EF',
  paddingHorizontal: 14,
  paddingVertical: 10,
  borderRadius: 12,
},
backText: {
  color: '#555D50',
  fontSize: 12,
  fontWeight: '800',
},
  refreshButton: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
  },
  refreshText: {
    color: '#555D50',
    fontSize: 12,
    fontWeight: '800',
  },
  title: {
    color: '#171A17',
    fontSize: 22,
    fontWeight: '900',
    marginBottom: 7,
  },
  subtitle: {
    color: '#858B82',
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 18,
  },
  summaryCard: {
    backgroundColor: '#D9F36C',
    borderRadius: 18,
    padding: 18,
    marginBottom: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    color: '#555D50',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 5,
  },
  summaryValue: {
    color: '#20251A',
    fontSize: 27,
    fontWeight: '900',
  },
  summaryIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryIconText: {
    color: '#20251A',
    fontSize: 25,
    fontWeight: '900',
  },
  loader: {
    marginTop: 35,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 30,
  },
  sectionTitle: {
    color: '#171A17',
    fontSize: 17,
    fontWeight: '900',
    marginBottom: 12,
  },
  emptyText: {
    color: '#858B82',
    textAlign: 'center',
    marginTop: 30,
    fontSize: 13,
  },
  userCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8EBE5',
    borderRadius: 16,
    padding: 16,
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  selectedCard: {
    borderColor: '#A9CB27',
    backgroundColor: '#F5F9E9',
  },
  userInfo: {
    flex: 1,
    paddingRight: 10,
  },
  userName: {
    color: '#171A17',
    fontSize: 14,
    fontWeight: '900',
    marginBottom: 5,
  },
  userPhone: {
    color: '#858B82',
    fontSize: 12,
  },
  selectedLabel: {
    color: '#718D1B',
    fontSize: 10,
    fontWeight: '800',
    marginTop: 7,
  },
  balanceInfo: {
    alignItems: 'flex-end',
  },
  balanceValue: {
    color: '#718D1B',
    fontSize: 17,
    fontWeight: '900',
  },
  currency: {
    color: '#858B82',
    fontSize: 11,
    marginTop: 3,
    fontWeight: '600',
  },
  form: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E8EBE5',
    padding: 17,
    marginTop: 12,
  },
  formTitle: {
    color: '#171A17',
    fontSize: 18,
    fontWeight: '900',
    marginBottom: 14,
  },
  selectedUserCard: {
    backgroundColor: '#F5F7F1',
    borderRadius: 12,
    padding: 13,
    marginBottom: 10,
  },
  selectedUserLabel: {
    color: '#858B82',
    fontSize: 11,
    marginBottom: 5,
  },
  selectedUser: {
    color: '#171A17',
    fontSize: 14,
    fontWeight: '800',
  },
  selectedBalance: {
    color: '#718D1B',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 6,
  },
  label: {
    color: '#555D50',
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 7,
    marginTop: 12,
  },
  input: {
    backgroundColor: '#F7F8F7',
    borderWidth: 1,
    borderColor: '#E8EBE5',
    borderRadius: 12,
    color: '#171A17',
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 14,
  },
  descriptionInput: {
    minHeight: 75,
    textAlignVertical: 'top',
  },
  submitButton: {
    backgroundColor: '#D9F36C',
    borderRadius: 13,
    padding: 15,
    alignItems: 'center',
    marginTop: 20,
  },
  disabledButton: {
    opacity: 0.6,
  },
  submitText: {
    color: '#20251A',
    fontSize: 13,
    fontWeight: '900',
  },
  cancelButton: {
    padding: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  cancelText: {
    color: '#858B82',
    fontSize: 13,
    fontWeight: '700',
  },
});