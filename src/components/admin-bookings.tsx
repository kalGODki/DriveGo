import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { logDiagnostic } from '../lib/diagnostics';
import { supabase } from '../lib/supabase';

type BookingStatus =
  | 'pending'
  | 'confirmed'
  | 'active'
  | 'completed'
  | 'cancelled';

type BookingFilter = 'all' | BookingStatus;

type AdminBooking = {
  id: string;
  user_id: string;
  car_id: string;
  tariff_id: string | null;
  status: BookingStatus;
  starts_at: string;
  ends_at: string | null;
  created_at: string;

  car: {
    name: string;
    brand: string;
    model: string;
  } | null;

  profile: {
    full_name: string | null;
    phone: string | null;
  } | null;

  tariff: {
    name: string;
    price_per_minute: number | string;
    currency: string;
  } | null;
};

type AdminBookingsProps = {
  onBack: () => void;
};

const statusLabels: Record<BookingStatus, string> = {
  pending: 'Ожидает подтверждения',
  confirmed: 'Подтверждено',
  active: 'Активно',
  completed: 'Завершено',
  cancelled: 'Отменено',
};

const filters: { value: BookingFilter; label: string }[] = [
  { value: 'all', label: 'Все' },
  { value: 'pending', label: 'Ожидают' },
  { value: 'confirmed', label: 'Подтверждены' },
  { value: 'active', label: 'Активные' },
  { value: 'completed', label: 'Завершённые' },
  { value: 'cancelled', label: 'Отменённые' },
];

const formatDate = (value: string | null) => {
  if (!value) return 'Не указано';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Некорректная дата';
  }

  return date.toLocaleString('ru-RU');
};

export default function AdminBookings({
  onBack,
}: AdminBookingsProps) {
  const [bookings, setBookings] = useState<AdminBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedFilter, setSelectedFilter] =
    useState<BookingFilter>('all');
  const [reloadKey, setReloadKey] = useState(0);
  const [updatingBookingId, setUpdatingBookingId] = useState<string | null>(null);

  useEffect(() => {
    let isActive = true;

    const loadBookings = async () => {
      setLoading(true);
      setError(null);

      logDiagnostic(
        'DATABASE',
        'INFO',
        'Администратор запрашивает список бронирований'
      );

      try {
        const { data, error } = await supabase
          .from('bookings')
          .select(`
            id,
            user_id,
            car_id,
            tariff_id,
            status,
            starts_at,
            ends_at,
            created_at,
            car:cars (
              name,
              brand,
              model
            ),
            profile:profiles (
              full_name,
              phone
            ),
            tariff:tariffs (
              name,
              price_per_minute,
              currency
            )
          `)
          .order('created_at', { ascending: false });

        if (!isActive) return;

        if (error) {
          throw error;
        }

        const loadedBookings =
          (data ?? []) as unknown as AdminBooking[];

        setBookings(loadedBookings);

        logDiagnostic(
          'DATABASE',
          loadedBookings.length > 0 ? 'SUCCESS' : 'WARNING',
          'Список бронирований загружен',
          { count: loadedBookings.length }
        );
      } catch (err) {
        if (!isActive) return;

        const message =
          err instanceof Error
            ? err.message
            : 'Неизвестная ошибка';

        setError(message);

        logDiagnostic(
          'DATABASE',
          'ERROR',
          'Не удалось загрузить бронирования',
          { message }
        );
      } finally {
        if (isActive) {
          setLoading(false);
        }
      }
    };

    void loadBookings();

    return () => {
      isActive = false;
    };
  }, [reloadKey]);

  const filteredBookings =
    selectedFilter === 'all'
      ? bookings
      : bookings.filter(
          (booking) => booking.status === selectedFilter
        );

  const getStatusColor = (status: BookingStatus) => {
    switch (status) {
      case 'pending':
        return '#B78626';
      case 'confirmed':
        return '#477FA8';
      case 'active':
        return '#62851B';
      case 'completed':
        return '#43864B';
      case 'cancelled':
        return '#B44338';
      default:
        return '#777777';
    }
  };
  const changeBookingStatus = async (
  booking: AdminBooking,
  newStatus: 'confirmed' | 'cancelled'
) => {
  if (updatingBookingId) return;

  setUpdatingBookingId(booking.id);

  try {
    const { data, error } = await supabase.rpc(
      'admin_update_booking_status',
      {
        p_booking_id: booking.id,
        p_new_status: newStatus,
      }
    );

    if (error) throw error;

    const result = data as {
      action?: string;
      status?: BookingStatus;
      message?: string;
    } | null;

    if (result?.action !== 'updated') {
      logDiagnostic(
        'DATABASE',
        'WARNING',
        'Изменение бронирования не выполнено',
        {
          bookingId: booking.id,
          action: result?.action,
          message: result?.message,
        }
      );

      Alert.alert(
        'Операция не выполнена',
        result?.message ?? 'Не удалось изменить бронирование.'
      );

      setReloadKey((value) => value + 1);
      return;
    }

    setBookings((current) =>
      current.map((item) =>
        item.id === booking.id
          ? {
              ...item,
              status: result.status ?? newStatus,
            }
          : item
      )
    );

    logDiagnostic(
      'DATABASE',
      'SUCCESS',
      newStatus === 'confirmed'
        ? 'Бронирование подтверждено администратором'
        : 'Бронирование отменено администратором',
      {
        bookingId: booking.id,
        carId: booking.car_id,
        status: newStatus,
      }
    );

    Alert.alert(
      newStatus === 'confirmed'
        ? 'Бронирование подтверждено'
        : 'Бронирование отменено',
      result.message ?? 'Статус успешно изменён.'
    );

  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'Неизвестная ошибка';

    logDiagnostic(
      'DATABASE',
      'ERROR',
      'Не удалось изменить статус бронирования',
      {
        bookingId: booking.id,
        message,
      }
    );

    Alert.alert('Ошибка', message);
  } finally {
    setUpdatingBookingId(null);
  }
};

