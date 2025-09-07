import React, { useEffect, useState } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  ScrollView, 
  TouchableOpacity, 
  TextInput, 
  Alert, 
  Modal,
  SafeAreaView,
  StatusBar,
  Dimensions
} from 'react-native';
import { initializeApp } from 'firebase/app';
import { getDatabase, ref, set, get } from 'firebase/database';

const { width } = Dimensions.get('window');

// Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDKeJDoNyGiPfdT6aOleZvzN85I8C3bVu8",
  authDomain: "rehber-filo.firebaseapp.com",
  databaseURL: "https://rehber-filo-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "rehber-filo",
  storageBucket: "rehber-filo.firebasestorage.app",
  messagingSenderId: "1022169726073",
  appId: "1:1022169726073:web:584648469dd7854248a8a8"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const database = getDatabase(app);

interface Vehicle {
  id: string;
  plate: string;
  brand: string;
  model: string;
  km: number;
  insurance: string;
  inspection: string;
  status: string;
  files?: {
    insuranceFile?: string;
    inspectionFile?: string;
    regFile?: string;
  };
}

interface Rental {
  id: string;
  plate: string;
  customer: string;
  per: string;
  rate: number;
  startDate: string;
  startKm: number;
  endDate: string;
  endKm: number;
  note?: string;
  invoice?: string;
  contract?: string;
}

interface Reservation {
  id: string;
  plate: string;
  customer: string;
  from: string;
  to: string;
  place: string;
}

interface Maintenance {
  id: string;
  plate: string;
  date: string;
  km: number;
  note: string;
  type: string;
}

interface Settings {
  companyName: string;
  theme: string;
  dateFormat: string;
  [key: string]: any;
}

type TabType = 'vehicles' | 'rentals' | 'reservations' | 'maintenance' | 'settings';

