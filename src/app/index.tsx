import * as Location from 'expo-location';
import { Marker, YandexMapView } from 'expo-yandex-mapkit';
import { useEffect, useState } from 'react';
import {
  Alert,
  AppState,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View
} from 'react-native';
import DiagnosticsModal from '../components/diagnostics-modal';
import ProfileModal from '../components/profile-modal';
import { useAuth } from '../context/AuthContext';
import { logDiagnostic } from '../lib/diagnostics';
import { supabase } from '../lib/supabase';
type Car = {
  id: string;
  name: string;
  category: string;
  price: string;
  battery: string;
  distance: string;
  emoji: string;
  latitude: number;
  longitude: number;
};

type DatabaseCar = {
  id: string;
  name: string;
  category: string;
  fuel_type: string;
  price_per_minute: number | string;
  latitude: number;
  longitude: number;
};

type UserBooking = {
  id: string;
  car_id: string;
  trip_id?: string;
  status: 'pending' | 'confirmed' | 'active';
  car_name: string;
  category: string;
  fuel_type: string;
  price_per_minute: number;
};

export default function HomeScreen() {
  const { user, loading: authLoading } = useAuth();
  const [carsSyncVersion, setCarsSyncVersion] = useState(0);
console.log('HOME AUTH CHECK:', {
  hasUser: Boolean(user),
  authLoading,
});
  const [cars, setCars] = useState<Car[]>([]);
  const [selectedCar, setSelectedCar] = useState<Car | null>(null);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [currentBooking, setCurrentBooking] = useState<UserBooking | null>(null);
  const [currentBookingLoading, setCurrentBookingLoading] = useState(false);
  const [profileVisible, setProfileVisible] = useState(false);
  const [diagnosticsVisible, setDiagnosticsVisible] = useState(false);
  const [loadingCars, setLoadingCars] = useState(true);
  const [tripLoading, setTripLoading] = useState(false);
  const [carsError, setCarsError] = useState<string | null>(null);

useEffect(() => {
  let isActive = true;

  const loadCars = async () => {
    logDiagnostic(
  'DATABASE',
  'INFO',
  'Начинаем загрузку доступных автомобилей'
);
    const { data, error } = await supabase
      .from('cars')
      .select('id, name, category, fuel_type, price_per_minute, latitude, longitude')
      .eq('status', 'available');
console.log('DRIVEGO SUPABASE:', {
  count: data?.length ?? null,
  cars: data?.map(car => car.name) ?? null,
  error: error
    ? {
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint,
      }
    : null,
});
    if (!isActive) return;

    if (error) {
  logDiagnostic(
    'DATABASE',
    'ERROR',
    'Не удалось загрузить автомобили',
    {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    }
  );

  setCarsError(error.message);
  setLoadingCars(false);
  return;
}

    const loadedCars: Car[] = (data ?? []).map((car: DatabaseCar) => ({
      id: car.id,
      name: car.name,
      category: car.category,
      price: `${Number(car.price_per_minute)} Br/мин`,
      battery: car.fuel_type,
      distance: '—',
      emoji: car.name.toLowerCase().includes('tesla')
        ? '🚙'
        : car.name.toLowerCase().includes('kia')
          ? '🚘'
          : '🚗',
      latitude: Number(car.latitude),
      longitude: Number(car.longitude),
    }));
if (loadedCars.length > 0) {
  logDiagnostic(
    'DATABASE',
    'SUCCESS',
    'Автомобили успешно загружены',
    {
      count: loadedCars.length,
      cars: loadedCars.map((car) => car.name),
    }
  );
} else {
  logDiagnostic(
    'DATABASE',
    'WARNING',
    'База данных не вернула доступных автомобилей',
    { count: 0 }
  );
}
    setCars(loadedCars);
    if (loadedCars.length > 0) {
  logDiagnostic(
    'MAP',
    'SUCCESS',
    'Данные маркеров подготовлены',
    {
      count: loadedCars.length,
      cars: loadedCars.map((car) => ({
        id: car.id,
        name: car.name,
        latitude: car.latitude,
        longitude: car.longitude,
      })),
    }
  );
} else {
  logDiagnostic(
    'MAP',
    'WARNING',
    'Нет автомобилей для отображения на карте'
  );
}
    setSelectedCar(loadedCars.length > 0 ? loadedCars[0] : null);
    setLoadingCars(false);
  };

  loadCars();

  return () => {
    isActive = false;
  };
}, [carsSyncVersion]);

useEffect(() => {
  let isActive = true;

  const loadCurrentBooking = async () => {
    if (authLoading) return;

    if (!user) {
      setCurrentBooking(null);
      return;
    }

    setCurrentBookingLoading(true);

    try {
      const { data: bookings, error: bookingError } =
        await supabase
          .from('bookings')
          .select('id, car_id, status, created_at')
          .eq('user_id', user.id)
          .in('status', ['pending', 'confirmed', 'active'])
          .order('created_at', { ascending: false });

      if (bookingError) throw bookingError;

      if (!isActive) return;

      if (!bookings || bookings.length === 0) {
        setCurrentBooking(null);
        return;
      }

      // Приоритет: активная поездка, затем подтверждённая бронь.
      const booking =
        bookings.find((item) => item.status === 'active') ??
        bookings.find((item) => item.status === 'confirmed') ??
        bookings[0];

      const { data: car, error: carError } = await supabase
        .from('cars')
        .select('id, name, category, fuel_type, price_per_minute')
        .eq('id', booking.car_id)
        .maybeSingle();

      if (carError) throw carError;

      if (!isActive) return;

      if (!car) {
        setCurrentBooking(null);
        return;
      }

      let tripId: string | undefined;

if (booking.status === 'active') {
  const { data: trip, error: tripError } = await supabase
    .from('trips')
    .select('id')
    .eq('booking_id', booking.id)
    .is('ended_at', null)
    .maybeSingle();

  if (tripError) throw tripError;

  if (!trip) {
    throw new Error(
      'Для активного бронирования не найдена активная поездка.'
    );
  }

  tripId = trip.id;
}

if (!isActive) return;

setCurrentBooking({
  id: booking.id,
  car_id: booking.car_id,
  trip_id: tripId,
  status: booking.status as UserBooking['status'],
  car_name: car.name,
  category: car.category,
  fuel_type: car.fuel_type,
  price_per_minute: Number(car.price_per_minute),
});

      logDiagnostic(
        'DATABASE',
        'SUCCESS',
        'Текущее бронирование пользователя загружено',
        {
          bookingId: booking.id,
          status: booking.status,
          carName: car.name,
        }
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Неизвестная ошибка';

      logDiagnostic(
        'DATABASE',
        'ERROR',
        'Не удалось загрузить текущее бронирование',
        { message }
      );
    } finally {
      if (isActive) {
        setCurrentBookingLoading(false);
      }
    }
  };

  void loadCurrentBooking();

  return () => {
    isActive = false;
  };
}, [user?.id, authLoading]);

useEffect(() => {
  let isActive = true;

  logDiagnostic(
    'MAP',
    'INFO',
    'Подключаем синхронизацию автопарка'
  );

  const carsChannel = supabase
    .channel('cars:map', {
      config: {
        private: false,
      },
    })
    .on(
      'broadcast',
      { event: 'cars_changed' },
      () => {
        if (!isActive) return;

        logDiagnostic(
          'MAP',
          'INFO',
          'Получено уведомление об изменении автопарка'
        );

        setCarsSyncVersion((value) => value + 1);
      }
    )
    .subscribe((status, err) => {
      if (!isActive) return;

      if (status === 'SUBSCRIBED') {
        logDiagnostic(
          'MAP',
          'SUCCESS',
          'Realtime-синхронизация автопарка подключена'
        );

        // Повторно загружаем машины после подключения,
        // чтобы не пропустить изменения во время соединения.
        setCarsSyncVersion((value) => value + 1);
      } else if (
        status === 'CHANNEL_ERROR' ||
        status === 'TIMED_OUT'
      ) {
        logDiagnostic(
          'MAP',
          'ERROR',
          'Ошибка подключения Realtime',
          {
            status,
            message: err?.message ?? null,
          }
        );
      }
    });

  // Обновляем автопарк при возвращении приложения
  // из фонового режима.
  const appStateSubscription = AppState.addEventListener(
    'change',
    (nextState) => {
      if (nextState === 'active' && isActive) {
        logDiagnostic(
          'MAP',
          'INFO',
          'Приложение активно: обновляем автопарк'
        );

        setCarsSyncVersion((value) => value + 1);
      }
    }
  );

  return () => {
    isActive = false;

    appStateSubscription.remove();

    void supabase.removeChannel(carsChannel);
  };
}, []);
  const [cameraPosition, setCameraPosition] = useState({
  latitude: 53.9006,
  longitude: 27.5590,
  zoom: 13,

});
const centerOnUser = async () => {
  logDiagnostic(
    'LOCATION',
    'INFO',
    'Запрошено определение местоположения'
  );

  try {
    const { status } =
      await Location.requestForegroundPermissionsAsync();

    if (status !== 'granted') {
      logDiagnostic(
        'LOCATION',
        'WARNING',
        'Пользователь не предоставил доступ к геолокации',
        { permissionStatus: status }
      );

      Alert.alert(
        'Нет доступа к геолокации',
        'Разреши DriveGo использовать местоположение в настройках телефона.'
      );
      return;
    }

    logDiagnostic(
      'LOCATION',
      'SUCCESS',
      'Доступ к геолокации разрешён'
    );

    const location = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });

    setCameraPosition({
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
      zoom: 16,
    });

    logDiagnostic(
      'LOCATION',
      'SUCCESS',
      'Местоположение успешно получено',
      {
        accuracy: location.coords.accuracy,
      }
    );
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : 'Неизвестная ошибка';

    logDiagnostic(
      'LOCATION',
      'ERROR',
      'Не удалось определить местоположение',
      { message: errorMessage }
    );

    Alert.alert(
      'Ошибка геолокации',
      'Не удалось определить твоё местоположение. Попробуй ещё раз.'
    );
  }
};
const handleBookCar = async () => {
  if (!selectedCar || bookingLoading) return;

  // Проверяем авторизацию
  if (authLoading) {
    Alert.alert(
      'Подождите',
      'Проверяем авторизацию пользователя.'
    );
    return;
  }

  if (!user) {
    Alert.alert(
      'Требуется авторизация',
      'Для бронирования автомобиля необходимо войти в аккаунт.',
      [
        {
          text: 'Отмена',
          style: 'cancel',
        },
        {
          text: 'Войти',
          onPress: () => setProfileVisible(true),
        },
      ]
    );
    return;
  }

  const car = selectedCar;

  setBookingLoading(true);

  logDiagnostic(
    'DATABASE',
    'INFO',
    'Пользователь отправляет заявку на бронирование',
    {
      carId: car.id,
      carName: car.name,
    }
  );

  try {
    const { data, error } = await supabase.rpc(
      'create_booking',
      {
        p_car_id: car.id,
      }
    );

    if (error) {
      throw error;
    }

    const result = data as {
      action?: string;
      booking_id?: string;
      message?: string;
    } | null;

    if (result?.action !== 'created') {
      logDiagnostic(
        'DATABASE',
        'WARNING',
        'Бронирование не создано',
        {
          carId: car.id,
          action: result?.action,
        }
      );

      Alert.alert(
        'Не удалось забронировать',
        result?.message ?? 'Автомобиль сейчас недоступен.'
      );

      return;
    }

    // Убираем зарезервированный автомобиль с главной карты
    const remainingCars = cars.filter(
      (item) => item.id !== car.id
    );

    setCars(remainingCars);
    setSelectedCar(remainingCars[0] ?? null);

    logDiagnostic(
      'DATABASE',
      'SUCCESS',
      'Заявка на бронирование успешно создана',
      {
        bookingId: result.booking_id,
        carId: car.id,
        carName: car.name,
      }
    );

    Alert.alert(
      'Заявка отправлена!',
      `Ты отправил заявку на бронирование автомобиля ${car.name}. Ожидай подтверждения.`
    );

  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Неизвестная ошибка';

    logDiagnostic(
      'DATABASE',
      'ERROR',
      'Ошибка создания бронирования',
      {
        carId: car.id,
        message,
      }
    );

    Alert.alert(
      'Ошибка бронирования',
      message
    );
  } finally {
    setBookingLoading(false);
  }
};

