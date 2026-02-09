import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { finalize } from 'rxjs/operators';

// Goal Interface
export interface Goal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  category: 'savings' | 'investment' | 'purchase' | 'travel' | 'education' | 'health' | 'other';
  targetDate?: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

// Category Color Interface
interface CategoryColor {
  bg: string;
  icon: string;
}

@Component({
  selector: 'app-goals',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './goals.html',
  styleUrls: ['./goals.css']
})
export class Goals implements OnInit {
  // Component State
  goals: Goal[] = [];
  goalForm!: FormGroup;
  showGoalForm = false;
  showUpdateModal = false;
  selectedGoal: Goal | null = null;
  updateAmount: number = 0;
  
  // Loading States
  isLoading = false;
  isCreating = false;
  isUpdating = false;
  
  // Toast Notification
  showToast = false;
  toastMessage = '';
  toastType: 'success' | 'error' = 'success';
  
  // Quick Amount Options
  quickAmounts = [100, 500, 1000, 5000];
  
  // Minimum Date (Today)
  minDate: string;

  constructor(
    private router: Router,
    private fb: FormBuilder,
    private cdr: ChangeDetectorRef
  ) {
    // Set minimum date to today
    const today = new Date();
    this.minDate = today.toISOString().split('T')[0];
  }

  ngOnInit(): void {
    this.initializeForm();
    this.loadGoals();
  }

