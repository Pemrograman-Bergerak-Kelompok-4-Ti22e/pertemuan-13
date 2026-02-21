import { Component } from '@angular/core';
import {
  IonHeader,
  IonToolbar,
  IonTitle,
  IonContent,
  IonCard,
  IonCardHeader,
  IonCardTitle,
  IonCardContent,
  IonItem,
  IonInput,
  IonButton,
  AlertController
} from '@ionic/angular/standalone';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword
} from 'firebase/auth';

import { auth } from '../firebase-config';

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  standalone: true,
  imports: [
    // Import tiap komponen Ionic secara eksplisit
    // (bukan IonicModule) agar tree-shaking bekerja
    // dan komponen benar-benar terdaftar di WebView Android
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonCardContent,
    IonItem,
    IonInput,
    IonButton,
    CommonModule,
    FormsModule,
  ]
})
export class LoginPage {

  email: string = '';
  password: string = '';
  isLoading: boolean = false;

  constructor(
    private router: Router,
    private alertCtrl: AlertController
  ) {}

  async login() {
    if (!this.email || !this.password) {
      await this.showAlert('Email dan Password wajib diisi');
      return;
    }
    try {
      this.isLoading = true;
      await signInWithEmailAndPassword(auth, this.email.trim(), this.password);
      await this.showAlert('Login berhasil!');
      this.router.navigateByUrl('/home', { replaceUrl: true });
    } catch (error: any) {
      await this.showAlert(error?.message || 'Login gagal');
    } finally {
      this.isLoading = false;
    }
  }

  async register() {
    if (!this.email || !this.password) {
      await this.showAlert('Email dan Password wajib diisi');
      return;
    }
    try {
      this.isLoading = true;
      await createUserWithEmailAndPassword(auth, this.email.trim(), this.password);
      await this.showAlert('Akun berhasil dibuat! Silakan login.');
    } catch (error: any) {
      await this.showAlert(error?.message || 'Register gagal');
    } finally {
      this.isLoading = false;
    }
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