const handleStartTrip = async () => {
  if (!currentBooking || tripLoading) return;

  if (!user || authLoading) {
    Alert.alert('Ошибка', 'Необходимо войти в аккаунт.');
    return;
  }

  Alert.alert(
    'Начать поездку?',
    `Ты собираешься начать поездку на автомобиле ${currentBooking.car_name}.`,
    [
      {
        text: 'Отмена',
        style: 'cancel',
      },
      {
        text: 'Начать',
        onPress: async () => {
          setTripLoading(true);

          try {
            const { data, error } = await supabase.rpc('start_trip', {
              p_booking_id: currentBooking.id,
              p_start_latitude: null,
              p_start_longitude: null,
            });

            if (error) throw error;

            const result = data as {
              action?: string;
              trip_id?: string;
              status?: string;
              price_per_minute?: number;
              currency?: string;
            };

            if (result?.action !== 'started') {
  throw new Error('Не удалось начать поездку.');
}

if (!result.trip_id) {
  throw new Error('Сервер не вернул ID начатой поездки.');
}

setCurrentBooking({
  ...currentBooking,
  trip_id: result.trip_id,
  status: 'active',
});

            logDiagnostic(
              'DATABASE',
              'SUCCESS',
              'Поездка успешно начата',
              {
                tripId: result.trip_id,
                bookingId: currentBooking.id,
                carName: currentBooking.car_name,
              }
            );

            Alert.alert(
              'Поездка началась!',
              `Ты начал поездку на ${currentBooking.car_name}.`
            );

            setCarsSyncVersion((value) => value + 1);
          } catch (error) {
            const message =
              error instanceof Error
                ? error.message
                : 'Неизвестная ошибка';

            logDiagnostic(
              'DATABASE',
              'ERROR',
              'Не удалось начать поездку',
              { message }
            );

            Alert.alert('Ошибка запуска поездки', message);
          } finally {
            setTripLoading(false);
          }
        },
      },
    ]
  );
};