  /**
   * Initialize the goal form with validators
   */
  initializeForm(): void {
    this.goalForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(3)]],
      targetAmount: [null, [Validators.required, Validators.min(1)]],
      currentAmount: [0, [Validators.min(0)]],
      category: ['savings'],
      targetDate: [''],
      description: ['']
    });
  }

  /**
   * Load goals from localStorage - FIXED VERSION
   */
  loadGoals(): void {
    this.isLoading = true;
    this.cdr.detectChanges(); // Force change detection to show loading state
    
    // Simulate API call delay
    setTimeout(() => {
      try {
        const storedGoals = localStorage.getItem('goals');
        
        if (storedGoals) {
          try {
            this.goals = JSON.parse(storedGoals);
            console.log('Loaded', this.goals.length, 'goals from localStorage');
          } catch (error) {
            console.error('Error parsing stored goals:', error);
            this.goals = this.getDefaultGoals();
            this.saveGoals();
          }
        } else {
          // Demo goals for first-time users
          console.log('No stored goals found, creating default goals');
          this.goals = this.getDefaultGoals();
          this.saveGoals();
        }
      } catch (error) {
        console.error('Error in loadGoals:', error);
        this.goals = [];
      } finally {
        // CRITICAL: Always set loading to false
        this.isLoading = false;
        this.cdr.detectChanges(); // Force change detection to hide loading state
        console.log('Loading complete, isLoading:', this.isLoading);
      }
    }, 500);
  }

  /**
   * Get default demo goals
   */
  private getDefaultGoals(): Goal[] {
    return [
      {
        id: this.generateId(),
        name: 'Emergency Fund',
        targetAmount: 50000,
        currentAmount: 15000,
        category: 'savings',
        targetDate: '2026-06-30',
        description: 'Build 6 months of expenses',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      },
      {
        id: this.generateId(),
        name: 'New Laptop',
        targetAmount: 80000,
        currentAmount: 45000,
        category: 'purchase',
        targetDate: '2026-04-30',
        description: 'MacBook Pro for work',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      },
      {
        id: this.generateId(),
        name: 'Vacation to Goa',
        targetAmount: 30000,
        currentAmount: 8000,
        category: 'travel',
        targetDate: '2026-12-31',
        description: 'Beach vacation with family',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }
    ];
  }

  /**
   * Save goals to localStorage
   */
  saveGoals(): void {
    try {
      localStorage.setItem('goals', JSON.stringify(this.goals));
      console.log('Goals saved to localStorage');
    } catch (error) {
      console.error('Error saving goals to localStorage:', error);
      this.showToastMessage('Error saving goals', 'error');
    }
  }

  /**
   * Toggle the goal form visibility
   */
  toggleGoalForm(): void {
    this.showGoalForm = !this.showGoalForm;
    if (!this.showGoalForm) {
      this.goalForm.reset({
        name: '',
        targetAmount: null,
        currentAmount: 0,
        category: 'savings',
        targetDate: '',
        description: ''
      });
    }
    this.cdr.detectChanges();
  }

  /**
   * Create a new goal - FIXED VERSION
   */
  createGoal(): void {
    if (this.goalForm.invalid) {
      Object.keys(this.goalForm.controls).forEach(key => {
        this.goalForm.get(key)?.markAsTouched();
      });
      this.cdr.detectChanges();
      return;
    }

    const formValue = this.goalForm.value;
    
    // Validate current amount doesn't exceed target
    if (formValue.currentAmount > formValue.targetAmount) {
      this.showToastMessage('Current amount cannot exceed target amount', 'error');
      return;
    }

    this.isCreating = true;
    this.cdr.detectChanges(); // Show creating state immediately

    // Simulate API call
    setTimeout(() => {
      try {
        const newGoal: Goal = {
          id: this.generateId(),
          name: formValue.name,
          targetAmount: formValue.targetAmount,
          currentAmount: formValue.currentAmount || 0,
          category: formValue.category,
          targetDate: formValue.targetDate || undefined,
          description: formValue.description || undefined,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };

        this.goals.unshift(newGoal);
        this.saveGoals();
        
        this.goalForm.reset({
          name: '',
          targetAmount: null,
          currentAmount: 0,
          category: 'savings',
          targetDate: '',
          description: ''
        });
        
        this.showGoalForm = false;
        this.showToastMessage('Goal created successfully!', 'success');
        
        console.log('Goal created:', newGoal.name);
      } catch (error) {
        console.error('Error creating goal:', error);
        this.showToastMessage('Error creating goal', 'error');
      } finally {
        // CRITICAL: Always set loading to false
        this.isCreating = false;
        this.cdr.detectChanges();
        console.log('Create complete, isCreating:', this.isCreating);
      }
    }, 500);
  }

  /**
   * Open update modal for a goal
   */
  openUpdateModal(goal: Goal): void {
    this.selectedGoal = { ...goal };
    this.updateAmount = 0;
    this.showUpdateModal = true;
    this.cdr.detectChanges();
  }

  /**
   * Close update modal
   */
  closeUpdateModal(): void {
    this.showUpdateModal = false;
    this.selectedGoal = null;
    this.updateAmount = 0;
    this.cdr.detectChanges();
  }

  /**
   * Update goal progress - FIXED VERSION
   */
  updateGoalProgress(): void {
    if (!this.selectedGoal || !this.updateAmount || this.updateAmount <= 0) {
      this.showToastMessage('Please enter a valid amount', 'error');
      return;
    }

    const newAmount = this.selectedGoal.currentAmount + this.updateAmount;

    if (newAmount > this.selectedGoal.targetAmount) {
      this.showToastMessage('Amount exceeds target goal', 'error');
      return;
    }

    this.isUpdating = true;
    this.cdr.detectChanges(); // Show updating state immediately

    setTimeout(() => {
      try {
        const goalIndex = this.goals.findIndex(g => g.id === this.selectedGoal!.id);
        
        if (goalIndex !== -1) {
          this.goals[goalIndex].currentAmount = newAmount;
          this.goals[goalIndex].updatedAt = new Date().toISOString();
          
          this.saveGoals();
          
          if (newAmount >= this.goals[goalIndex].targetAmount) {
            this.showToastMessage('🎉 Congratulations! Goal achieved!', 'success');
          } else {
            this.showToastMessage('Goal progress updated successfully!', 'success');
          }
          
          console.log('Goal updated:', this.goals[goalIndex].name, 'new amount:', newAmount);
        }
      } catch (error) {
        console.error('Error updating goal:', error);
        this.showToastMessage('Error updating goal', 'error');
      } finally {
        // CRITICAL: Always set loading to false
        this.isUpdating = false;
        this.cdr.detectChanges();
        console.log('Update complete, isUpdating:', this.isUpdating);
        this.closeUpdateModal();
      }
    }, 500);
  }

  /**
   * Edit a goal (placeholder - implement as needed)
   */
  editGoal(goal: Goal): void {
    // Implement edit functionality
    this.showToastMessage('Edit feature coming soon!', 'success');
  }

  /**
   * Delete a goal - FIXED VERSION
   */
  deleteGoal(goalId: string): void {
    if (!confirm('Are you sure you want to delete this goal?')) {
      return;
    }

    try {
      const goalIndex = this.goals.findIndex(g => g.id === goalId);
      
      if (goalIndex !== -1) {
        const deletedGoal = this.goals[goalIndex];
        this.goals.splice(goalIndex, 1);
        this.saveGoals();
        this.cdr.detectChanges();
        this.showToastMessage('Goal deleted successfully', 'success');
        console.log('Goal deleted:', deletedGoal.name);
      }
    } catch (error) {
      console.error('Error deleting goal:', error);
      this.showToastMessage('Error deleting goal', 'error');
    }
  }

  /**
   * Calculate goal progress percentage
   */
  getGoalProgress(goal: Goal): number {
    if (!goal || !goal.targetAmount) return 0;
    const progress = (goal.currentAmount / goal.targetAmount) * 100;
    return Math.min(Math.round(progress), 100);
  }

  /**
   * Get progress color based on percentage
   */
  getProgressColor(goal: Goal): string {
    const progress = this.getGoalProgress(goal);
    if (progress >= 100) return '#10b981'; // Green - Completed
    if (progress >= 75) return '#2dd4bf';  // Teal - Almost there
    if (progress >= 50) return '#3b82f6';  // Blue - Halfway
    if (progress >= 25) return '#f59e0b';  // Orange - Getting started
    return '#ef4444'; // Red - Just started
  }

  /**
   * Get category icon
   */
  getCategoryIcon(category: string): string {
    const icons: { [key: string]: string } = {
      'savings': 'fa-piggy-bank',
      'investment': 'fa-chart-line',
      'purchase': 'fa-shopping-cart',
      'travel': 'fa-plane',
      'education': 'fa-graduation-cap',
      'health': 'fa-heartbeat',
      'other': 'fa-star'
    };
    return icons[category] || 'fa-bullseye';
  }

  /**
   * Get category colors
   */
  getCategoryColor(category: string): CategoryColor {
    const colors: { [key: string]: CategoryColor } = {
      'savings': { bg: '#d1fae5', icon: '#10b981' },
      'investment': { bg: '#dbeafe', icon: '#3b82f6' },
      'purchase': { bg: '#fef3c7', icon: '#f59e0b' },
      'travel': { bg: '#e0e7ff', icon: '#6366f1' },
      'education': { bg: '#fce7f3', icon: '#ec4899' },
      'health': { bg: '#fed7aa', icon: '#ea580c' },
      'other': { bg: '#f3e8ff', icon: '#a855f7' }
    };
    return colors[category] || { bg: '#e2e8f0', icon: '#64748b' };
  }

  /**
   * Get days remaining until target date
   */
  getDaysRemaining(targetDate?: string): string {
    if (!targetDate) return 'No deadline';

    const today = new Date();
    const target = new Date(targetDate);
    const diffTime = target.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) return 'Overdue';
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return '1 day left';
    if (diffDays <= 30) return `${diffDays} days left`;

    const months = Math.floor(diffDays / 30);
    if (months === 1) return '1 month left';
    return `${months} months left`;
  }

  /**
   * Get count of completed goals
   */
  getCompletedGoalsCount(): number {
    return this.goals.filter(g => this.getGoalProgress(g) >= 100).length;
  }

  /**
   * Get count of active goals
   */
  getActiveGoalsCount(): number {
    return this.goals.filter(g => this.getGoalProgress(g) < 100).length;
  }

  /**
   * Get total amount saved across all goals
   */
  getTotalSaved(): number {
    return this.goals.reduce((sum, goal) => sum + goal.currentAmount, 0);
  }

  /**
   * Show toast notification - FIXED VERSION
   */
  showToastMessage(message: string, type: 'success' | 'error'): void {
    this.toastMessage = message;
    this.toastType = type;
    this.showToast = true;
    this.cdr.detectChanges(); // Force change detection to show toast

    setTimeout(() => {
      this.showToast = false;
      this.cdr.detectChanges(); // Force change detection to hide toast
    }, 3000);
  }

  /**
   * Generate unique ID
   */
  private generateId(): string {
    return 'goal_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

    // Navigate back to dashboard
  goToDashboard(): void {
    this.router.navigate(['/dashboard']);
  }
}