export default function App() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [rentals, setRentals] = useState<Rental[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [maintenance, setMaintenance] = useState<Maintenance[]>([]);
  const [settings, setSettings] = useState<Settings>({
    companyName: "REHBER OTOMOTİV – Filo",
    theme: "dark",
    dateFormat: "dd.MM.yyyy"
  });
  
  const [activeTab, setActiveTab] = useState<TabType>('vehicles');
  const [isOnline, setIsOnline] = useState(true);
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [modalType, setModalType] = useState<'vehicle' | 'rental' | 'reservation' | 'maintenance' | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Online/offline durumunu takip et
  useEffect(() => {
    setIsOnline(true);
  }, []);

  // Firebase'den veri çek
  const loadData = async () => {
    try {
      const vehiclesRef = ref(database, 'vehicles');
      const rentalsRef = ref(database, 'rentals');
      const reservationsRef = ref(database, 'reservations');
      const maintenanceRef = ref(database, 'maintenance');
      const settingsRef = ref(database, 'settings');
      
      const [vehiclesSnapshot, rentalsSnapshot, reservationsSnapshot, maintenanceSnapshot, settingsSnapshot] = await Promise.all([
        get(vehiclesRef),
        get(rentalsRef),
        get(reservationsRef),
        get(maintenanceRef),
        get(settingsRef)
      ]);
      
      if (vehiclesSnapshot.exists()) {
        const data = vehiclesSnapshot.val();
        setVehicles(Array.isArray(data) ? data : []);
      }
      
      if (rentalsSnapshot.exists()) {
        const data = rentalsSnapshot.val();
        setRentals(Array.isArray(data) ? data : []);
      }
      
      if (reservationsSnapshot.exists()) {
        const data = reservationsSnapshot.val();
        setReservations(Array.isArray(data) ? data : []);
      }
      
      if (maintenanceSnapshot.exists()) {
        const data = maintenanceSnapshot.val();
        setMaintenance(Array.isArray(data) ? data : []);
      }
      
      if (settingsSnapshot.exists()) {
        setSettings({ ...settings, ...settingsSnapshot.val() });
      }
      
      setLastSync(new Date());
    } catch (error) {
      console.error('Veri yükleme hatası:', error);
      Alert.alert('Hata', 'Veriler yüklenirken hata oluştu!');
    }
  };

  // Firebase'e veri gönder
  const syncToFirebase = async () => {
    try {
      if (vehicles.length === 0 && rentals.length === 0 && reservations.length === 0 && maintenance.length === 0) {
        Alert.alert('Uyarı', 'Gönderilecek veri yok!');
        return;
      }

      await Promise.all([
        vehicles.length > 0 && set(ref(database, 'vehicles'), vehicles),
        rentals.length > 0 && set(ref(database, 'rentals'), rentals),
        reservations.length > 0 && set(ref(database, 'reservations'), reservations),
        maintenance.length > 0 && set(ref(database, 'maintenance'), maintenance),
        set(ref(database, 'settings'), settings)
      ]);
      
      setLastSync(new Date());
      Alert.alert('Başarılı', 'Tüm veriler Firebase\'e senkronize edildi!');
    } catch (error) {
      console.error('Senkronizasyon hatası:', error);
      Alert.alert('Hata', 'Senkronizasyon başarısız!');
    }
  };

  // Araç ekle
  const addVehicle = () => {
    setModalType('vehicle');
    setModalVisible(true);
  };

  // Kiralama ekle
  const addRental = () => {
    if (vehicles.length === 0) {
      Alert.alert('Uyarı', 'Önce araç ekleyin!');
      return;
    }
    setModalType('rental');
    setModalVisible(true);
  };

  // Rezervasyon ekle
  const addReservation = () => {
    if (vehicles.length === 0) {
      Alert.alert('Uyarı', 'Önce araç ekleyin!');
      return;
    }
    setModalType('reservation');
    setModalVisible(true);
  };

  // Bakım ekle
  const addMaintenance = () => {
    if (vehicles.length === 0) {
      Alert.alert('Uyarı', 'Önce araç ekleyin!');
      return;
    }
    setModalType('maintenance');
    setModalVisible(true);
  };

  // Tarih formatla
  const formatDate = (dateString: string) => {
    if (!dateString) return '—';
    const date = new Date(dateString);
    return date.toLocaleDateString('tr-TR');
  };

  // Filtrelenmiş araçlar
  const filteredVehicles = vehicles.filter(vehicle => 
    vehicle.plate.toLowerCase().includes(searchQuery.toLowerCase()) ||
    vehicle.brand.toLowerCase().includes(searchQuery.toLowerCase()) ||
    vehicle.model.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // İstatistikler
  const stats = {
    totalVehicles: vehicles.length,
    rentedVehicles: vehicles.filter(v => v.status === 'kirada').length,
    availableVehicles: vehicles.filter(v => v.status === 'müsait').length,
    openContracts: rentals.filter(r => !r.endDate).length
  };

  useEffect(() => {
    loadData();
  }, []);

  const tabs = [
    { key: 'vehicles' as TabType, label: '🚗 Araçlar', count: stats.totalVehicles },
    { key: 'rentals' as TabType, label: '📑 Kiralamalar', count: stats.openContracts },
    { key: 'reservations' as TabType, label: '🗓️ Rezervasyonlar', count: reservations.length },
    { key: 'maintenance' as TabType, label: '🛠️ Bakım', count: maintenance.length },
    { key: 'settings' as TabType, label: '⚙️ Ayarlar', count: 0 }
  ];

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0b1220" />
      
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>{settings.companyName}</Text>
        <View style={styles.statusBar}>
          <Text style={[styles.statusText, { color: isOnline ? '#22c55e' : '#ef4444' }]}>
            {isOnline ? '🟢 Çevrimiçi' : '🔴 Çevrimdışı'}
          </Text>
          {lastSync && (
            <Text style={styles.lastSyncText}>
              Son: {lastSync.toLocaleTimeString()}
            </Text>
          )}
        </View>
        
        {/* Sync Buttons */}
        <View style={styles.syncButtons}>
          <TouchableOpacity style={styles.syncButton} onPress={syncToFirebase}>
            <Text style={styles.syncButtonText}>🔄 Firebase'e Gönder</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.syncButton, styles.syncButtonSecondary]} onPress={loadData}>
            <Text style={[styles.syncButtonText, styles.syncButtonTextSecondary]}>⬇️ Firebase'den Al</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Stats */}
      <View style={styles.statsContainer}>
        <View style={styles.statItem}>
          <Text style={styles.statNumber}>{stats.totalVehicles}</Text>
          <Text style={styles.statLabel}>Toplam</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={[styles.statNumber, { color: '#22c55e' }]}>{stats.availableVehicles}</Text>
          <Text style={styles.statLabel}>Müsait</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={[styles.statNumber, { color: '#f59e0b' }]}>{stats.rentedVehicles}</Text>
          <Text style={styles.statLabel}>Kirada</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={[styles.statNumber, { color: '#3b82f6' }]}>{stats.openContracts}</Text>
          <Text style={styles.statLabel}>Açık Söz.</Text>
        </View>
      </View>

      {/* Tabs */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabContainer}>
        {tabs.map((tab) => (
          <TouchableOpacity 
            key={tab.key}
            style={[styles.tab, activeTab === tab.key && styles.activeTab]}
            onPress={() => setActiveTab(tab.key)}
          >
            <Text style={[styles.tabText, activeTab === tab.key && styles.activeTabText]}>
              {tab.label} {tab.count > 0 && `(${tab.count})`}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Search */}
      {activeTab === 'vehicles' && (
        <View style={styles.searchContainer}>
          <TextInput
            style={styles.searchInput}
            placeholder="Plaka, marka, model ara..."
            placeholderTextColor="#9ca3af"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
      )}

      {/* Content */}
      <ScrollView style={styles.content}>
        {activeTab === 'vehicles' && (
          <View>
            <TouchableOpacity style={styles.addButton} onPress={addVehicle}>
              <Text style={styles.addButtonText}>+ Araç Ekle</Text>
            </TouchableOpacity>
            
            {filteredVehicles.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyStateText}>
                  {searchQuery ? 'Arama sonucu bulunamadı' : 'Henüz araç eklenmemiş'}
                </Text>
              </View>
            ) : (
              filteredVehicles.map((vehicle) => (
                <View key={vehicle.id} style={styles.card}>
                  <View style={styles.cardHeader}>
                    <Text style={styles.cardTitle}>{vehicle.plate}</Text>
                    <View style={[styles.statusBadge, { backgroundColor: vehicle.status === 'müsait' ? '#22c55e' : '#f59e0b' }]}>
                      <Text style={styles.statusBadgeText}>
                        {vehicle.status === 'müsait' ? '✅ Müsait' : '⏳ Kirada'}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.cardSubtitle}>{vehicle.brand} {vehicle.model}</Text>
                  <Text style={styles.cardInfo}>KM: {vehicle.km?.toLocaleString() || '—'}</Text>
                  <Text style={styles.cardInfo}>Sigorta: {formatDate(vehicle.insurance)}</Text>
                  <Text style={styles.cardInfo}>Muayene: {formatDate(vehicle.inspection)}</Text>
                </View>
              ))
            )}
          </View>
        )}

        {activeTab === 'rentals' && (
          <View>
            <TouchableOpacity style={styles.addButton} onPress={addRental}>
              <Text style={styles.addButtonText}>+ Kiralama Ekle</Text>
            </TouchableOpacity>
            
            {rentals.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyStateText}>Henüz kiralama kaydı yok</Text>
              </View>
            ) : (
              rentals.map((rental) => (
                <View key={rental.id} style={styles.card}>
                  <View style={styles.cardHeader}>
                    <Text style={styles.cardTitle}>{rental.plate}</Text>
                    <View style={[styles.statusBadge, { backgroundColor: rental.endDate ? '#22c55e' : '#f59e0b' }]}>
                      <Text style={styles.statusBadgeText}>
                        {rental.endDate ? '✅ Tamamlandı' : '⏳ Devam Ediyor'}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.cardSubtitle}>Müşteri: {rental.customer}</Text>
                  <Text style={styles.cardInfo}>Başlangıç: {formatDate(rental.startDate)}</Text>
                  <Text style={styles.cardInfo}>Bitiş: {formatDate(rental.endDate) || '—'}</Text>
                  <Text style={styles.cardInfo}>Ücret: {rental.rate} TL/{rental.per}</Text>
                  {rental.note && <Text style={styles.cardInfo}>Not: {rental.note}</Text>}
                </View>
              ))
            )}
          </View>
        )}

        {activeTab === 'reservations' && (
          <View>
            <TouchableOpacity style={styles.addButton} onPress={addReservation}>
              <Text style={styles.addButtonText}>+ Rezervasyon Ekle</Text>
            </TouchableOpacity>
            
            {reservations.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyStateText}>Henüz rezervasyon yok</Text>
              </View>
            ) : (
              reservations.map((reservation) => (
                <View key={reservation.id} style={styles.card}>
                  <Text style={styles.cardTitle}>{reservation.plate}</Text>
                  <Text style={styles.cardSubtitle}>Müşteri: {reservation.customer}</Text>
                  <Text style={styles.cardInfo}>Başlangıç: {formatDate(reservation.from)}</Text>
                  <Text style={styles.cardInfo}>Bitiş: {formatDate(reservation.to)}</Text>
                  <Text style={styles.cardInfo}>Teslim Yeri: {reservation.place || '—'}</Text>
                </View>
              ))
            )}
          </View>
        )}

        {activeTab === 'maintenance' && (
          <View>
            <TouchableOpacity style={styles.addButton} onPress={addMaintenance}>
              <Text style={styles.addButtonText}>+ Bakım Kaydı Ekle</Text>
            </TouchableOpacity>
            
            {maintenance.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyStateText}>Henüz bakım kaydı yok</Text>
              </View>
            ) : (
              maintenance.map((maint) => (
                <View key={maint.id} style={styles.card}>
                  <Text style={styles.cardTitle}>{maint.plate}</Text>
                  <Text style={styles.cardSubtitle}>{maint.type}</Text>
                  <Text style={styles.cardInfo}>Tarih: {formatDate(maint.date)}</Text>
                  <Text style={styles.cardInfo}>KM: {maint.km}</Text>
                  <Text style={styles.cardInfo}>Not: {maint.note || '—'}</Text>
                </View>
              ))
            )}
          </View>
        )}

        {activeTab === 'settings' && (
          <View>
            <View style={styles.settingsSection}>
              <Text style={styles.settingsTitle}>Genel Ayarlar</Text>
              <View style={styles.settingItem}>
                <Text style={styles.settingLabel}>Firma Adı</Text>
                <TextInput
                  style={styles.settingInput}
                  value={settings.companyName}
                  onChangeText={(text) => setSettings({...settings, companyName: text})}
                  placeholder="Firma adını girin"
                  placeholderTextColor="#9ca3af"
                />
              </View>
            </View>
            
            <View style={styles.settingsSection}>
              <Text style={styles.settingsTitle}>Senkronizasyon</Text>
              <TouchableOpacity style={styles.syncButton} onPress={syncToFirebase}>
                <Text style={styles.syncButtonText}>🔄 Firebase'e Gönder</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.syncButton, styles.syncButtonSecondary]} onPress={loadData}>
                <Text style={[styles.syncButtonText, styles.syncButtonTextSecondary]}>⬇️ Firebase'den Al</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>
              {modalType === 'vehicle' && 'Araç Ekle'}
              {modalType === 'rental' && 'Kiralama Ekle'}
              {modalType === 'reservation' && 'Rezervasyon Ekle'}
              {modalType === 'maintenance' && 'Bakım Kaydı Ekle'}
            </Text>
            
            <TouchableOpacity 
              style={styles.closeButton}
              onPress={() => setModalVisible(false)}
            >
              <Text style={styles.closeButtonText}>✕</Text>
            </TouchableOpacity>
            
            <Text style={styles.modalText}>
              Bu özellik masaüstü uygulamadan kullanılmalıdır.
              {'\n\n'}
              Mobil uygulama sadece görüntüleme ve senkronizasyon için tasarlanmıştır.
            </Text>
            
            <TouchableOpacity 
              style={styles.modalButton}
              onPress={() => setModalVisible(false)}
            >
              <Text style={styles.modalButtonText}>Tamam</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0b1220',
  },
  header: {
    backgroundColor: '#1f2937',
    padding: 20,
    paddingTop: 10,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#e5e7eb',
    textAlign: 'center',
    marginBottom: 10,
  },
  statusBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  lastSyncText: {
    fontSize: 10,
    color: '#9ca3af',
  },
  syncButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  syncButton: {
    backgroundColor: '#7c3aed',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    flex: 1,
    alignItems: 'center',
  },
  syncButtonSecondary: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#7c3aed',
  },
  syncButtonText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '600',
  },
  syncButtonTextSecondary: {
    color: '#7c3aed',
  },
  statsContainer: {
    flexDirection: 'row',
    backgroundColor: '#1f2937',
    paddingVertical: 15,
    paddingHorizontal: 20,
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#e5e7eb',
  },
  statLabel: {
    fontSize: 10,
    color: '#9ca3af',
    marginTop: 2,
  },
  tabContainer: {
    backgroundColor: '#1f2937',
    paddingHorizontal: 20,
  },
  tab: {
    paddingVertical: 15,
    paddingHorizontal: 15,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    marginRight: 10,
  },
  activeTab: {
    borderBottomColor: '#7c3aed',
  },
  tabText: {
    color: '#9ca3af',
    fontSize: 14,
    fontWeight: '600',
  },
  activeTabText: {
    color: '#e5e7eb',
  },
  searchContainer: {
    padding: 20,
    paddingTop: 10,
  },
  searchInput: {
    backgroundColor: '#1f2937',
    borderWidth: 1,
    borderColor: '#374151',
    borderRadius: 8,
    padding: 12,
    color: '#e5e7eb',
    fontSize: 16,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  addButton: {
    backgroundColor: '#22c55e',
    padding: 15,
    borderRadius: 10,
    marginBottom: 20,
    alignItems: 'center',
  },
  addButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  card: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 12,
    padding: 15,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#e5e7eb',
  },
  cardSubtitle: {
    fontSize: 14,
    color: '#9ca3af',
    marginBottom: 5,
  },
  cardInfo: {
    fontSize: 12,
    color: '#9ca3af',
    marginBottom: 3,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#fff',
  },
  emptyState: {
    alignItems: 'center',
    padding: 40,
  },
  emptyStateText: {
    color: '#9ca3af',
    fontSize: 16,
    textAlign: 'center',
  },
  settingsSection: {
    marginBottom: 30,
  },
  settingsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#e5e7eb',
    marginBottom: 15,
  },
  settingItem: {
    marginBottom: 15,
  },
  settingLabel: {
    fontSize: 14,
    color: '#9ca3af',
    marginBottom: 5,
  },
  settingInput: {
    backgroundColor: '#1f2937',
    borderWidth: 1,
    borderColor: '#374151',
    borderRadius: 8,
    padding: 12,
    color: '#e5e7eb',
    fontSize: 16,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#1f2937',
    borderRadius: 12,
    padding: 20,
    margin: 20,
    width: width - 40,
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#e5e7eb',
    marginBottom: 15,
    textAlign: 'center',
  },
  closeButton: {
    position: 'absolute',
    top: 15,
    right: 15,
    padding: 5,
  },
  closeButtonText: {
    fontSize: 18,
    color: '#9ca3af',
  },
  modalText: {
    fontSize: 14,
    color: '#9ca3af',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  modalButton: {
    backgroundColor: '#7c3aed',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});