const handleEndTrip = async () => {
  if (
    !currentBooking ||
    currentBooking.status !== 'active' ||
    !currentBooking.trip_id ||
    tripLoading
  ) {
    return;
  }

  if (!user || authLoading) {
    Alert.alert('Ошибка', 'Необходимо войти в аккаунт.');
    return;
  }

  Alert.alert(
    'Завершить поездку?',
    'Ты действительно хочешь завершить аренду автомобиля?',
    [
      {
        text: 'Продолжить поездку',
        style: 'cancel',
      },
      {
        text: 'Завершить',
        style: 'destructive',
        onPress: async () => {
          setTripLoading(true);

          try {
            const { data, error } = await supabase.rpc('end_trip', {
              p_trip_id: currentBooking.trip_id,
            });

            if (error) throw error;

            const result = data as {
              action?: string;
              trip_id?: string;
              duration_seconds?: number;
              billed_minutes?: number;
              total_price?: number;
              currency?: string;
            };

            if (result?.action !== 'completed') {
              throw new Error('Не удалось завершить поездку.');
            }

           const durationSeconds = Math.floor(result.duration_seconds ?? 0);
const minutes = Math.floor(durationSeconds / 60);
const seconds = durationSeconds % 60;
            const totalPrice = Number(result.total_price ?? 0);
            const currency = result.currency ?? 'BYN';

            logDiagnostic(
              'DATABASE',
              'SUCCESS',
              'Поездка успешно завершена',
              {
                tripId: result.trip_id,
                durationSeconds,
                billedMinutes: result.billed_minutes,
                totalPrice,
                currency,
              }
            );

            setCurrentBooking(null);
            setCarsSyncVersion((value) => value + 1);

            Alert.alert(
              'Поездка завершена!',
              `Продолжительность: ${minutes} мин. ${seconds} сек.\n` +
              `Оплачено минут: ${result.billed_minutes ?? 0}\n` +
              `Итоговая стоимость: ${totalPrice.toFixed(2)} ${currency}`
            );
          } catch (error) {
            const message =
              error instanceof Error
                ? error.message
                : 'Неизвестная ошибка';

            logDiagnostic(
              'DATABASE',
              'ERROR',
              'Не удалось завершить поездку',
              { message }
            );

            Alert.alert('Ошибка завершения поездки', message);
          } finally {
            setTripLoading(false);
          }
        },
      },
    ]
  );
};


  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <DiagnosticsModal
  visible={diagnosticsVisible}
  onClose={() => setDiagnosticsVisible(false)}
