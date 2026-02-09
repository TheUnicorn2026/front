import { Component, Input, Output, EventEmitter, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { catchError, finalize, timeout } from 'rxjs/operators';
import { of } from 'rxjs';

@Component({
  selector: 'app-profile-photo',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './profile-photo.html',
  styleUrls: ['./profile-photo.css']
})
export class ProfilePhoto implements OnInit {
  // Configuration inputs
  @Input() size: 'verysmall' | 'small' | 'medium' | 'large' = 'medium';
  @Input() showCameraIcon: boolean = true;
  @Input() editable: boolean = true;
  @Input() borderColor: string = '#2dd4bf';
  @Input() placeholderIcon: string = '👤';
  
  // Auto-fetch configuration
  @Input() autoFetch: boolean = false;
  @Input() customerId: number | null = null;
  @Input() apiBaseUrl: string = 'http://127.0.0.1:8000';
  
  // Manual image URL (if you want to pass it directly instead of auto-fetching)
  @Input() imageUrl: string | null = null;
  
  // Upload configuration
  @Input() enableUpload: boolean = false;
  @Input() maxFileSizeMB: number = 5;
  @Input() acceptedFormats: string = 'image/*';
  
  // Output events
  @Output() photoClick = new EventEmitter<void>();
  @Output() cameraClick = new EventEmitter<void>();
  @Output() uploadSuccess = new EventEmitter<string>();
  @Output() uploadError = new EventEmitter<string>();
  @Output() imageLoaded = new EventEmitter<string>();
  
  // Internal state
  profileImageSrc: string | null = null;
  loading: boolean = false;
  uploading: boolean = false;
  selectedFile: File | null = null;
  
  constructor(
    private http: HttpClient,
    private cdr: ChangeDetectorRef
  ) {}
  
  ngOnInit(): void {
    // Priority 1: Use provided imageUrl if available
    if (this.imageUrl) {
      this.profileImageSrc = this.imageUrl;
      this.imageLoaded.emit(this.imageUrl);
      return;
    }
    
    // Priority 2: Auto-fetch from API if enabled and customerId provided
    if (this.autoFetch && this.customerId) {
      this.fetchProfileImage();
      return;
    }
    
    // Priority 3: Load from localStorage
    this.loadFromLocalStorage();
  }
  
  // Computed property for showing placeholder
  get showPlaceholder(): boolean {
    return !this.profileImageSrc;
  }
  
  // Get size class
  get sizeClass(): string {
    return `size-${this.size}`;
  }
  
  // Fetch profile image from API
  fetchProfileImage(): void {
    if (!this.customerId) {
      console.warn('No customerId provided for fetching profile image');
      return;
    }
    
    this.loading = true;
    this.cdr.detectChanges();
    
    this.http.get<{ profile_image_base64?: string }>(
      `${this.apiBaseUrl}/customer/${this.customerId}/image-upload/`
    )
      .pipe(
        timeout(10000),
        catchError((error) => {
          console.error('Error fetching profile image:', error);
          return of({ profile_image_base64: undefined });
        }),
        finalize(() => {
          this.loading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (data) => {
          if (data.profile_image_base64) {
            this.profileImageSrc = data.profile_image_base64;
            this.saveToLocalStorage(data.profile_image_base64);
            this.imageLoaded.emit(data.profile_image_base64);
          }
        }
      });
  }
  
  // Load from localStorage
  loadFromLocalStorage(): void {
    const savedImage = localStorage.getItem('profileImage');
    if (savedImage) {
      this.profileImageSrc = savedImage;
      this.imageLoaded.emit(savedImage);
    }
  }
  
  // Save to localStorage
  saveToLocalStorage(imageData: string): void {
    try {
      localStorage.setItem('profileImage', imageData);
    } catch (error) {
      console.error('Error saving to localStorage:', error);
    }
  }
  
  // Handle photo click
  onPhotoClick(): void {
    if (this.editable) {
      this.photoClick.emit();
    }
  }
  
  // Handle camera icon click
  onCameraClick(event: Event): void {
    event.stopPropagation();
    
    if (this.editable) {
      if (this.enableUpload) {
        // Trigger built-in file input
        this.triggerFileInput();
      } else {
        // Emit event for parent to handle
        this.cameraClick.emit();
      }
    }
  }
  
  // Trigger file input
  triggerFileInput(): void {
    const fileInput = document.getElementById('profile-photo-file-input') as HTMLInputElement;
    if (fileInput) {
      fileInput.click();
    }
  }
  
  // Handle file selection
  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    
    if (!file) return;
    
    // Validate file type
    if (!file.type.startsWith('image/')) {
      this.uploadError.emit('Please select a valid image file.');
      return;
    }
    
    // Validate file size
    const fileSizeMB = file.size / (1024 * 1024);
    if (fileSizeMB > this.maxFileSizeMB) {
      this.uploadError.emit(`File size exceeds ${this.maxFileSizeMB}MB limit.`);
      return;
    }
    
    this.selectedFile = file;
    
    // Auto-upload if enabled
    if (this.enableUpload && this.customerId) {
      this.uploadImage();
    }
  }
  
  // Upload image to API
  uploadImage(): void {
    if (!this.selectedFile) {
      this.uploadError.emit('No file selected.');
      return;
    }
    
    if (!this.customerId) {
      this.uploadError.emit('Customer ID not found.');
      return;
    }
    
    this.uploading = true;
    this.loading = true;
    this.cdr.detectChanges();
    
    // Convert file to base64
    this.convertToBase64(this.selectedFile, (base64Image) => {
      const headers = new HttpHeaders({
        'Content-Type': 'application/json'
      });
      
      const body = {
        profile_image_base64: base64Image
      };
      
      this.http.post<{ success: boolean }>(
        `${this.apiBaseUrl}/customer/${this.customerId}/image-upload/`,
        body,
        { headers }
      )
        .pipe(
          timeout(15000),
          catchError((error) => {
            console.error('Upload error:', error);
            this.uploadError.emit('Failed to upload image. Please try again.');
            throw error;
          }),
          finalize(() => {
            this.uploading = false;
            this.loading = false;
            this.cdr.detectChanges();
          })
        )
        .subscribe({
          next: (data) => {
            if (data.success) {
              this.profileImageSrc = base64Image;
              this.saveToLocalStorage(base64Image);
              this.uploadSuccess.emit(base64Image);
              this.resetFileInput();
            } else {
              this.uploadError.emit('Upload failed. Please try again.');
            }
          },
          error: () => {
            // Error already handled in catchError
          }
        });
    });
  }
  
  // Convert file to base64
  private convertToBase64(file: File, callback: (base64: string) => void): void {
    const reader = new FileReader();
    reader.onloadend = () => {
      callback(reader.result as string);
    };
    reader.readAsDataURL(file);
  }
  
  // Reset file input
  private resetFileInput(): void {
    this.selectedFile = null;
    const fileInput = document.getElementById('profile-photo-file-input') as HTMLInputElement;
    if (fileInput) {
      fileInput.value = '';
    }
  }
  
  // Public method to manually refresh image
  public refresh(): void {
    if (this.autoFetch && this.customerId) {
      this.fetchProfileImage();
    } else {
      this.loadFromLocalStorage();
    }
  }
  
  // Public method to manually set image
  public setImage(imageUrl: string): void {
    this.profileImageSrc = imageUrl;
    this.saveToLocalStorage(imageUrl);
    this.cdr.detectChanges();
  }
  
  // Public method to clear image
  public clearImage(): void {
    this.profileImageSrc = null;
    localStorage.removeItem('profileImage');
    this.cdr.detectChanges();
  }
}