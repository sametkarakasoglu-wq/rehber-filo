// Firebase konfigürasyonu
import { initializeApp } from 'firebase/app';
import { getDatabase, ref } from 'firebase/database';

// Firebase konfigürasyonu
const firebaseConfig = {
  apiKey: "AIzaSyDKeJDoNyGiPfdT6aOleZvzN85I8C3bVu8",
  authDomain: "rehber-filo.firebaseapp.com",
  databaseURL: "https://rehber-filo-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "rehber-filo",
  storageBucket: "rehber-filo.firebasestorage.app",
  messagingSenderId: "1022169726073",
  appId: "1:1022169726073:web:584648469dd7854248a8a8"
};

// Firebase'i başlat
const app = initializeApp(firebaseConfig);
const database = getDatabase(app);

// Referanslar
export const getVehiclesRef = () => ref(database, 'vehicles');
export const getRentalsRef = () => ref(database, 'rentals');
export const getReservationsRef = () => ref(database, 'reservations');
export const getMaintenanceRef = () => ref(database, 'maintenance');
export const getSettingsRef = () => ref(database, 'settings');

export default app;
