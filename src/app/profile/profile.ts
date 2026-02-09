import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Router, RouterModule } from '@angular/router';
import { ProfilePhoto } from '../profile-photo/profile-photo';

interface Customer {
  id: number;
  name: string;
  email: string;
  phone: string;
  type: string;
}

interface Alert {
  show: boolean;
  message: string;
  type: 'success' | 'error';
}

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, RouterModule, ProfilePhoto],
  templateUrl: './profile.html',
  styleUrls: ['./profile.css']
})
export class Profile implements OnInit {

  private API_BASE_URL = 'http://127.0.0.1:8000/customer';
  customerId: number | null = null;

  customer: Customer = {
    id: 0,
    name: '-',
    email: '-',
    phone: '-',
    type: '-'
  };
  
  alert: Alert = {
    show: false,
    message: '',
    type: 'success'
  };

  constructor(
    private router: Router,
    private cdr: ChangeDetectorRef,
    private http:HttpClient
  ) {}

  ngOnInit(): void {
    this.loadCustomerData();
  }

  // Load customer data from localStorage
  loadCustomerData(): void {
    const customerData = localStorage.getItem('customer');

    if (!customerData) {
      console.error('Customer data not found');
      this.showMessage('Customer data not found. Please log in again.', 'error');
      setTimeout(() => {
        this.router.navigate(['/']);
      }, 2000);
      return;
    }

    try {
      const parsedCustomer = JSON.parse(customerData);
      this.customerId = parsedCustomer.id

      const requestUrl = `${this.API_BASE_URL}/${this.customerId}/`;
      console.log('Loading customer data from:', requestUrl);
      this.http.get<any>(requestUrl)
      .subscribe({
          next: (response) => {
              const fetchedCustomerData = response
            
            this.customer = {
              id: parsedCustomer.id,
              name: parsedCustomer.name || '-',
              email: fetchedCustomerData.email || '-',
              phone: fetchedCustomerData.phone || '-',
              type: fetchedCustomerData.type || '-'
            };
            
            console.log('Loaded customer:', this.customer);
            this.cdr.detectChanges();
          },
        error: (err) => {
          console.error('Failed to load customer data', err);
        }
      });
    } catch (error) {
      console.error('Error parsing customer data:', error);
      this.showMessage('Error loading customer data.', 'error');
    }
  }

  // Handle upload success
  onUploadSuccess(imageData: string): void {
    this.showMessage('Profile image updated successfully!', 'success');
    console.log('Image uploaded successfully');
  }

  // Handle upload error
  onUploadError(error: string): void {
    this.showMessage(error, 'error');
  }

  // Handle image loaded
  onImageLoaded(imageData: string): void {
    console.log('Image loaded successfully');
  }

  // Show message
  showMessage(message: string, type: 'success' | 'error'): void {
    this.alert = {
      show: true,
      message: message,
      type: type
    };
    this.cdr.detectChanges();

    setTimeout(() => {
      this.alert.show = false;
      this.cdr.detectChanges();
    }, 5000);
  }

  // Navigate back to dashboard
  goToDashboard(): void {
    this.router.navigate(['/dashboard']);
  }

  // Logout
  logout(): void {
    console.log('Logging out...');
    localStorage.removeItem('access');
    localStorage.removeItem('refresh');
    localStorage.removeItem('customer');
    localStorage.removeItem('profileImage');
    this.router.navigate(['/']);
  }
}