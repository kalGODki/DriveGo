import * as Location from 'expo-location';
import { Marker, YandexMapView } from 'expo-yandex-mapkit';
import { useState } from 'react';
import {
  Alert,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View
} from 'react-native';

const cars = [
  {
    id: 1,
    name: 'Kia K5',
    category: 'Комфорт',
    price: '18 Br/мин',
    battery: 'Бензин',
    distance: '350 м',
    emoji: '🚘',
    top: '32%',
    left: '18%',
    latitude: 53.9006,
    longitude: 27.5590,
  },
  {
    id: 2,
    name: 'Volkswagen Polo',
    category: 'Эконом',
    price: '12 Br/мин',
    battery: 'Бензин',
    distance: '520 м',
    emoji: '🚗',
    top: '52%',
    left: '65%',
    latitude: 53.9040,
    longitude: 27.5650,
  },
  {
    id: 3,
    name: 'Tesla Model 3',
    category: 'Премиум',
    price: '35 Br/мин',
    battery: 'Электро',
    distance: '780 м',
    emoji: '🚙',
    top: '72%',
    left: '35%',
    latitude: 53.8968,
    longitude: 27.5515,
  },
];

export default function HomeScreen() {
  const [selectedCar, setSelectedCar] = useState(cars[0]);
  const [cameraPosition, setCameraPosition] = useState({
  latitude: 53.9006,
  longitude: 27.5590,
  zoom: 13,

});
const centerOnUser = async () => {
  try {
    const { status } =
      await Location.requestForegroundPermissionsAsync();

    if (status !== 'granted') {
      Alert.alert(
        'Нет доступа к геолокации',
        'Разреши DriveGo использовать местоположение в настройках телефона.'
      );
      return;
    }

    const location = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });

    setCameraPosition({
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
      zoom: 16,
    });
  } catch (error) {
    Alert.alert(
      'Ошибка геолокации',
      'Не удалось определить твоё местоположение. Попробуй ещё раз.'
    );
  }
};
  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />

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

        <Pressable style={styles.profileButton}>
          <Text style={styles.profileIcon}>👤</Text>
        </Pressable>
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
        onPress={() => setSelectedCar(car)}
      >
        <View
          style={[
            styles.carMarker,
            selectedCar.id === car.id && styles.activeMarker,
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
              {selectedCar.distance}
            </Text>
          </View>
        </View>

        <View style={styles.carInfo}>
          <View style={styles.carImage}>
            <Text style={styles.carImageEmoji}>
              {selectedCar.emoji}
            </Text>
          </View>

          <View style={styles.carDescription}>
            <Text style={styles.carName}>
              {selectedCar.name}
            </Text>
            <Text style={styles.carCategory}>
              {selectedCar.category} · {selectedCar.battery}
            </Text>
            <Text style={styles.carPrice}>
              {selectedCar.price}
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