const askBookingStatusChange = (
  booking: AdminBooking,
  newStatus: 'confirmed' | 'cancelled'
) => {
  const isConfirmation = newStatus === 'confirmed';

  const actionLabel = isConfirmation
    ? 'Подтвердить'
    : booking.status === 'pending'
      ? 'Отклонить'
      : 'Отменить';

  Alert.alert(
    isConfirmation
      ? 'Подтвердить бронирование?'
      : 'Отменить бронирование?',
    `${booking.car?.name ?? 'Автомобиль'}\n${
      booking.profile?.full_name ?? 'Пользователь'
    }`,
    [
      {
        text: 'Назад',
        style: 'cancel',
      },
      {
        text: actionLabel,
        style: isConfirmation ? 'default' : 'destructive',
        onPress: () => {
          void changeBookingStatus(booking, newStatus);
        },
      },
    ]
  );
};
  return (
    <View style={styles.container}>
      <View style={styles.toolbar}>
  <View style={styles.toolbarInfo}>
    <Text style={styles.count}>
      Всего заявок: {bookings.length}
    </Text>
    <Text style={styles.subtitle}>
      Управление бронированиями
    </Text>
  </View>

  <View style={styles.toolbarActions}>
   <Pressable
  style={styles.backButton}
  onPress={onBack}
>
  <Text style={styles.backButtonText}>
    ← Назад к автопарку
  </Text>
</Pressable>

    <Pressable
      style={styles.refreshButton}
      onPress={() => setReloadKey((value) => value + 1)}
      disabled={loading}
    >
      <Text style={styles.refreshText}>Обновить</Text>
    </Pressable>
  </View>
</View>

      <ScrollView
  horizontal
  style={styles.filtersScroll}
  showsHorizontalScrollIndicator={false}
  contentContainerStyle={styles.filters}
>
        {filters.map((filter) => (
          <Pressable
            key={filter.value}
            style={[
              styles.filterChip,
              selectedFilter === filter.value &&
                styles.filterChipActive,
            ]}
            onPress={() => setSelectedFilter(filter.value)}
          >
            <Text
              style={[
                styles.filterText,
                selectedFilter === filter.value &&
                  styles.filterTextActive,
              ]}
            >
              {filter.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#A9CB27" />
          <Text style={styles.emptyText}>
            Загружаем бронирования...
          </Text>
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.errorTitle}>
            Ошибка загрузки бронирований
          </Text>

          <Text style={styles.errorText}>{error}</Text>

          <Pressable
            style={styles.refreshButton}
            onPress={() => setReloadKey((value) => value + 1)}
          >
            <Text style={styles.refreshText}>Повторить</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.list}
        >
          {filteredBookings.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyIcon}>📋</Text>

              <Text style={styles.emptyTitle}>
                {bookings.length === 0
                  ? 'Бронирований пока нет'
                  : 'Заявки не найдены'}
              </Text>

              <Text style={styles.emptyText}>
                {bookings.length === 0
                  ? 'Когда пользователи начнут бронировать автомобили, заявки появятся здесь.'
                  : 'Для выбранного статуса пока нет заявок.'}
              </Text>
            </View>
          ) : (
            filteredBookings.map((booking) => (
              <View key={booking.id} style={styles.bookingCard}>
                <View style={styles.cardHeader}>
                  <View style={styles.cardHeaderContent}>
                    <Text style={styles.bookingTitle}>
                      {booking.car
                        ? booking.car.name
                        : 'Автомобиль не найден'}
                    </Text>

                    {booking.car ? (
                      <Text style={styles.carSubtitle}>
                        {booking.car.brand} {booking.car.model}
                      </Text>
                    ) : null}
                  </View>

                  <View
                    style={[
                      styles.statusBadge,
                      {
                        backgroundColor:
                          `${getStatusColor(booking.status)}18`,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        { color: getStatusColor(booking.status) },
                      ]}
                    >
                      {statusLabels[booking.status] ??
                        booking.status}
                    </Text>
                  </View>
                </View>

                <View style={styles.divider} />

                <Text style={styles.sectionLabel}>
                  ПОЛЬЗОВАТЕЛЬ
                </Text>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Имя</Text>
                  <Text style={styles.infoValue}>
                    {booking.profile?.full_name || 'Не указано'}
                  </Text>
                </View>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Телефон</Text>
                  <Text style={styles.infoValue}>
                    {booking.profile?.phone || 'Не указан'}
                  </Text>
                </View>

                <Text style={styles.sectionLabel}>
                  БРОНИРОВАНИЕ
                </Text>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Начало</Text>
                  <Text style={styles.infoValue}>
                    {formatDate(booking.starts_at)}
                  </Text>
                </View>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Окончание</Text>
                  <Text style={styles.infoValue}>
                    {formatDate(booking.ends_at)}
                  </Text>
                </View>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Тариф</Text>
                  <Text style={styles.infoValue}>
                    {booking.tariff
                      ? booking.tariff.name
                      : 'Не выбран'}
                  </Text>
                </View>

                {booking.tariff ? (
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>
                      Цена за минуту
                    </Text>
                    <Text style={styles.price}>
                      {booking.tariff.price_per_minute}{' '}
                      {booking.tariff.currency}/мин
                    </Text>
                  </View>
                ) : null}

                <Text style={styles.createdAt}>
                  Создано: {formatDate(booking.created_at)}
                </Text>
                {booking.status === 'pending' && (
  <View style={styles.bookingActions}>
    <Pressable
      style={styles.confirmButton}
      onPress={() =>
        askBookingStatusChange(booking, 'confirmed')
      }
      disabled={updatingBookingId !== null}
    >
      {updatingBookingId === booking.id ? (
        <ActivityIndicator color="#20251A" />
      ) : (
        <Text style={styles.confirmButtonText}>
          Подтвердить
        </Text>
      )}
    </Pressable>

    <Pressable
      style={styles.cancelBookingButton}
      onPress={() =>
        askBookingStatusChange(booking, 'cancelled')
      }
      disabled={updatingBookingId !== null}
    >
      <Text style={styles.cancelBookingText}>
        Отклонить
      </Text>
    </Pressable>
  </View>
)}

{booking.status === 'confirmed' && (
  <Pressable
    style={styles.cancelBookingButton}
    onPress={() =>
      askBookingStatusChange(booking, 'cancelled')
    }
    disabled={updatingBookingId !== null}
  >
    {updatingBookingId === booking.id ? (
      <ActivityIndicator color="#B44338" />
    ) : (
      <Text style={styles.cancelBookingText}>
        Отменить бронирование
      </Text>
    )}
  </Pressable>
)}
              </View>
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    minHeight: 0,
  },
  toolbar: {
  flexDirection: 'column',
  alignItems: 'stretch',
  gap: 10,
  marginBottom: 15,
},
  count: {
    fontSize: 14,
    fontWeight: '900',
    color: '#30352D',
  },
  subtitle: {
    fontSize: 11,
    color: '#858B82',
    marginTop: 4,
  },
  refreshButton: {
    backgroundColor: '#D9F36C',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 12,
  },
  refreshText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#20251A',
  },
  filtersScroll: {
  flexGrow: 0,
  flexShrink: 0,
  height: 52,
  marginBottom: 10,
},

filters: {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 8,
  paddingRight: 12,
  paddingBottom: 8,
},
 filterChip: {
  backgroundColor: '#FFFFFF',
  paddingHorizontal: 14,
  paddingVertical: 10,
  borderRadius: 11,
  flexShrink: 0,
  alignSelf: 'center',
  minHeight: 38,
  justifyContent: 'center',
},
  filterChipActive: {
    backgroundColor: '#D9F36C',
  },
 filterText: {
  fontSize: 11,
  fontWeight: '700',
  color: '#555D50',
  flexShrink: 0,
},
  filterTextActive: {
    color: '#20251A',
    fontWeight: '900',
  },
  list: {
    paddingBottom: 25,
  },
  bookingCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 18,
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  cardHeaderContent: {
    flex: 1,
  },
  bookingTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#171A17',
  },
  carSubtitle: {
    fontSize: 11,
    color: '#858B82',
    marginTop: 4,
  },
  statusBadge: {
  borderRadius: 9,
  paddingHorizontal: 9,
  paddingVertical: 7,
  flexShrink: 0,
  maxWidth: '48%',
  alignItems: 'center',
},
 statusText: {
  fontSize: 10,
  fontWeight: '900',
  textAlign: 'center',
  flexShrink: 1,
},
  divider: {
    height: 1,
    backgroundColor: '#F0F1EE',
    marginVertical: 14,
  },
  sectionLabel: {
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
    color: '#858B82',
    marginTop: 8,
    marginBottom: 10,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 10,
  },
  infoLabel: {
    fontSize: 11,
    color: '#858B82',
    flex: 1,
  },
  infoValue: {
    fontSize: 11,
    fontWeight: '700',
    color: '#30352D',
    textAlign: 'right',
    flex: 1.5,
  },
  price: {
    fontSize: 12,
    fontWeight: '900',
    color: '#657E16',
  },
  createdAt: {
    fontSize: 10,
    color: '#999999',
    marginTop: 5,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 28,
    alignItems: 'center',
    marginTop: 15,
  },
  emptyIcon: {
    fontSize: 34,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#30352D',
    textAlign: 'center',
  },
  emptyText: {
    fontSize: 12,
    color: '#858B82',
    textAlign: 'center',
    marginTop: 9,
    lineHeight: 19,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#B44338',
    textAlign: 'center',
  },
  errorText: {
    fontSize: 12,
    color: '#858B82',
    marginTop: 10,
    marginBottom: 15,
    textAlign: 'center',
  },
  toolbarInfo: {
  flex: 1,
},

toolbarActions: {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  width: '100%',
},

backButton: {
  backgroundColor: '#F1F3EF',
  paddingHorizontal: 14,
  paddingVertical: 10,
  borderRadius: 12,
},
backButtonText: {
  fontSize: 12,
  fontWeight: '800',
  color: '#555D50',
},
bookingActions: {
  flexDirection: 'row',
  gap: 9,
  marginTop: 16,
},

confirmButton: {
  flex: 1,
  backgroundColor: '#D9F36C',
  paddingVertical: 13,
  borderRadius: 12,
  alignItems: 'center',
  justifyContent: 'center',
},

confirmButtonText: {
  fontSize: 12,
  fontWeight: '900',
  color: '#20251A',
},

cancelBookingButton: {
  flex: 1,
  backgroundColor: '#FFF0EE',
  paddingVertical: 13,
  borderRadius: 12,
  alignItems: 'center',
  justifyContent: 'center',
  marginTop: 10,
},

cancelBookingText: {
  fontSize: 12,
  fontWeight: '800',
  color: '#B44338',
},
});