/>
       <ProfileModal
  visible={profileVisible}
  onClose={() => setProfileVisible(false)}
  user={user}
  authLoading={authLoading}
/>  
      {/* HEADER */}
      <View style={styles.header}>
        <View>
          <Text style={styles.logo}>
            DRIVE<Text style={styles.logoAccent}>GO</Text>
          </Text>
          <Text style={styles.subtitle}>
            Твоя свобода передвижения
          </Text>
        </View>

        <View style={styles.headerActions}>
  <Pressable
    style={styles.profileButton}
    onPress={() => setDiagnosticsVisible(true)}
  >
    <Text style={styles.profileIcon}>🛠️</Text>
  </Pressable>

  <Pressable
    style={styles.profileButton}
    onPress={() => setProfileVisible(true)}
  >
    <Text style={styles.profileIcon}>👤</Text>
  </Pressable>
</View>
      </View>

      {/* SEARCH */}
      <Pressable style={styles.search}>
        <Text style={styles.searchIcon}>⌕</Text>
        <Text style={styles.searchText}>
          Куда сегодня отправимся?
        </Text>
      </Pressable>

      
{/* MAP */}
<View style={styles.map}>
  <YandexMapView
    style={StyleSheet.absoluteFill}
    cameraPosition={cameraPosition}
      onMapReady={() => {
    logDiagnostic(
      'MAP',
      'SUCCESS',
      'Яндекс Карта инициализирована'
    );
  }}
  onMapLoaded={({ nativeEvent }) => {
    logDiagnostic(
      'MAP',
      'SUCCESS',
      'Карта завершила первоначальную загрузку',
      nativeEvent
    );
  }}
    showUserPosition={true}
    scrollGesturesEnabled={true}
    zoomGesturesEnabled={true}
    rotateGesturesEnabled={true}
    tiltGesturesEnabled={true}
  >
    {cars.map((car) => (
      <Marker
        key={car.id}
        identifier={String(car.id)}
        point={{
          latitude: car.latitude,
          longitude: car.longitude,
        }}
        anchor={{ x: 0.5, y: 0.5 }}
        onPress={() => {
  setSelectedCar(car);

  logDiagnostic(
    'MAP',
    'INFO',
    'Пользователь выбрал автомобиль на карте',
    {
      id: car.id,
      name: car.name,
    }
  );
}}
      >
        <View
          style={[
            styles.carMarker,
            selectedCar?.id === car.id && styles.activeMarker,
          ]}
        >
          <Text style={styles.carEmoji}>
            {car.emoji}
          </Text>
        </View>
      </Marker>
    ))}
  </YandexMapView>
  <Pressable
  style={styles.locationButton}
  onPress={centerOnUser}
