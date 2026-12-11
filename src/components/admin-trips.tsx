
import { useCallback, useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native';

import { logDiagnostic } from '../lib/diagnostics';
import { supabase } from '../lib/supabase';

type AdminTrip = {
  id: string;
  booking_id: string;
  user_id: string;
  car_id: string;
  started_at: string | null;
  ended_at: string | null;
  total_price: number | string | null;
  price_per_minute: number | string | null;
  currency: string | null;
  created_at: string;
  cars: {
    name: string;
  } | null;
  profiles: {
    full_name: string | null;
    phone: string | null;
  } | null;
};

type AdminTripsProps = {
  onBack: () => void;
};

type TripFilter = 'all' | 'active' | 'completed';

const tripFilters: { value: TripFilter; label: string }[] = [
  { value: 'all', label: 'Все поездки' },
  { value: 'active', label: 'Активные' },
  { value: 'completed', label: 'Завершённые' },
];

export default function AdminTrips({ onBack }: AdminTripsProps) {
  const [trips, setTrips] = useState<AdminTrip[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedFilter, setSelectedFilter] = useState<TripFilter>('all');
  const [error, setError] = useState<string | null>(null);

  const loadTrips = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const { data, error } = await supabase
        .from('trips')
        .select(`
          id,
          booking_id,
          user_id,
          car_id,
          started_at,
          ended_at,
          total_price,
          price_per_minute,
          currency,
          created_at,
          cars ( name ),
          profiles ( full_name, phone )
        `)
        .order('created_at', { ascending: false });

      if (error) {
        throw error;
      }

      setTrips((data ?? []) as unknown as AdminTrip[]);

      logDiagnostic(
        'DATABASE',
        'SUCCESS',
        'История поездок загружена',
        { count: data?.length ?? 0 }
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Неизвестная ошибка';

      setError(message);
      setTrips([]);

      logDiagnostic(
        'DATABASE',
        'ERROR',
        'Не удалось загрузить поездки',
        { message }
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTrips();
  }, [loadTrips]);

  const activeTrips = trips.filter((trip) => !trip.ended_at);
  const completedTrips = trips.filter((trip) => !!trip.ended_at);

  const filteredTrips =
  selectedFilter === 'all'
    ? trips
    : selectedFilter === 'active'
    ? activeTrips
    : completedTrips;

  const totalRevenue = completedTrips.reduce(
    (sum, trip) => sum + Number(trip.total_price ?? 0),
    0
  );

  const carPopularity = trips.reduce<
  { car_id: string; car_name: string; trips_count: number }[]
>((result, trip) => {
  const existing = result.find(
    (item) => item.car_id === trip.car_id
  );

  if (existing) {
    existing.trips_count += 1;
  } else {
    result.push({
      car_id: trip.car_id,
      car_name: trip.cars?.name ?? 'Неизвестный автомобиль',
      trips_count: 1,
    });
  }

  return result;
}, []).sort((a, b) => b.trips_count - a.trips_count);

  const formatDate = (value: string | null) => {
    if (!value) return '—';

    return new Date(value).toLocaleString('ru-RU');
  };

  const formatDuration = (trip: AdminTrip) => {
    if (!trip.started_at) return 'Не начата';

    const start = new Date(trip.started_at).getTime();
    const end = trip.ended_at
      ? new Date(trip.ended_at).getTime()
      : Date.now();

    const seconds = Math.max(0, Math.floor((end - start) / 1000));
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;

    return `${minutes} мин ${remainingSeconds} сек`;
  };

  return (
    <View style={styles.container}>
      <View style={styles.toolbar}>
        <Pressable style={styles.backButton} onPress={onBack}>
  <Text style={styles.backText}>← Назад к автопарку</Text>
</Pressable>

        <Pressable
          style={styles.refreshButton}
          onPress={loadTrips}
          disabled={loading}
        >
          <Text style={styles.refreshText}>Обновить</Text>
        </Pressable>
      </View>

<ScrollView
  horizontal
  showsHorizontalScrollIndicator={false}
  style={styles.filterScroll}
  contentContainerStyle={styles.filters}
>
  {tripFilters.map((filter) => (
    <Pressable
      key={filter.value}
      style={[
        styles.filterChip,
        selectedFilter === filter.value && styles.filterChipActive,
      ]}
      onPress={() => setSelectedFilter(filter.value)}
    >
      <Text
        style={[
          styles.filterText,
          selectedFilter === filter.value && styles.filterTextActive,
        ]}
      >
        {filter.label}
      </Text>
    </Pressable>
  ))}
</ScrollView>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{trips.length}</Text>
            <Text style={styles.statLabel}>Всего поездок</Text>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statValue}>{activeTrips.length}</Text>
            <Text style={styles.statLabel}>Активных</Text>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statValue}>
              {totalRevenue.toFixed(2)} BYN
            </Text>
            <Text style={styles.statLabel}>Выручка</Text>
          </View>
        </View>

<View style={styles.popularitySection}>
  <Text style={styles.sectionTitle}>
    Популярность автомобилей
  </Text>

  {carPopularity.length === 0 ? (
    <Text style={styles.emptyPopularity}>
      Пока нет данных о поездках
    </Text>
  ) : (
    carPopularity.map((car, index) => {
      const maxTrips = Math.max(
        ...carPopularity.map((item) => item.trips_count)
      );

      return (
        <View key={car.car_id} style={styles.popularityRow}>
          <View style={styles.popularityInfo}>
            <Text style={styles.popularityName}>
              {index + 1}. {car.car_name}
            </Text>
            <Text style={styles.popularityCount}>
              {car.trips_count} поездок
            </Text>
          </View>

          <View style={styles.popularityBarBackground}>
            <View
              style={[
                styles.popularityBar,
                {
                  width: `${(car.trips_count / maxTrips) * 100}%`,
                },
              ]}
            />
          </View>
        </View>
      );
    })
  )}
</View>

        <Text style={styles.tripssectionTitle}>Список поездок</Text>

        {loading ? (
          <ActivityIndicator
            size="large"
            color="#2563EB"
            style={styles.loader}
          />
        ) : error ? (
          <View style={styles.messageCard}>
            <Text style={styles.errorText}>
              Не удалось загрузить поездки
            </Text>
            <Text style={styles.messageText}>{error}</Text>
            <Pressable style={styles.retryButton} onPress={loadTrips}>
              <Text style={styles.retryText}>Повторить</Text>
            </Pressable>
          </View>
        ) : trips.length === 0 ? (
          <View style={styles.messageCard}>
            <Text style={styles.messageText}>
              Поездок пока нет.
            </Text>
          </View>
        ) : (
          filteredTrips.map((trip) => {
            const isActive = !trip.ended_at;

            return (
              <View key={trip.id} style={styles.tripCard}>
                <View style={styles.tripHeader}>
                  <Text style={styles.carName}>
                    {trip.cars?.name ?? 'Автомобиль не найден'}
                  </Text>

                  <Text
                    style={[
                      styles.status,
                      isActive ? styles.activeStatus : styles.completedStatus,
                    ]}
                  >
                    {isActive ? 'Активна' : 'Завершена'}
                  </Text>
                </View>

                <Text style={styles.userName}>
                  {trip.profiles?.full_name || 'Имя не указано'}
                </Text>

                {trip.profiles?.phone ? (
                  <Text style={styles.detail}>
                    Телефон: {trip.profiles.phone}
                  </Text>
                ) : null}

                <View style={styles.divider} />

                <Text style={styles.detail}>
                  Начало: {formatDate(trip.started_at)}
                </Text>

                <Text style={styles.detail}>
                  Окончание: {formatDate(trip.ended_at)}
                </Text>

                <Text style={styles.detail}>
                  Длительность: {formatDuration(trip)}
                </Text>

                <Text style={styles.detail}>
                  Тариф: {Number(trip.price_per_minute ?? 0).toFixed(2)} BYN/мин
                </Text>

                <Text style={styles.price}>
                  Стоимость: {Number(trip.total_price ?? 0).toFixed(2)}{' '}
                  {trip.currency ?? 'BYN'}
                </Text>
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    minHeight: 300,
  },
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  backButton: {
  paddingVertical: 10,
  paddingHorizontal: 14,
  backgroundColor: '#F1F3EF',
  borderRadius: 12,
},
backText: {
  color: '#555D50',
  fontSize: 12,
  fontWeight: '800',
},
refreshButton: {
  paddingVertical: 10,
  paddingHorizontal: 14,
  backgroundColor: '#D9F36C',
  borderRadius: 12,
},
refreshText: {
  color: '#20251A',
  fontSize: 12,
  fontWeight: '800',
},
  content: {
    paddingBottom: 30,
  },
  statsContainer: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 22,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    padding: 12,
  },
  statValue: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
  },
  statLabel: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 5,
  },
  tripssectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 12,
  },
  loader: {
    marginTop: 30,
  },
  messageCard: {
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 18,
    alignItems: 'center',
  },
  messageText: {
    color: '#6B7280',
    textAlign: 'center',
  },
  errorText: {
    color: '#DC2626',
    fontWeight: '700',
    marginBottom: 8,
  },
  retryButton: {
  marginTop: 14,
  backgroundColor: '#D9F36C',
  paddingHorizontal: 18,
  paddingVertical: 10,
  borderRadius: 12,
},
 retryText: {
  color: '#20251A',
  fontWeight: '800',
},
  tripCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
  },
  tripHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  carName: {
    flex: 1,
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
  },
  status: {
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    overflow: 'hidden',
  },
  activeStatus: {
    color: '#166534',
    backgroundColor: '#DCFCE7',
  },
  completedStatus: {
  color: '#555D50',
  backgroundColor: '#F1F3EF',
},
  userName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#374151',
    marginTop: 12,
  },
  detail: {
    color: '#6B7280',
    fontSize: 13,
    marginTop: 7,
  },
  divider: {
    height: 1,
    backgroundColor: '#E5E7EB',
    marginVertical: 12,
  },
  price: {
    color: '#111827',
    fontSize: 16,
    fontWeight: '700',
    marginTop: 12,
  },
  filterScroll: {
  height: 48,
  flexGrow: 0,
  marginBottom: 16,
},

