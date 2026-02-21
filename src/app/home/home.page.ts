import { Component, AfterViewInit, ElementRef, ViewChild, OnDestroy } from '@angular/core';
import {
  IonHeader, IonToolbar, IonTitle, IonContent,
  IonButtons, IonButton, IonIcon, IonItem, IonInput,
  AlertController
} from '@ionic/angular/standalone';
import { CommonModule, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { addIcons } from 'ionicons';
import {
  logOutOutline, cubeOutline, barcodeOutline,
  cameraOutline, sendOutline, checkmarkCircle,
  warningOutline, navigateOutline
} from 'ionicons/icons';

import { Geolocation } from '@capacitor/geolocation';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';

import { addDoc, collection } from 'firebase/firestore';
import { getAuth, signOut } from 'firebase/auth';
import { firestore } from '../firebase-config';

// Leaflet di-load via CDN di index.html — declare agar TypeScript tidak error
declare const L: any;

@Component({
  selector: 'app-home',
  templateUrl: './home.page.html',
  styleUrls: ['./home.page.scss'],
  standalone: true,
  imports: [
    IonHeader, IonToolbar, IonTitle, IonContent,
    IonButtons, IonButton, IonIcon, IonItem, IonInput,
    CommonModule, FormsModule, DecimalPipe
  ]
})
export class HomePage implements AfterViewInit, OnDestroy {

  @ViewChild('map', { static: false }) mapRef!: ElementRef;
  leafletMap: any;
  marker: any;

  noResi: string = '';
  latitude: number = 0;
  longitude: number = 0;
  fotoPreview: string | undefined;

  mapState: 'loading' | 'ready' | 'error' | 'location-off' = 'loading';
  mapErrorMsg: string = '';

  auth = getAuth();

  constructor(
    private alertCtrl: AlertController,
    private router: Router
  ) {
    addIcons({
      logOutOutline, cubeOutline, barcodeOutline,
      cameraOutline, sendOutline, checkmarkCircle,
      warningOutline, navigateOutline
    });
  }

  async ngAfterViewInit() {
    setTimeout(() => this.initMap(), 400);
  }

  ngOnDestroy() {
    // Destroy Leaflet map untuk mencegah memory leak
    if (this.leafletMap) {
      this.leafletMap.remove();
      this.leafletMap = null;
    }
  }

  // =========================
  // INIT MAP (LEAFLET)
  // =========================
  async initMap() {
    try {
      this.mapState = 'loading';

      // Pastikan Leaflet sudah ter-load
      if (typeof L === 'undefined') {
        this.mapState = 'error';
        this.mapErrorMsg = 'Leaflet gagal dimuat. Cek koneksi internet.';
        return;
      }

      // Minta izin lokasi
      const perm = await Geolocation.requestPermissions();
      if (perm.location === 'denied') {
        this.mapState = 'error';
        this.mapErrorMsg = 'Izin lokasi ditolak. Aktifkan di Pengaturan.';
        this.renderLeaflet(-2.5, 118, 5); // Default: Indonesia
        return;
      }

      // Ambil posisi
      try {
        const pos = await Geolocation.getCurrentPosition({
          enableHighAccuracy: true,
          timeout: 10000
        });
        this.latitude = pos.coords.latitude;
        this.longitude = pos.coords.longitude;
        this.renderLeaflet(this.latitude, this.longitude, 17);
        this.mapState = 'ready';
      } catch (gpsErr: any) {
        const msg: string = gpsErr?.message ?? '';
        if (msg.includes('disabled') || msg.includes('unavailable')) {
          this.mapState = 'location-off';
        } else {
          this.mapState = 'error';
          this.mapErrorMsg = 'Gagal ambil lokasi.';
        }
        // Tampilkan peta Indonesia meski GPS mati
        this.renderLeaflet(-2.5, 118, 5);
      }

    } catch (err: any) {
      this.mapState = 'error';
      this.mapErrorMsg = err?.message ?? 'Gagal memuat peta';
    }
  }

  renderLeaflet(lat: number, lng: number, zoom: number) {
    if (!this.mapRef?.nativeElement) return;

    // Jika sudah ada map sebelumnya, destroy dulu
    if (this.leafletMap) {
      this.leafletMap.remove();
      this.leafletMap = null;
    }

    // Buat Leaflet map
    this.leafletMap = L.map(this.mapRef.nativeElement, {
      center: [lat, lng],
      zoom: zoom,
      zoomControl: true,
      attributionControl: true
    });

    // Tile layer OpenStreetMap (gratis, tanpa API key)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19
    }).addTo(this.leafletMap);

    // Tambah marker jika koordinat valid
    if (lat !== -2.5 && lat !== 0) {
      const icon = L.divIcon({
        className: '',
        html: `<div class="custom-marker">
                 <div class="marker-dot"></div>
                 <div class="marker-pulse"></div>
               </div>`,
        iconSize: [40, 40],
        iconAnchor: [20, 20]
      });

      this.marker = L.marker([lat, lng], { icon })
        .addTo(this.leafletMap)
        .bindPopup('📍 Lokasi Kurir')
        .openPopup();
    }

    // Fix rendering issue di WebView Android
    setTimeout(() => {
      this.leafletMap?.invalidateSize();
    }, 300);
  }

  // =========================
  // KIRIM PAKET
  // =========================
  async kirimPaket() {
    if (!this.noResi.trim()) {
      await this.showAlert('No Resi wajib diisi!');
      return;
    }

    try {
      // Update lokasi terkini
      try {
        const pos = await Geolocation.getCurrentPosition({ timeout: 8000 });
        this.latitude = pos.coords.latitude;
        this.longitude = pos.coords.longitude;

        // Update marker di map
        if (this.leafletMap && this.marker) {
          this.marker.setLatLng([this.latitude, this.longitude]);
          this.leafletMap.setView([this.latitude, this.longitude], 17);
        }
      } catch {
        if (this.latitude === 0) {
          await this.showAlert('GPS dimatikan. Koordinat tidak akan tercatat.');
        }
      }

      // Minta izin kamera
      const camPerm = await Camera.requestPermissions({ permissions: ['camera'] });
      if (camPerm.camera === 'denied') {
        await this.showAlert('Izin kamera ditolak. Aktifkan di Pengaturan > Aplikasi.');
        return;
      }

      // Buka kamera
      const image = await Camera.getPhoto({
        quality: 80,
        resultType: CameraResultType.Uri,
        source: CameraSource.Camera
      });
      this.fotoPreview = image.webPath;

      // Cek user login
      const user = this.auth.currentUser;
      if (!user) {
        await this.showAlert('Sesi habis. Silakan login ulang.');
        this.router.navigate(['/login']);
        return;
      }

      // Simpan ke Firestore
      await addDoc(collection(firestore, 'pengiriman'), {
        idKurir: user.uid,
        emailKurir: user.email,
        noResi: this.noResi.trim(),
        latitude: this.latitude,
        longitude: this.longitude,
        foto: image.webPath ?? '',
        status: 'Terkirim',
        timestamp: new Date()
      });

      await this.showAlert('Pengiriman berhasil dicatat! ✅');
      this.noResi = '';

    } catch (error: any) {
      const msg: string = error?.message ?? JSON.stringify(error);
      if (
        msg.includes('cancel') ||
        msg.includes('Camera_No_Image_Selected') ||
        msg.includes('No image picked')
      ) return;

      console.error('kirimPaket error:', msg);
      await this.showAlert('Terjadi kesalahan:\n' + msg);
    }
  }

  // =========================
  // LOGOUT
  // =========================
  async logout() {
    await signOut(this.auth);
    this.router.navigate(['/login']);
  }

  async showAlert(message: string) {
    const alert = await this.alertCtrl.create({
      header: 'Informasi',
      message,
      buttons: ['OK']
    });
    await alert.present();
  }
}