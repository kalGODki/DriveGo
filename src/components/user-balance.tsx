
import { useCallback, useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { supabase } from '../lib/supabase';

type UserBalanceProps = {
  visible: boolean;
  onClose: () => void;
  userId: string;
};

type WalletTransaction = {
  id: string;
  type: 'top_up' | 'admin_top_up' | 'trip_payment';
  amount: number | string;
  currency: string;
  balance_after: number | string;
  description: string | null;
  created_at: string;
};

const transactionLabels: Record<string, string> = {
  top_up: 'Пополнение',
  admin_top_up: 'Начисление администратора',
  trip_payment: 'Оплата поездки',
};

export default function UserBalance({
  visible,
  onClose,
  userId,
}: UserBalanceProps) {
  const [balance, setBalance] = useState(0);
  const [currency, setCurrency] = useState('BYN');
  const [amount, setAmount] = useState('');
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [loading, setLoading] = useState(false);
  const [topUpLoading, setTopUpLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadBalance = useCallback(async () => {
    if (!userId) return;

    setLoading(true);
    setError(null);

    try {
      const { data: account, error: accountError } = await supabase
        .from('wallet_accounts')
        .select('balance, currency')
        .eq('user_id', userId)
        .maybeSingle();

      if (accountError) throw accountError;

      if (!account) {
        throw new Error('Счёт пользователя не найден.');
      }

      const { data: history, error: historyError } = await supabase
        .from('wallet_transactions')
        .select(
          'id, type, amount, currency, balance_after, description, created_at'
        )
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50);

      if (historyError) throw historyError;

      setBalance(Number(account.balance ?? 0));
      setCurrency(account.currency ?? 'BYN');
      setTransactions((history ?? []) as WalletTransaction[]);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Неизвестная ошибка';

      setError(message);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (visible) {
      void loadBalance();
    }
  }, [visible, loadBalance]);

  const handleTopUp = async () => {
    const normalizedAmount = Number(amount.replace(',', '.'));

    if (!Number.isFinite(normalizedAmount) || normalizedAmount <= 0) {
      Alert.alert('Некорректная сумма', 'Введи сумму больше нуля.');
      return;
    }

    if (normalizedAmount > 1000) {
      Alert.alert('Слишком большая сумма', 'Максимальное тестовое пополнение — 1000 BYN.');
      return;
    }

    if (
  Math.abs(
    normalizedAmount * 100 - Math.round(normalizedAmount * 100)
  ) > 0.000001
) {
      Alert.alert('Некорректная сумма', 'Можно указать не более двух знаков после запятой.');
      return;
    }

    setTopUpLoading(true);

    try {
      const { data, error } = await supabase.rpc('wallet_test_top_up', {
        p_amount: normalizedAmount,
      });

      if (error) throw error;

      const result = data as {
        success?: boolean;
        balance?: number | string;
        amount?: number | string;
        currency?: string;
      } | null;

      if (!result?.success) {
        throw new Error('Сервер не подтвердил пополнение.');
      }

      setAmount('');

      await loadBalance();

      Alert.alert(
        'Баланс пополнен',
        `Зачислено: ${Number(result.amount ?? normalizedAmount).toFixed(2)} ${result.currency ?? currency}.`
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Неизвестная ошибка';

      Alert.alert('Ошибка пополнения', message);
    } finally {
      setTopUpLoading(false);
    }
  };

  const formatDate = (value: string) => {
    const date = new Date(value);

    return date.toLocaleString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        <View style={styles.header}>
          <View>
            <Text style={styles.logo}>
              DRIVE<Text style={styles.logoAccent}>GO</Text>
            </Text>
            <Text style={styles.subtitle}>МОЙ КОШЕЛЁК</Text>
          </View>

          <Pressable style={styles.closeButton} onPress={onClose}>
            <Text style={styles.closeText}>✕</Text>
          </Pressable>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.title}>Мой баланс</Text>
          <Text style={styles.description}>
            Средства для оплаты поездок DriveGo
          </Text>

          <View style={styles.balanceCard}>
            <Text style={styles.balanceLabel}>Текущий баланс</Text>

            {loading ? (
              <ActivityIndicator color="#D9F36C" size="large" />
            ) : (
              <Text style={styles.balanceValue}>
                {balance.toFixed(2)} {currency}
              </Text>
            )}

            <Text style={styles.balanceHint}>
              Доступно на твоём счёте
            </Text>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Пополнение баланса</Text>
            <Text style={styles.sectionDescription}>
              Тестовое пополнение счёта
            </Text>

            <TextInput
              style={styles.input}
              value={amount}
              onChangeText={setAmount}
              placeholder="Например, 20.00"
              placeholderTextColor="#9A9F96"
              keyboardType="decimal-pad"
            />

            <View style={styles.quickAmounts}>
              {['10', '20', '50', '100'].map((value) => (
                <Pressable
                  key={value}
                  style={[
                    styles.quickAmount,
                    amount === value && styles.quickAmountActive,
                  ]}
                  onPress={() => setAmount(value)}
                >
                  <Text
                    style={[
                      styles.quickAmountText,
                      amount === value && styles.quickAmountTextActive,
                    ]}
                  >
                    {value} BYN
                  </Text>
                </Pressable>
              ))}
            </View>

            <Pressable
              style={[
                styles.topUpButton,
                (topUpLoading || loading) && styles.disabledButton,
              ]}
              onPress={handleTopUp}
              disabled={topUpLoading || loading}
            >
              {topUpLoading ? (
                <ActivityIndicator color="#20251A" />
              ) : (
                <Text style={styles.topUpButtonText}>Пополнить баланс</Text>
              )}
            </Pressable>

            <Text style={styles.testNote}>
              Сейчас используется тестовое пополнение. Реальная оплата
              банковской картой пока не подключена.
            </Text>
          </View>

          <View style={styles.historyHeader}>
            <View>
              <Text style={styles.sectionTitle}>История операций</Text>
              <Text style={styles.sectionDescription}>
                Последние операции по счёту
              </Text>
            </View>

            <Pressable onPress={() => void loadBalance()} disabled={loading}>
              <Text style={styles.refreshText}>Обновить</Text>
            </Pressable>
          </View>

          {error ? (
            <View style={styles.messageCard}>
              <Text style={styles.errorText}>{error}</Text>
              <Pressable onPress={() => void loadBalance()}>
                <Text style={styles.retryText}>Повторить загрузку</Text>
              </Pressable>
            </View>
          ) : loading ? (
            <ActivityIndicator
              style={styles.historyLoader}
              color="#8EAD28"
              size="large"
            />
          ) : transactions.length === 0 ? (
            <View style={styles.messageCard}>
              <Text style={styles.emptyText}>
                Операций пока нет. Здесь будут отображаться пополнения и
                списания за поездки.
              </Text>
            </View>
          ) : (
            transactions.map((item) => {
              const isPayment = item.type === 'trip_payment';

              return (
                <View key={item.id} style={styles.transactionCard}>
                  <View style={styles.transactionTop}>
                    <View style={styles.transactionMain}>
                      <Text style={styles.transactionTitle}>
                        {transactionLabels[item.type] ?? 'Операция'}
                      </Text>
                      <Text style={styles.transactionDate}>
                        {formatDate(item.created_at)}
                      </Text>
                    </View>

                    <Text
                      style={[
                        styles.transactionAmount,
                        isPayment && styles.paymentAmount,
                      ]}
                    >
                      {isPayment ? '−' : '+'}
                      {Number(item.amount).toFixed(2)} {item.currency}
                    </Text>
                  </View>

                  {item.description ? (
                    <Text style={styles.transactionDescription}>
                      {item.description}
                    </Text>
                  ) : null}

                  <View style={styles.transactionBottom}>
                    <Text style={styles.balanceAfterLabel}>
                      Баланс после операции
                    </Text>
                    <Text style={styles.balanceAfter}>
                      {Number(item.balance_after).toFixed(2)} {item.currency}
                    </Text>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F8F7',
    paddingTop: 55,
    paddingHorizontal: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  logo: {
    fontSize: 25,
    fontWeight: '900',
    letterSpacing: -1.5,
    color: '#171A17',
  },
  logoAccent: {
    color: '#C6E832',
  },
  subtitle: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 2,
    color: '#858B82',
    marginTop: 3,
  },
  closeButton: {
    width: 42,
    height: 42,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    fontSize: 19,
    color: '#555',
  },
  content: {
    paddingBottom: 40,
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
    color: '#171A17',
    marginTop: 32,
  },
  description: {
    fontSize: 13,
    color: '#858B82',
    marginTop: 5,
  },
  balanceCard: {
    backgroundColor: '#20251A',
    borderRadius: 22,
    padding: 23,
    marginTop: 23,
    minHeight: 155,
    justifyContent: 'center',
  },
  balanceLabel: {
    color: '#C3C9B8',
    fontSize: 13,
    fontWeight: '600',
  },
  balanceValue: {
    color: '#D9F36C',
    fontSize: 34,
    fontWeight: '900',
    marginTop: 13,
  },
  balanceHint: {
    color: '#A7AE9B',
    fontSize: 11,
    marginTop: 8,
  },
  section: {
    backgroundColor: '#FFFFFF',
    borderRadius: 19,
    padding: 18,
    marginTop: 20,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#171A17',
  },
  sectionDescription: {
    fontSize: 12,
    color: '#858B82',
    marginTop: 5,
  },
  input: {
    height: 51,
    backgroundColor: '#F5F6F3',
    borderRadius: 13,
    paddingHorizontal: 15,
    fontSize: 16,
    color: '#171A17',
    marginTop: 17,
  },
  quickAmounts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  quickAmount: {
    backgroundColor: '#F0F3ED',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 11,
  },
  quickAmountActive: {
    backgroundColor: '#D9F36C',
  },
  quickAmountText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#555D50',
  },
  quickAmountTextActive: {
    color: '#20251A',
  },
  topUpButton: {
    height: 52,
    backgroundColor: '#D9F36C',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 17,
  },
  disabledButton: {
    opacity: 0.5,
  },
  topUpButtonText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#20251A',
  },
  testNote: {
    color: '#92988D',
    fontSize: 10,
    lineHeight: 15,
    marginTop: 12,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 27,
    marginBottom: 13,
  },
  refreshText: {
    color: '#657E16',
    fontSize: 12,
    fontWeight: '800',
  },
  historyLoader: {
    marginTop: 25,
  },
  messageCard: {
    backgroundColor: '#FFFFFF',
    padding: 18,
    borderRadius: 15,
  },
  emptyText: {
    color: '#858B82',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  errorText: {
    color: '#B44338',
    fontSize: 12,
    textAlign: 'center',
  },
  retryText: {
    color: '#657E16',
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 12,
  },
  transactionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 15,
    marginBottom: 10,
  },
  transactionTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  transactionMain: {
    flex: 1,
  },
  transactionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#252A22',
  },
  transactionDate: {
    fontSize: 10,
    color: '#92988D',
    marginTop: 5,
  },
  transactionAmount: {
    fontSize: 14,
    fontWeight: '900',
    color: '#657E16',
  },
  paymentAmount: {
    color: '#B44338',
  },
  transactionDescription: {
    color: '#858B82',
    fontSize: 11,
    marginTop: 10,
  },
  transactionBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#F0F1EE',
    paddingTop: 10,
    marginTop: 12,
  },
  balanceAfterLabel: {
    color: '#92988D',
    fontSize: 10,
  },
  balanceAfter: {
    color: '#30352D',
    fontSize: 11,
    fontWeight: '800',
  },
});