filters: {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 8,
  paddingHorizontal: 16,
},

filterChip: {
  height: 40,
  minWidth: 100,
  paddingHorizontal: 16,
  alignItems: 'center',
  justifyContent: 'center',
  borderRadius: 20,
  backgroundColor: '#F1F5F9',
  borderWidth: 1,
  borderColor: '#E2E8F0',
},

filterChipActive: {
  backgroundColor: '#D9F36C',
  borderColor: '#D9F36C',
},

filterText: {
  color: '#475569',
  fontSize: 13,
  lineHeight: 18,
  fontWeight: '600',
},

filterTextActive: {
  color: '#20251A',
},

popularitySection: {
  backgroundColor: '#FFFFFF',
  borderRadius: 16,
  padding: 16,
  marginHorizontal: 16,
  marginBottom: 16,
},

sectionTitle: {
  fontSize: 16,
  fontWeight: '700',
  color: '#1E293B',
  marginBottom: 16,
},

emptyPopularity: {
  fontSize: 13,
  color: '#64748B',
},

popularityRow: {
  marginBottom: 14,
},

popularityInfo: {
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: 8,
},

popularityName: {
  fontSize: 14,
  fontWeight: '600',
  color: '#334155',
  flex: 1,
},

popularityCount: {
  fontSize: 12,
  color: '#64748B',
  marginLeft: 8,
},

popularityBarBackground: {
  height: 8,
  backgroundColor: '#E2E8F0',
  borderRadius: 10,
  overflow: 'hidden',
},

popularityBar: {
  height: 8,
  backgroundColor: '#A9CB27',
  borderRadius: 10,
},
});