>
  <Text style={styles.locationIcon}>⌖</Text>
</Pressable>
  <View style={styles.mapLabel}>
    <Text style={styles.mapLabelText}>
      ДОСТУПНЫЕ АВТОМОБИЛИ
    </Text>
  </View>
</View>


      {/* CAR DETAILS */}
      <View style={styles.bottomCard}>
        <View style={styles.cardHandle} />

                <View style={styles.cardHeader}>
          <View>
            <Text style={styles.cardTitle}>
              {currentBooking
                ? currentBooking.status === 'active'
                  ? 'Твоя поездка'
                  : currentBooking.status === 'confirmed'
                    ? 'Автомобиль забронирован'
                    : 'Заявка на бронирование'
                : 'Автомобиль рядом'}
            </Text>

            <Text style={styles.cardSubtitle}>
              {currentBooking
                ? 'Информация о твоём автомобиле'
                : 'Выбери машину и отправляйся в путь'}
            </Text>
          </View>

          {!currentBooking && (
            <View style={styles.distanceBadge}>
              <Text style={styles.distanceText}>
                {selectedCar?.distance}
              </Text>
            </View>
          )}
        </View>

        {currentBooking ? (
          <View style={styles.bookingCard}>
            <Text style={styles.bookingCarName}>
              {currentBooking.car_name}
            </Text>

            <Text style={styles.bookingDetails}>
              {currentBooking.category} · {currentBooking.fuel_type}
            </Text>

            <Text style={styles.bookingPrice}>
              {currentBooking.price_per_minute.toFixed(2)} BYN/мин
            </Text>

            {currentBooking.status === 'confirmed' ? (
              <Pressable
                style={[
                  styles.bookButton,
                  tripLoading && { opacity: 0.5 },
                ]}
                onPress={handleStartTrip}
                disabled={tripLoading}
              >
                <Text style={styles.bookButtonText}>
                  {tripLoading
                    ? 'Запускаем поездку...'
                    : 'Начать поездку'}
                </Text>
              </Pressable>
            
            ) : currentBooking.status === 'active' ? (
              <>
                <View style={styles.bookingStatus}>
                  <Text style={styles.bookingStatusText}>
                    Поездка активна
                  </Text>
                </View>

                <Pressable
                  style={[
                    styles.bookButton,
                    (tripLoading || !currentBooking.trip_id) && {
                      opacity: 0.5,
                    },
                  ]}
                  onPress={handleEndTrip}
                  disabled={tripLoading || !currentBooking.trip_id}
                >
                  <Text style={styles.bookButtonText}>
                    {tripLoading
                      ? 'Завершаем поездку...'
                      : 'Завершить поездку'}
                  </Text>
                </Pressable>
              </>
            ) : (
              <View style={styles.bookingStatus}>
                <Text style={styles.bookingStatusText}>
                  Ожидай подтверждения администратора
                </Text>
              </View>
            )}

          </View>
        ) : (
          <>
            <View style={styles.carInfo}>
              <View style={styles.carImage}>
                <Text style={styles.carImageEmoji}>
                  {selectedCar?.emoji}
                </Text>
              </View>

              <View style={styles.carDescription}>
                <Text style={styles.carName}>
                  {selectedCar?.name}
                </Text>

                <Text style={styles.carCategory}>
                  {selectedCar?.category} · {selectedCar?.battery}
                </Text>

                <Text style={styles.carPrice}>
                  {selectedCar?.price}
                </Text>
              </View>
            </View>

            <Pressable
              style={[
                styles.bookButton,
                (!selectedCar || bookingLoading) && {
                  opacity: 0.5,
                },
              ]}
              onPress={handleBookCar}
              disabled={!selectedCar || bookingLoading}
            >
              <Text style={styles.bookButtonText}>
                {bookingLoading
                  ? 'Отправляем заявку...'
                  : selectedCar
                    ? 'Забронировать автомобиль'
                    : 'Нет доступных автомобилей'}
              </Text>
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F8F7',
  },
  header: {
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 15,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  logo: {
    fontSize: 27,
    fontWeight: '900',
    letterSpacing: -1.5,
    color: '#171A17',
  },
  logoAccent: {
    color: '#C6E832',
  },
  subtitle: {
    fontSize: 11,
    color: '#888D87',
    marginTop: 2,
  },
  profileButton: {
    width: 43,
    height: 43,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileIcon: {
    fontSize: 20,
  },
  search: {
    height: 52,
    marginHorizontal: 20,
    marginBottom: 13,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 10,
  },
  searchIcon: {
    fontSize: 25,
    color: '#777',
  },
  searchText: {
    color: '#999',
    fontSize: 14,
  },
  map: {
    flex: 1,
    backgroundColor: '#E9EEE8',
    overflow: 'hidden',
    position: 'relative',
  },
  block: {
    position: 'absolute',
    backgroundColor: '#DDE6D9',
    borderRadius: 14,
  },
  road: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
  },
  mapLabel: {
    position: 'absolute',
    top: 17,
    left: 17,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 10,
  },
  mapLabelText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
    color: '#555B52',
  },
  carMarker: {
  width: 49,
  height: 49,
  backgroundColor: '#FFFFFF',
  borderRadius: 17,
  justifyContent: 'center',
  alignItems: 'center',
  elevation: 4,
  borderWidth: 2,
  borderColor: '#FFFFFF',
},
  activeMarker: {
    backgroundColor: '#D9F36C',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  carEmoji: {
    fontSize: 25,
  },
  locationButton: {
    position: 'absolute',
    right: 18,
    bottom: 24,
    width: 47,
    height: 47,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  locationIcon: {
    fontSize: 30,
    color: '#333',
  },
  zoomLabel: {
    position: 'absolute',
    left: 18,
    bottom: 24,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 15,
    paddingVertical: 5,
  },
  zoomText: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
  },
  currentLocation: {
    position: 'absolute',
    top: '57%',
    left: '46%',
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#8DB8F5',
  },
  locationDot: {
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: '#3687F5',
  },
  bottomCard: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 21,
    paddingTop: 10,
    paddingBottom: 22,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
  },
  cardHandle: {
    width: 38,
    height: 4,
    backgroundColor: '#E3E5E1',
    borderRadius: 5,
    alignSelf: 'center',
    marginBottom: 17,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#171A17',
  },
  cardSubtitle: {
    color: '#969B94',
    fontSize: 11,
    marginTop: 4,
  },
  distanceBadge: {
    backgroundColor: '#F0F3ED',
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  distanceText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#555D50',
  },
  carInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 17,
    marginBottom: 16,
  },
  carImage: {
    width: 90,
    height: 74,
    borderRadius: 17,
    backgroundColor: '#F2F4F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerActions: {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 9,
},
  carImageEmoji: {
    fontSize: 43,
  },
  carDescription: {
    marginLeft: 15,
    flex: 1,
  },
  carName: {
    fontSize: 17,
    fontWeight: '800',
    color: '#191C18',
  },
  carCategory: {
    fontSize: 12,
    color: '#858B82',
    marginTop: 5,
  },
  carPrice: {
    fontSize: 14,
    fontWeight: '800',
    color: '#191C18',
    marginTop: 7,
  },
  bookButton: {
    height: 54,
    borderRadius: 17,
    backgroundColor: '#D9F36C',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bookButtonText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#20251A',
  },
  bookingCard: {
  marginTop: 18,
  padding: 17,
  backgroundColor: '#F5F7F0',
  borderRadius: 18,
},
bookingTitle: {
  fontSize: 13,
  color: '#777F70',
  fontWeight: '600',
},
bookingCarName: {
  fontSize: 21,
  fontWeight: '900',
  color: '#171A17',
  marginTop: 8,
},
bookingDetails: {
  fontSize: 13,
  color: '#858B82',
  marginTop: 5,
},
bookingPrice: {
  fontSize: 16,
  fontWeight: '800',
  color: '#20251A',
  marginTop: 12,
  marginBottom: 16,
},
bookingStatus: {
  padding: 13,
  backgroundColor: '#E8EEDB',
  borderRadius: 12,
},
bookingStatusText: {
  fontSize: 13,
  fontWeight: '700',
  color: '#465137',
  textAlign: 'center',
},
});
