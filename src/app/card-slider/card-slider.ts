import { Component, Input, OnDestroy, AfterViewInit, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-card-slider',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './card-slider.html',
  styleUrls: ['./card-slider.css']
})
export class CardSlider implements AfterViewInit, OnDestroy {
  
  // Configuration inputs
  @Input() autoSlide = true;
  @Input() interval = 3000; // milliseconds
  @Input() showControls = true;
  @Input() showDots = true;
  @Input() transitionDuration = 400; // milliseconds
  
  @ViewChild('sliderTrack', { static: false }) sliderTrack!: ElementRef;

  currentIndex = 0;
  totalSlides = 0;
  slides: number[] = [];
  private autoSlideTimer: any;
  isTransitioning = false;

  ngAfterViewInit(): void {
    // Wait for DOM to be fully rendered
    setTimeout(() => {
      this.initializeSlider();
    }, 0);
  }

  private initializeSlider(): void {
    if (this.sliderTrack && this.sliderTrack.nativeElement) {
      const track = this.sliderTrack.nativeElement;
      this.totalSlides = track.children.length;
      
      if (this.totalSlides > 0) {
        this.slides = Array.from({ length: this.totalSlides }, (_, i) => i);
        
        // Start auto-slide if enabled and there's more than 1 slide
        if (this.autoSlide && this.totalSlides > 1) {
          this.startAutoSlide();
        }
      }
    }
  }

  startAutoSlide(): void {
    this.stopAutoSlide(); // Clear any existing timer
    if (this.totalSlides > 1) {
      this.autoSlideTimer = setInterval(() => {
        this.next();
      }, this.interval);
    }
  }

  stopAutoSlide(): void {
    if (this.autoSlideTimer) {
      clearInterval(this.autoSlideTimer);
      this.autoSlideTimer = null;
    }
  }

  next(): void {
    if (this.isTransitioning || this.totalSlides === 0) return;
    
    this.isTransitioning = true;
    this.currentIndex = (this.currentIndex + 1) % this.totalSlides;
    
    setTimeout(() => {
      this.isTransitioning = false;
    }, this.transitionDuration);
  }

  prev(): void {
    if (this.isTransitioning || this.totalSlides === 0) return;
    
    this.isTransitioning = true;
    this.currentIndex = (this.currentIndex - 1 + this.totalSlides) % this.totalSlides;
    
    setTimeout(() => {
      this.isTransitioning = false;
    }, this.transitionDuration);
  }

  goTo(index: number): void {
    if (this.isTransitioning || index === this.currentIndex || index < 0 || index >= this.totalSlides) {
      return;
    }
    
    this.isTransitioning = true;
    this.currentIndex = index;
    
    setTimeout(() => {
      this.isTransitioning = false;
    }, this.transitionDuration);
  }

  onMouseEnter(): void {
    if (this.autoSlide) {
      this.stopAutoSlide();
    }
  }

  onMouseLeave(): void {
    if (this.autoSlide && this.totalSlides > 1) {
      this.startAutoSlide();
    }
  }

  ngOnDestroy(): void {
    this.stopAutoSlide();
  }

  // Utility method to get transform value
  getTransformValue(): string {
    return `translateX(-${this.currentIndex * 100}%)`;
  }

  // Utility method to get transition duration in CSS format
  getTransitionDuration(): string {
    return `${this.transitionDuration}ms`;
  }
}