import { useEffect, useState } from 'react';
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
import { logDiagnostic } from '../lib/diagnostics';
import { supabase } from '../lib/supabase';
import AdminBalance from './admin-balance';
import AdminBookings from './admin-bookings';
import AdminTrips from './admin-trips';
type CarStatus =
  | 'available'
  | 'reserved'
  | 'in_trip'
  | 'maintenance'
  | 'archived';
type AdminCar = {
  id: string;
  name: string;
  brand: string;
  model: string;
  category: string;
  fuel_type: string;
  price_per_minute: number | string;
  latitude: number | string;
  longitude: number | string;
  status: CarStatus;
  image_url: string | null;
};

type AdminPanelProps = {
  visible: boolean;
  onClose: () => void;
};

const statusLabels: Record<string, string> = {
  available: 'Доступен',
  reserved: 'Забронирован',
  in_trip: 'В поездке',
  maintenance: 'На обслуживании',
};
const statusOptions: { value: CarStatus; label: string }[] = [
  { value: 'available', label: 'Доступен' },
  { value: 'reserved', label: 'Забронирован' },
  { value: 'in_trip', label: 'В поездке' },
  { value: 'maintenance', label: 'Обслуживание' },
];

export default function AdminPanel({
  visible,
  onClose,
}: AdminPanelProps) {
  const [cars, setCars] = useState<AdminCar[]>([]);
  const [showBookings, setShowBookings] = useState(false);
  const [showTrips, setShowTrips] = useState(false);
  const [showBalances, setShowBalances] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
  const [removingCarId, setRemovingCarId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingCarId, setEditingCarId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [newCar, setNewCar] = useState({
    name: '',
    brand: '',
    model: '',
    category: 'Комфорт',
    fuel_type: 'Бензин',
    price_per_minute: '18',
    latitude: '53.9006',
    longitude: '27.5590',
    status: 'available',
    image_url: '',
});
const updateNewCar = (
  field: keyof typeof newCar,
  value: string
) => {
  setNewCar((current) => ({
    ...current,
    [field]: value,
  }));
};

  useEffect(() => {
    if (!visible) return;

    let isActive = true;

    const loadCars = async () => {
      setLoading(true);
      setError(null);

      logDiagnostic(
        'DATABASE',
        'INFO',
        'Администратор запрашивает список автомобилей'
      );

      try {
        const { data, error } = await supabase
          .from('cars')
          .select(
            'id, name, brand, model, category, fuel_type, price_per_minute, latitude, longitude, status, image_url'
          )
          .order('created_at', { ascending: false });

        if (!isActive) return;

        if (error) {
          setError(error.message);
          setCars([]);

          logDiagnostic(
            'DATABASE',
            'ERROR',
            'Не удалось загрузить автопарк',
            {
              code: error.code,
              message: error.message,
            }
          );

          return;
        }

        const loadedCars = (data ?? []) as AdminCar[];

        setCars(loadedCars);

        logDiagnostic(
          'DATABASE',
          'SUCCESS',
          'Административный список автомобилей загружен',
          { count: loadedCars.length }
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
          'Ошибка загрузки автопарка',
          { message }
        );
      } finally {
        if (isActive) {
          setLoading(false);
        }
      }
    };

    void loadCars();

    return () => {
      isActive = false;
    };
  }, [visible, reloadKey]);
  const handleStatusChange = async (
  carId: string,
  newStatus: CarStatus
) => {
  const currentCar = cars.find((car) => car.id === carId);

  if (!currentCar || currentCar.status === newStatus) {
    return;
  }

  setUpdatingStatusId(carId);

  try {
    const { data, error } = await supabase
      .from('cars')
      .update({ status: newStatus })
      .eq('id', carId)
      .select('id, status')
      .single();

    if (error) throw error;

    setCars((current) =>
      current.map((car) =>
        car.id === carId
          ? { ...car, status: data.status as CarStatus }
          : car
      )
    );

    logDiagnostic(
      'DATABASE',
      'SUCCESS',
      'Статус автомобиля изменён',
      {
        id: carId,
        name: currentCar.name,
        oldStatus: currentCar.status,
        newStatus: data.status,
      }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Неизвестная ошибка';

    logDiagnostic(
      'DATABASE',
      'ERROR',
      'Не удалось изменить статус автомобиля',
      { id: carId, message }
    );

    Alert.alert('Ошибка', message);
  } finally {
    setUpdatingStatusId(null);
  }
};
  const startEditingCar = (car: AdminCar) => {
  setEditingCarId(car.id);

  setNewCar({
    name: car.name,
    brand: car.brand,
    model: car.model,
    category: car.category,
    fuel_type: car.fuel_type,
    price_per_minute: String(car.price_per_minute),
    latitude: String(car.latitude),
    longitude: String(car.longitude),
    status: car.status,
    image_url: car.image_url ?? '',
  });

  setFormError(null);
  setShowAddForm(true);
};
const handleUpdateCar = async () => {
  if (!editingCarId) return;

  setFormError(null);

  const name = newCar.name.trim();
  const brand = newCar.brand.trim();
  const model = newCar.model.trim();
  const category = newCar.category.trim();
  const fuelType = newCar.fuel_type.trim();

  if (!name || !brand || !model || !category || !fuelType) {
    setFormError('Заполни все обязательные поля.');
    return;
  }

  const price = Number(newCar.price_per_minute.replace(',', '.'));
  const latitude = Number(newCar.latitude.replace(',', '.'));
  const longitude = Number(newCar.longitude.replace(',', '.'));

  if (
    !Number.isFinite(price) ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  ) {
    setFormError('Проверь цену и координаты.');
    return;
  }

  if (price <= 0) {
    setFormError('Цена должна быть больше нуля.');
    return;
  }

  if (latitude < -90 || latitude > 90) {
    setFormError('Некорректная широта.');
    return;
  }

  if (longitude < -180 || longitude > 180) {
    setFormError('Некорректная долгота.');
    return;
  }

  setSaving(true);

  try {
    const { data, error } = await supabase
      .from('cars')
      .update({
        name,
        brand,
        model,
        category,
        fuel_type: fuelType,
        price_per_minute: price,
        latitude,
        longitude,
        image_url: newCar.image_url.trim() || null,
      })
      .eq('id', editingCarId)
      .select(
        'id, name, brand, model, category, fuel_type, price_per_minute, latitude, longitude, status, image_url'
      )
      .single();

    if (error) throw error;

    if (!data) {
      throw new Error('Обновлённый автомобиль не получен.');
    }

    setCars((current) =>
      current.map((car) =>
        car.id === editingCarId ? data as AdminCar : car
      )
    );

    logDiagnostic(
      'DATABASE',
      'SUCCESS',
      'Автомобиль успешно отредактирован',
      {
        id: data.id,
        name: data.name,
      }
    );

    setEditingCarId(null);
    setShowAddForm(false);

  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Неизвестная ошибка';

    setFormError(message);

    logDiagnostic(
      'DATABASE',
      'ERROR',
      'Не удалось отредактировать автомобиль',
      { message }
    );
  } finally {
    setSaving(false);
  }
};
   const handleAddCar = async () => {
  setFormError(null);

  const name = newCar.name.trim();
  const brand = newCar.brand.trim();
  const model = newCar.model.trim();
  const category = newCar.category.trim();
  const fuelType = newCar.fuel_type.trim();

  if (!name || !brand || !model || !category || !fuelType) {
    setFormError('Заполни все обязательные поля.');
    return;
  }

  const price = Number(newCar.price_per_minute.replace(',', '.'));
  const latitude = Number(newCar.latitude.replace(',', '.'));
  const longitude = Number(newCar.longitude.replace(',', '.'));

  if (
    !Number.isFinite(price) ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  ) {
    setFormError('Проверь цену и координаты.');
    return;
  }

  if (price <= 0) {
    setFormError('Цена должна быть больше нуля.');
    return;
  }

  if (latitude < -90 || latitude > 90) {
    setFormError('Широта должна быть от -90 до 90.');
    return;
  }

  if (longitude < -180 || longitude > 180) {
    setFormError('Долгота должна быть от -180 до 180.');
    return;
  }

  setSaving(true);

  try {
    const { data, error } = await supabase
      .from('cars')
      .insert({
        name,
        brand,
        model,
        category,
        fuel_type: fuelType,
        price_per_minute: price,
        latitude,
        longitude,
        status: newCar.status,
        image_url: newCar.image_url.trim() || null,
      })
      .select(
        'id, name, brand, model, category, fuel_type, price_per_minute, latitude, longitude, status, image_url'
      )
      .single();

    if (error) {
      throw error;
    }

    if (!data) {
      throw new Error('Supabase не вернул созданный автомобиль.');
    }

    setCars((current) => [data as AdminCar, ...current]);

    logDiagnostic(
      'DATABASE',
      'SUCCESS',
      'Новый автомобиль добавлен в автопарк',
      {
        id: data.id,
        name: data.name,
      }
    );

    setNewCar({
      name: '',
      brand: '',
      model: '',
      category: 'Комфорт',
      fuel_type: 'Бензин',
      price_per_minute: '18',
      latitude: '53.9006',
      longitude: '27.5590',
      status: 'available',
      image_url: '',
    });

    setShowAddForm(false);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Неизвестная ошибка';

    setFormError(message);

    logDiagnostic(
      'DATABASE',
      'ERROR',
      'Не удалось добавить автомобиль',
      { message }
    );
  } finally {
    setSaving(false);
  }
};
const confirmRemoveCar = async (car: AdminCar) => {
  setRemovingCarId(car.id);

  try {
    const { data, error } = await supabase.rpc(
      'admin_remove_car',
      { p_car_id: car.id }
    );

    if (error) throw error;

    const result = data as {
      action?: string;
      message?: string;
      reason?: string;
    } | null;

    if (!result?.action) {
      throw new Error('Сервер вернул неизвестный результат.');
    }

    if (result.action === 'deleted') {
      setCars((current) =>
        current.filter((item) => item.id !== car.id)
      );

      logDiagnostic(
        'DATABASE',
        'SUCCESS',
        'Автомобиль физически удалён',
        { id: car.id, name: car.name }
      );

      Alert.alert('Готово', 'Автомобиль удалён из автопарка.');
    } else if (result.action === 'archived') {
      setCars((current) =>
        current.map((item) =>
          item.id === car.id
            ? { ...item, status: 'archived' }
            : item
        )
      );

      logDiagnostic(
        'DATABASE',
        'SUCCESS',
        'Автомобиль архивирован',
        { id: car.id, name: car.name }
      );

      Alert.alert(
        'Автомобиль архивирован',
        'История бронирований и поездок сохранена. Автомобиль больше не доступен для аренды.'
      );
    } else if (result.action === 'blocked') {
      Alert.alert(
        'Операция запрещена',
        result.message ?? 'У автомобиля есть активная аренда.'
      );
    } else if (result.action === 'already_archived') {
      setCars((current) =>
        current.map((item) =>
          item.id === car.id
            ? { ...item, status: 'archived' }
            : item
        )
      );

      Alert.alert(
        'Информация',
        'Этот автомобиль уже находится в архиве.'
      );
    } else if (result.action === 'not_found') {
      setCars((current) =>
        current.filter((item) => item.id !== car.id)
      );

      Alert.alert(
        'Автомобиль не найден',
        'Запись уже отсутствует в базе данных.'
      );
    } else {
      throw new Error(`Неизвестное действие: ${result.action}`);
    }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Неизвестная ошибка';

    logDiagnostic(
      'DATABASE',
      'ERROR',
      'Не удалось удалить или архивировать автомобиль',
      { id: car.id, message }
    );

    Alert.alert('Ошибка', message);
  } finally {
    setRemovingCarId(null);
  }
};

const askRemoveCar = (car: AdminCar) => {
  Alert.alert(
    'Удаление автомобиля',
    `Что сделать с автомобилем "${car.name}"?\n\nЕсли у него нет истории, он будет удалён. Если история есть — автомобиль будет архивирован.`,
    [
      {
        text: 'Отмена',
        style: 'cancel',
      },
      {
        text: 'Продолжить',
        style: 'destructive',
        onPress: () => {
          void confirmRemoveCar(car);
        },
      },
    ]
  );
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

            <Text style={styles.subtitle}>
              ADMINISTRATION
            </Text>
          </View>

          <Pressable
            style={styles.closeButton}
            onPress={onClose}
          >
            <Text style={styles.closeText}>✕</Text>
          </Pressable>
        </View>

        <View style={styles.titleContainer}>
         <Text style={styles.title}>
  {showBookings
    ? 'Бронирования'
    : showTrips
    ? 'Поездки'
    : showBalances
    ? 'Финансы'
    : 'Автопарк'
    }
</Text>

<Text style={styles.description}>
  {showBookings
    ? 'Управление заявками DriveGo'
    : showTrips
    ? 'История и статистика поездок'
    : showBalances
    ? 'Управление балансами пользователей'
    : 'Управление автомобилями DriveGo'}
</Text>
        </View>
{showBookings ? (
  <AdminBookings onBack={() => setShowBookings(false)} />
) : showTrips ? (
  <AdminTrips onBack={() => setShowTrips(false)} />
) : showBalances ? (
  <AdminBalance onBack={() => setShowBalances(false)} />
) : (
  <>
  
        <View style={styles.toolbar}>
  <Text style={styles.count}>
    Всего автомобилей: {cars.length}
  </Text>
{!showBookings && (
  <Pressable
    style={styles.bookingsButton}
   onPress={() => {
  setShowBookings(true);
  setShowTrips(false);
  setShowBalances(false);
  setShowAddForm(false);
  setEditingCarId(null);
}}
  >
    <Text style={styles.bookingsButtonText}>
      Брони
    </Text>
  </Pressable>
)}
<Pressable
  style={styles.bookingsButton}
  onPress={() => {
    setShowBookings(false);
    setShowTrips(false);
    setShowBalances(true);
    setShowAddForm(false);
    setEditingCarId(null);
  }}
>
  <Text style={styles.bookingsButtonText}>Финансы</Text>
</Pressable>
<Pressable
  style={styles.bookingsButton}
  onPress={() => {
  setShowBookings(false);
  setShowTrips(true);
  setShowBalances(false);
  setShowAddForm(false);
  setEditingCarId(null);
}}
>
  <Text style={styles.bookingsButtonText}>
    Поездки
  </Text>
</Pressable>

  <View style={styles.toolbarActions}>
    <Pressable
      style={styles.refreshButton}
      onPress={() => setReloadKey((value) => value + 1)}
      disabled={loading}
    >
      <Text style={styles.refreshText}>Обновить</Text>
    </Pressable>

    <Pressable
      style={styles.addButton}
      onPress={() => {
        setFormError(null);
        setShowAddForm(true);
      }}
    >
      <Text style={styles.addButtonText}>+ Добавить</Text>
    </Pressable>
  </View>
</View>

        {showAddForm ? (
  <ScrollView
    showsVerticalScrollIndicator={false}
    contentContainerStyle={styles.list}
    keyboardShouldPersistTaps="handled"
  >
    <View style={styles.formCard}>
      <Text style={styles.formTitle}>
        Новый автомобиль
      </Text>

      <Text style={styles.formDescription}>
        Заполни характеристики автомобиля.
      </Text>

      <Text style={styles.fieldLabel}>Название *</Text>
      <TextInput
        style={styles.input}
        placeholder="Например, Kia K5"
        value={newCar.name}
        onChangeText={(value) => updateNewCar('name', value)}
      />

      <Text style={styles.fieldLabel}>Марка *</Text>
      <TextInput
        style={styles.input}
        placeholder="Kia"
        value={newCar.brand}
        onChangeText={(value) => updateNewCar('brand', value)}
      />

      <Text style={styles.fieldLabel}>Модель *</Text>
      <TextInput
        style={styles.input}
        placeholder="K5"
        value={newCar.model}
        onChangeText={(value) => updateNewCar('model', value)}
      />

      <Text style={styles.fieldLabel}>Категория</Text>
      <View style={styles.optionRow}>
        {['Эконом', 'Комфорт', 'Премиум'].map((item) => (
          <Pressable
            key={item}
            style={[
              styles.optionChip,
              newCar.category === item && styles.optionChipActive,
            ]}
            onPress={() => updateNewCar('category', item)}
          >
            <Text
              style={[
                styles.optionText,
                newCar.category === item && styles.optionTextActive,
              ]}
            >
              {item}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.fieldLabel}>Тип топлива</Text>
      <View style={styles.optionRow}>
        {['Бензин', 'Дизель', 'Электро', 'Гибрид'].map((item) => (
          <Pressable
            key={item}
            style={[
              styles.optionChip,
              newCar.fuel_type === item && styles.optionChipActive,
            ]}
            onPress={() => updateNewCar('fuel_type', item)}
          >
            <Text
              style={[
                styles.optionText,
                newCar.fuel_type === item && styles.optionTextActive,
              ]}
            >
              {item}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.fieldLabel}>
        Цена за минуту (Br) *
      </Text>
      <TextInput
        style={styles.input}
        placeholder="18"
        keyboardType="decimal-pad"
        value={newCar.price_per_minute}
        onChangeText={(value) =>
          updateNewCar('price_per_minute', value)
        }
      />

      <Text style={styles.fieldLabel}>Широта *</Text>
      <TextInput
        style={styles.input}
        placeholder="53.9006"
        keyboardType="decimal-pad"
        value={newCar.latitude}
        onChangeText={(value) => updateNewCar('latitude', value)}
      />

      <Text style={styles.fieldLabel}>Долгота *</Text>
      <TextInput
        style={styles.input}
        placeholder="27.5590"
        keyboardType="decimal-pad"
        value={newCar.longitude}
        onChangeText={(value) => updateNewCar('longitude', value)}
      />

      <Text style={styles.fieldLabel}>
        Ссылка на изображение (необязательно)
      </Text>
      <TextInput
        style={styles.input}
        placeholder="https://example.com/car.jpg"
        autoCapitalize="none"
        value={newCar.image_url}
        onChangeText={(value) => updateNewCar('image_url', value)}
      />

      <View style={styles.defaultStatus}>
        <Text style={styles.defaultStatusText}>
          Статус нового автомобиля: Доступен
        </Text>
      </View>

      {formError ? (
        <Text style={styles.formError}>{formError}</Text>
      ) : null}

      <View style={styles.formActions}>
        <Pressable
          style={styles.cancelButton}
          onPress={() => {
            setShowAddForm(false);
            setFormError(null);
          }}
          disabled={saving}
        >
          <Text style={styles.cancelText}>Назад</Text>
        </Pressable>

        <Pressable
          style={styles.submitButton}
          onPress={editingCarId ? handleUpdateCar : handleAddCar}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color="#20251A" />
          ) : (
            <Text style={styles.submitButtonText}>
              {editingCarId ? 'Сохранить изменения' : 'Добавить автомобиль'}
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  </ScrollView>
) : loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color="#A9CB27" />
            <Text style={styles.emptyText}>
              Загружаем автопарк...
            </Text>
          </View>
        ) : error ? (
          <View style={styles.center}>
            <Text style={styles.errorTitle}>
              Не удалось загрузить автомобили
            </Text>

            <Text style={styles.errorText}>
              {error}
            </Text>

            <Pressable
              style={styles.refreshButton}
              onPress={() => setReloadKey((value) => value + 1)}
            >
              <Text style={styles.refreshText}>
                Повторить
              </Text>
            </Pressable>
          </View>
        ) : (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.list}
          >
            {cars.length === 0 ? (
              <Text style={styles.emptyText}>
                Автомобили пока не добавлены.
              </Text>
            ) : (
              cars.map((car) => (
                <View key={car.id} style={styles.carCard}>
                  <View style={styles.carHeader}>
                    <View style={styles.carIcon}>
                      <Text style={styles.carEmoji}>🚘</Text>
                    </View>

                    <View style={styles.carMain}>
                      <Text style={styles.carName}>
                        {car.name}
                      </Text>

                      <Text style={styles.carBrand}>
                        {car.brand} {car.model}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.divider} />

                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>
                      Категория
                    </Text>
                    <Text style={styles.infoValue}>
                      {car.category}
                    </Text>
                  </View>

                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>
                      Топливо
                    </Text>
                    <Text style={styles.infoValue}>
                      {car.fuel_type}
                    </Text>
                  </View>

                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>
                      Стоимость
                    </Text>
                    <Text style={styles.price}>
                      {Number(car.price_per_minute)} Br/мин
                    </Text>
                  </View>

                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>
                      Статус
                    </Text>
                    <Text style={styles.status}>
                      {statusLabels[car.status] ?? car.status}
                    </Text>
                  </View>
<View style={styles.statusSection}>
  <Text style={styles.statusSectionTitle}>
    Изменить статус
  </Text>

  <View style={styles.statusOptions}>
    {statusOptions.map((option) => (
      <Pressable
        key={option.value}
        disabled={updatingStatusId === car.id}
        onPress={() => handleStatusChange(car.id, option.value)}
        style={[
          styles.statusOption,
          car.status === option.value && styles.statusOptionActive,
          updatingStatusId === car.id && styles.statusOptionDisabled,
        ]}
      >
        <Text
          style={[
            styles.statusOptionText,
            car.status === option.value && styles.statusOptionTextActive,
          ]}
        >
          {option.label}
        </Text>
      </Pressable>
    ))}
  </View>

  {updatingStatusId === car.id ? (
    <ActivityIndicator size="small" color="#A9CB27" />
  ) : null}
</View>
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>
                      Координаты
                    </Text>
                    <Text style={styles.coordinates}>
                      {Number(car.latitude).toFixed(4)},
                      {' '}
                      {Number(car.longitude).toFixed(4)}
                    </Text>
                  </View>
                  <Pressable
  style={styles.editButton}
  onPress={() => startEditingCar(car)}
>
  <Text style={styles.editButtonText}>
    Редактировать автомобиль
  </Text>
</Pressable>
{car.status !== 'archived' ? (
  <Pressable
    style={styles.deleteButton}
    onPress={() => askRemoveCar(car)}
    disabled={removingCarId === car.id}
  >
    {removingCarId === car.id ? (
      <ActivityIndicator color="#B44338" />
    ) : (
      <Text style={styles.deleteButtonText}>
        Удалить / архивировать
      </Text>
    )}
  </Pressable>
) : (
  <Text style={styles.archivedText}>
    Автомобиль находится в архиве
  </Text>
)}
                </View>
              ))
            )}
          </ScrollView>
          
                )}
                </>
)}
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
  titleContainer: {
    marginTop: 32,
    marginBottom: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
    color: '#171A17',
  },
  description: {
    fontSize: 13,
    color: '#858B82',
    marginTop: 5,
  },
  toolbar: {
  flexDirection: 'column',
  alignItems: 'stretch',
  gap: 10,
  marginBottom: 17,
},
  count: {
    fontSize: 13,
    fontWeight: '700',
    color: '#555D50',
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
  list: {
    paddingBottom: 35,
  },
  carCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 19,
    padding: 17,
    marginBottom: 13,
  },
  carHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  carIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: '#F1F4EC',
    justifyContent: 'center',
    alignItems: 'center',
  },
  carEmoji: {
    fontSize: 27,
  },
  carMain: {
    marginLeft: 13,
    flex: 1,
  },
  carName: {
    fontSize: 17,
    fontWeight: '900',
    color: '#171A17',
  },
  carBrand: {
    fontSize: 12,
    color: '#858B82',
    marginTop: 4,
  },
  divider: {
    height: 1,
    backgroundColor: '#F0F1EE',
    marginVertical: 15,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 11,
    gap: 10,
  },
  infoLabel: {
    fontSize: 12,
    color: '#858B82',
  },
  infoValue: {
    fontSize: 12,
    fontWeight: '700',
    color: '#30352D',
  },
  price: {
    fontSize: 13,
    fontWeight: '900',
    color: '#657E16',
  },
  status: {
    fontSize: 12,
    fontWeight: '800',
    color: '#30352D',
  },
  coordinates: {
    fontSize: 11,
    color: '#555D50',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  emptyText: {
    fontSize: 13,
    color: '#858B82',
    textAlign: 'center',
    marginTop: 15,
  },
  errorTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#B44338',
    textAlign: 'center',
  },
  errorText: {
    fontSize: 12,
    color: '#858B82',
    textAlign: 'center',
    marginTop: 10,
    marginBottom: 18,
  },
    toolbarActions: {
  flexDirection: 'row',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 8,
},
  addButton: {
    backgroundColor: '#D9F36C',
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 12,
  },
  addButtonText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#20251A',
  },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 19,
    padding: 18,
    marginBottom: 20,
  },
  formTitle: {
    fontSize: 21,
    fontWeight: '900',
    color: '#171A17',
  },
  formDescription: {
    fontSize: 12,
    color: '#858B82',
    marginTop: 5,
    marginBottom: 20,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#555D50',
    marginBottom: 8,
    marginTop: 7,
  },
  input: {
    height: 49,
    backgroundColor: '#F7F8F7',
    borderRadius: 12,
    paddingHorizontal: 14,
    color: '#171A17',
    fontSize: 13,
    marginBottom: 8,
  },
  optionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  optionChip: {
    backgroundColor: '#F1F3EF',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 11,
  },
  optionChipActive: {
    backgroundColor: '#D9F36C',
  },
  optionText: {
    fontSize: 11,
    color: '#555D50',
    fontWeight: '700',
  },
  optionTextActive: {
    color: '#20251A',
    fontWeight: '900',
  },
  defaultStatus: {
    backgroundColor: '#EFF4E4',
    padding: 12,
    borderRadius: 11,
    marginTop: 12,
  },
  defaultStatusText: {
    color: '#657E16',
    fontSize: 12,
    fontWeight: '800',
  },
  formError: {
    color: '#B44338',
    fontSize: 12,
    marginTop: 12,
  },
  formActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 20,
  },
  cancelButton: {
    flex: 1,
    height: 51,
    backgroundColor: '#F0F1EE',
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelText: {
    fontWeight: '800',
    color: '#555D50',
  },
  submitButton: {
    flex: 2,
    height: 51,
    backgroundColor: '#D9F36C',
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
  },
  submitButtonText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#20251A',
  },
  editButton: {
  backgroundColor: '#F0F3ED',
  paddingVertical: 13,
  borderRadius: 12,
  alignItems: 'center',
  marginTop: 7,
},
editButtonText: {
  fontSize: 12,
  fontWeight: '800',
  color: '#444D3D',
},
statusSection: {
  marginTop: 5,
  marginBottom: 13,
},
statusSectionTitle: {
  fontSize: 11,
  fontWeight: '800',
  color: '#858B82',
  marginBottom: 9,
},
statusOptions: {
  flexDirection: 'row',
  flexWrap: 'wrap',
  gap: 7,
},
statusOption: {
  backgroundColor: '#F1F3EF',
  paddingHorizontal: 11,
  paddingVertical: 10,
  borderRadius: 11,
},
statusOptionActive: {
  backgroundColor: '#D9F36C',
},
statusOptionDisabled: {
  opacity: 0.5,
},
statusOptionText: {
  fontSize: 10,
  fontWeight: '700',
  color: '#555D50',
},
statusOptionTextActive: {
  color: '#20251A',
  fontWeight: '900',
},
deleteButton: {
  backgroundColor: '#FFF0EE',
  paddingVertical: 13,
  borderRadius: 12,
  alignItems: 'center',
  marginTop: 9,
},
deleteButtonText: {
  fontSize: 12,
  fontWeight: '800',
  color: '#B44338',
},
archivedText: {
  fontSize: 12,
  fontWeight: '800',
  color: '#858B82',
  textAlign: 'center',
  marginTop: 12,
},
bookingsButton: {
  backgroundColor: '#FFFFFF',
  paddingHorizontal: 12,
  paddingVertical: 10,
  borderRadius: 12,
},

bookingsButtonText: {
  fontSize: 12,
  fontWeight: '800',
  color: '#555D50',
},
});