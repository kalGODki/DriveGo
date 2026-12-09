import * as Location from 'expo-location';
import { Marker, YandexMapView } from 'expo-yandex-mapkit';
import { useEffect, useState } from 'react';
import {
  Alert,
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

export default function HomeScreen() {
  const { user, loading: authLoading } = useAuth();

console.log('HOME AUTH CHECK:', {
  hasUser: Boolean(user),
  authLoading,
});
  const [cars, setCars] = useState<Car[]>([]);
  const [selectedCar, setSelectedCar] = useState<Car | null>(null);
  const [profileVisible, setProfileVisible] = useState(false);
  const [diagnosticsVisible, setDiagnosticsVisible] = useState(false);
  const [loadingCars, setLoadingCars] = useState(true);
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
              Автомобиль рядом
            </Text>
            <Text style={styles.cardSubtitle}>
              Выбери машину и отправляйся в путь
            </Text>
          </View>

          <View style={styles.distanceBadge}>
            <Text style={styles.distanceText}>
              {selectedCar?.distance}
            </Text>
          </View>
        </View>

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

        <Pressable style={styles.bookButton}>
          <Text style={styles.bookButtonText}>
            Забронировать автомобиль
          </Text>
        </Pressable>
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
});
