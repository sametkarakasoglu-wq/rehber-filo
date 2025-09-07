// Firebase senkronizasyon hook'u
import { useEffect, useState } from 'react';
import { set, get, onValue, off } from 'firebase/database';
import { 
  getVehiclesRef, 
  getRentalsRef, 
  getReservationsRef, 
  getMaintenanceRef, 
  getSettingsRef 
} from './firebase';

export function useFirebaseSync() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [lastSync, setLastSync] = useState(null);

  // Online/offline durumunu takip et
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Verileri Firebase'e senkronize et
  const syncToFirebase = async (data, type) => {
    if (!isOnline) {
      alert('❌ İnternet bağlantısı yok!');
      return;
    }

    // Veri kontrolü
    if (!data || (Array.isArray(data) && data.length === 0)) {
      alert(`⚠️ ${type} için gönderilecek veri yok! Önce veri ekle.`);
      return;
    }

    try {
      console.log(`${type} Firebase'e gönderiliyor...`, data);
      const dbRef = getRefByType(type);
      await set(dbRef, data);
      setLastSync(new Date());
      console.log(`${type} Firebase'e senkronize edildi`);
      alert(`✅ ${type} Firebase'e başarıyla gönderildi! (${Array.isArray(data) ? data.length : '1'} kayıt)`);
    } catch (error) {
      console.error('Firebase senkronizasyon hatası:', error);
      alert(`❌ Firebase gönderme hatası: ${error.message}`);
    }
  };

  // Firebase'den veri çek
  const syncFromFirebase = async (type, callback) => {
    if (!isOnline) {
      alert('❌ İnternet bağlantısı yok!');
      return;
    }

    try {
      console.log(`Firebase'den ${type} verisi çekiliyor...`);
      const dbRef = getRefByType(type);
      const snapshot = await get(dbRef);
      const data = snapshot.val();
      if (data && callback) {
        callback(data);
        console.log(`${type} Firebase'den başarıyla çekildi`);
        alert(`✅ ${type} Firebase'den başarıyla çekildi!`);
      } else {
        console.log(`${type} için Firebase'de veri bulunamadı`);
        alert(`⚠️ ${type} için Firebase'de veri bulunamadı`);
      }
    } catch (error) {
      console.error('Firebase veri çekme hatası:', error);
      alert(`❌ Firebase'den veri çekme hatası: ${error.message}`);
    }
  };

  // Tip'e göre referans döndür
  const getRefByType = (type) => {
    switch (type) {
      case 'vehicles': return getVehiclesRef();
      case 'rentals': return getRentalsRef();
      case 'reservations': return getReservationsRef();
      case 'maintenance': return getMaintenanceRef();
      case 'settings': return getSettingsRef();
      default: throw new Error('Geçersiz veri tipi');
    }
  };

  return {
    isOnline,
    lastSync,
    syncToFirebase,
    syncFromFirebase
  };
}
