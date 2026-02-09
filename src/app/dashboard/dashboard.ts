import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Router, RouterModule } from '@angular/router';
import { catchError, finalize, timeout } from 'rxjs/operators';
import { of } from 'rxjs';
import { ProfilePhoto } from '../profile-photo/profile-photo';
import { CardSlider } from '../card-slider/card-slider';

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

interface Transaction {
  id?: number;
  transaction_id: string;
  description: string;
  credit_amt: number;
  debit_amt: number;
  type: string;
  amount: number;
  deposite_type: string;
  expense_type: string;
  time: string;
  date?: string;
  created_at?: string;
}

interface Stats {
  total: number;
  deposit: number;
  expense: number;
}

interface ExpenseBreakdown {
  category: string;
  amount: number;
  count: number;
  percentage: string;
  change: {
    value: number;
    direction: string;
  };
}

interface Alert {
  show: boolean;
  message: string;
  type: string;
}

interface NewTransaction {
  description: string;
  transactionType: string;
  amount: string;
  deposite_type: string;
  expense_type: string;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, ProfilePhoto, CardSlider],
  templateUrl: './dashboard.html',
  styleUrls: ['./dashboard.css']
})
export class Dashboard implements OnInit {
  // Configuration
  private readonly API_BASE_URL = 'http://127.0.0.1:8000';

  // User data
  customerName: string = 'Customer';
  customerId: number | null = null;
  loading: boolean = false;
  showAddForm: boolean = false;
  formType: string = 'credit';

  // Goals
  goals: Goal[] = [];
  goalsLoading: boolean = false;

  // Alert system
  alert: Alert = { show: false, message: '', type: '' };

  // Stats
  stats: Stats = {
    total: 0,
    deposit: 0,
    expense: 0
  };

  // Transactions
  transactions: Transaction[] = [];
  newTransaction: NewTransaction = {
    description: '',
    transactionType: 'credit',
    amount: '',
    deposite_type: 'other',
    expense_type: 'other'
  };

  // Expense breakdown
  expenseBreakdown: ExpenseBreakdown[] = [];

  // CSV Import
  showImportForm = false;
  selectedFile: File | null = null;

  constructor(
    private http: HttpClient,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadUserData();
    this.loadGoals();
  }

  // Load user data from localStorage
  loadUserData(): void {
    const customerData = localStorage.getItem('customer');
    console.log('Customer data from localStorage:', customerData);

    if (!customerData) {
      console.log('No customer data found, redirecting to login...');
      this.router.navigate(['/']);
      return;
    }

    try {
      const customer = JSON.parse(customerData);
      this.customerName = customer.name || 'Customer';
      this.customerId = customer.id;
      console.log('Logged in user:', customer.name, 'ID:', customer.id);
      this.cdr.detectChanges();

      if (this.customerId) {
        this.loadTransactions();
      } else {
        console.error('Customer ID is missing');
        this.loading = false;
        this.cdr.detectChanges();
      }
    } catch (e) {
      console.error('Error parsing customer data:', e);
      this.router.navigate(['/']);
    }
  }

  /**
   * Load goals from localStorage
   */
  loadGoals(): void {
    this.goalsLoading = true;
    this.cdr.detectChanges();
    
    setTimeout(() => {
      try {
        const storedGoals = localStorage.getItem('goals');
        
        if (storedGoals) {
          const allGoals: Goal[] = JSON.parse(storedGoals);
          // Show all goals
          this.goals = allGoals;
          console.log('Loaded', this.goals.length, 'goals for dashboard');
        } else {
          this.goals = [];
          console.log('No goals found in localStorage');
        }
      } catch (error) {
        console.error('Error loading goals:', error);
        this.goals = [];
      } finally {
        this.goalsLoading = false;
        this.cdr.detectChanges();
      }
    }, 300);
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
  getGoalProgressColor(goal: Goal): string {
    const progress = this.getGoalProgress(goal);
    if (progress >= 100) return '#10b981'; // Green - Completed
    if (progress >= 75) return '#2dd4bf';  // Teal - Almost there
    if (progress >= 50) return '#3b82f6';  // Blue - Halfway
    if (progress >= 25) return '#f59e0b';  // Orange - Getting started
    return '#ef4444'; // Red - Just started
  }

  /**
   * Get category icon for goals
   */
  getGoalCategoryIcon(category: string): string {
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
   * Get category colors for goals
   */
  getGoalCategoryColor(category: string): { bg: string; icon: string } {
    const colors: { [key: string]: { bg: string; icon: string } } = {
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
  getGoalDaysRemaining(targetDate?: string): string {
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
   * Navigate to goals page
   */
  goToGoals(): void {
    this.router.navigate(['/goals']);
  }

  // Show alert function
  showAlert(message: string, type: string): void {
    this.alert = {
      show: true,
      message: message,
      type: type
    };
    this.cdr.detectChanges();

    setTimeout(() => {
      this.alert.show = false;
      this.cdr.detectChanges();
    }, 3000);
  }

  // Format currency for display
  formatCurrency(amount: number): string {
    return amount.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  // Calculate progress percentage for goal ring
  getProgressPercentage(): number {
    if (this.stats.deposit === 0) return 0;
    const remaining = this.stats.total;
    const percentage = (remaining / this.stats.deposit) * 100;
    return Math.max(0, Math.min(100, percentage));
  }

  // Calculate stroke offset for SVG ring
  getStrokeDashoffset(): number {
    const percentage = this.getProgressPercentage();
    return 283 - (283 * percentage / 100);
  }

  // Helper function to get icon for category
  getCategoryIcon(category: string): string {
    const icons: { [key: string]: string } = {
      'food': 'fa-utensils',
      'transport': 'fa-car',
      'shopping': 'fa-shopping-cart',
      'bills': 'fa-file-invoice',
      'entertainment': 'fa-film',
      'health': 'fa-heartbeat',
      'education': 'fa-graduation-cap',
      'other': 'fa-ellipsis-h'
    };
    return icons[category] || 'fa-ellipsis-h';
  }

  // Helper for random change
  private getRandomChange(): { value: number; direction: string } {
    const change = parseFloat((Math.random() * 30 - 15).toFixed(0));
    return {
      value: Math.abs(change),
      direction: change > 0 ? 'increase' : 'decrease'
    };
  }

  // Calculate expense breakdown from transactions
  calculateExpenseBreakdown(): void {
    const breakdown: { [key: string]: { category: string; amount: number; count: number } } = {};

    this.transactions.forEach((txn) => {
      if (txn.debit_amt > 0) {
        const category = txn.expense_type || 'other';
        if (!breakdown[category]) {
          breakdown[category] = {
            category: category,
            amount: 0,
            count: 0
          };
        }
        breakdown[category].amount += parseFloat(String(txn.debit_amt));
        breakdown[category].count += 1;
      }
    });

    this.expenseBreakdown = Object.values(breakdown).map((item) => {
      const percentage = this.stats.expense > 0
        ? ((item.amount / this.stats.expense) * 100).toFixed(1)
        : '0';

      return {
        category: item.category,
        amount: item.amount,
        count: item.count,
        percentage: percentage,
        change: this.getRandomChange()
      };
    });

    this.expenseBreakdown.sort((a, b) => b.amount - a.amount);
    console.log('Expense breakdown calculated:', this.expenseBreakdown.length, 'categories');
  }

  // Generate unique transaction ID
  private generateTransactionId(): string {
    const timestamp = Date.now();
    const random = Math.floor(Math.random() * 1000);
    return 'TXN' + timestamp + random;
  }

  // Load all transactions from backend
  loadTransactions(): void {
    if (!this.customerId) {
      console.error('Customer ID not found');
      this.loading = false;
      this.transactions = [];
      this.calculateStats();
      this.calculateExpenseBreakdown();
      this.cdr.detectChanges();
      return;
    }

    this.loading = true;
    this.cdr.detectChanges();
    
    // ✅ CORRECT: GET /transactions/<customer_id>/
    const requestUrl = `${this.API_BASE_URL}/transactions/${this.customerId}/`;
    console.log('Loading transactions from:', requestUrl);

    this.http.get<any[]>(requestUrl)
      .pipe(
        timeout(10000),
        catchError((error) => {
          console.error('Error loading transactions:', error);
          return of([]);
        }),
        finalize(() => {
          this.loading = false;
          console.log('Loading complete, loading state:', this.loading);
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (response) => {
          console.log('Success - Response received:', response);

          if (!Array.isArray(response)) {
            console.error('Response is not an array');
            this.transactions = [];
            this.calculateStats();
            this.calculateExpenseBreakdown();
            this.cdr.detectChanges();
            return;
          }

          this.transactions = response.map((txn: any) => ({
            id: txn.id,
            transaction_id: txn.transaction_id,
            description: txn.description,
            credit_amt: parseFloat(txn.credit_amt) || 0,
            debit_amt: parseFloat(txn.debit_amt) || 0,
            type: (parseFloat(txn.credit_amt) || 0) > 0 ? 'Credit' : 'Debit',
            amount: (parseFloat(txn.credit_amt) || 0) > 0 ? parseFloat(txn.credit_amt) : parseFloat(txn.debit_amt),
            deposite_type: txn.deposite_type || 'other',
            expense_type: txn.expense_type || 'other',
            time: this.formatDateTime(txn.date || txn.created_at)
          }));

          this.calculateStats();
          this.calculateExpenseBreakdown();
          this.cdr.detectChanges();
          console.log('Loaded', this.transactions.length, 'transactions');
        },
        error: (error) => {
          console.error('Subscription error:', error);
          this.transactions = [];
          this.calculateStats();
          this.calculateExpenseBreakdown();
          
          if (error.status === 0) {
            this.showAlert('Cannot connect to server. Please check if backend is running.', 'error');
          } else if (error.status === 404) {
            this.showAlert('Transaction endpoint not found.', 'error');
          } else {
            this.showAlert('Failed to load transactions.', 'error');
          }
        }
      });
  }

  // Format datetime to readable format
  private formatDateTime(dateString: string): string {
    if (!dateString) return '';
    try {
      const date = new Date(dateString);
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');
      return `${year}-${month}-${day} ${hours}:${minutes}`;
    } catch (e) {
      console.error('Error formatting date:', e);
      return dateString;
    }
  }

  // Calculate statistics from transactions
  calculateStats(): void {
    this.stats.total = 0;
    this.stats.deposit = 0;
    this.stats.expense = 0;

    this.transactions.forEach((transaction) => {
      const creditAmt = parseFloat(String(transaction.credit_amt)) || 0;
      const debitAmt = parseFloat(String(transaction.debit_amt)) || 0;

      this.stats.deposit += creditAmt;
      this.stats.expense += debitAmt;
    });

    this.stats.total = this.stats.deposit - this.stats.expense;
    console.log('Stats calculated:', this.stats);
  }

  // Toggle add transaction form
  toggleAddForm(): void {
    this.showAddForm = !this.showAddForm;
    if (!this.showAddForm) {
      this.resetForm();
    }
    // Close import form if open
    if (this.showAddForm) {
      this.showImportForm = false;
    }
    this.cdr.detectChanges();
  }

  // Reset form
  resetForm(): void {
    this.newTransaction = {
      description: '',
      transactionType: 'credit',
      amount: '',
      deposite_type: 'other',
      expense_type: 'other'
    };
    this.cdr.detectChanges();
  }

  // Add new transaction
  addTransaction(): void {
    if (!this.newTransaction.description || !this.newTransaction.amount) {
      this.showAlert('Please fill all required fields', 'error');
      return;
    }

    if (parseFloat(this.newTransaction.amount) <= 0) {
      this.showAlert('Amount must be greater than 0', 'error');
      return;
    }

    if (!this.customerId) {
      this.showAlert('Customer ID not found. Please login again.', 'error');
      return;
    }

    this.loading = true;
    this.cdr.detectChanges();

    const transactionData = {
      transaction_id: this.generateTransactionId(),
      description: this.newTransaction.description,
      credit_amt: this.newTransaction.transactionType === 'credit' ? parseFloat(this.newTransaction.amount) : 0,
      debit_amt: this.newTransaction.transactionType === 'debit' ? parseFloat(this.newTransaction.amount) : 0,
      deposite_type: this.newTransaction.transactionType === 'credit' ? this.newTransaction.deposite_type : 'other',
      expense_type: this.newTransaction.transactionType === 'debit' ? this.newTransaction.expense_type : 'other',
      customer_id: this.customerId
    };

    console.log('Adding transaction:', transactionData);

    const headers = new HttpHeaders({
      'Content-Type': 'application/json'
    });

    // ✅ CORRECT: POST /transaction/ (for single JSON transaction)
    this.http.post(`${this.API_BASE_URL}/transaction/`, transactionData, { headers })
      .pipe(
        timeout(10000),
        catchError((error) => {
          console.error('Error adding transaction:', error);
          throw error;
        }),
        finalize(() => {
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (response) => {
          console.log('Transaction added successfully:', response);
          this.showAlert('Transaction added successfully!', 'success');
          this.resetForm();
          this.showAddForm = false;
          this.cdr.detectChanges();
          this.loadTransactions();
        },
        error: (error) => {
          console.error('Error adding transaction:', error);
          this.loading = false;
          this.cdr.detectChanges();
          
          if (error.status === 0) {
            this.showAlert('Cannot connect to server.', 'error');
          } else if (error.error && error.error.error) {
            this.showAlert('Error: ' + JSON.stringify(error.error), 'error');
          } else {
            this.showAlert('Failed to add transaction. Please try again.', 'error');
          }
        }
      });
  }

  // Watch for transaction type changes
  onTransactionTypeChange(): void {
    if (this.newTransaction.transactionType === 'credit') {
      this.newTransaction.expense_type = 'other';
    } else {
      this.newTransaction.deposite_type = 'other';
    }
    this.cdr.detectChanges();
  }

  // Logout function
  customer_logout(): void {
    console.log("Logging out...");
    localStorage.removeItem('access');
    localStorage.removeItem('refresh');
    localStorage.removeItem('customer');
    localStorage.clear();
    this.router.navigate(['/']);
  }

  goToProfile(): void {
    this.router.navigate(['/profile']);
  }

  get totalTransactionCount(): number {
    return this.transactions?.length || 0;
  }

  get depositTransactionCount(): number {
    return this.transactions?.filter(t => t.type === 'Credit').length || 0;
  }

  get expenseTransactionCount(): number {
    return this.transactions?.filter(t => t.type === 'Debit').length || 0;
  }

  // ============================================
  // CSV IMPORT METHODS - CORRECTED
  // ============================================

  toggleImportForm(): void {
    this.showImportForm = !this.showImportForm;
    // Close add form if open
    if (this.showImportForm) {
      this.showAddForm = false;
    }
    this.selectedFile = null;
    this.cdr.detectChanges();
  }

  onFileSelected(event: any): void {
    const file = event.target.files[0];

    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.csv')) {
      this.showAlert('Only CSV files are allowed', 'error');
      this.selectedFile = null;
      return;
    }

    this.selectedFile = file;
    console.log('File selected:', file.name);
  }

  uploadCSV(): void {
    if (!this.selectedFile) {
      this.showAlert('Please select a CSV file', 'error');
      return;
    }

    if (!this.customerId) {
      this.showAlert('Customer ID not found. Please login again.', 'error');
      return;
    }

    this.loading = true;
    this.cdr.detectChanges();

    const formData = new FormData();
    formData.append('file', this.selectedFile);
    formData.append('customer_id', this.customerId.toString());

    console.log('Uploading CSV for customer:', this.customerId);
    console.log('FormData contents:', {
      file: this.selectedFile.name,
      customer_id: this.customerId
    });

    // ✅ CORRECT: POST /transaction/ (same endpoint, but with FormData instead of JSON)
    // Backend detects 'file' in request.FILES and routes to CSV handler
    this.http.post<any>(`${this.API_BASE_URL}/transaction/`, formData)
      .pipe(
        timeout(30000), // 30 seconds timeout for file upload
        catchError((error) => {
          console.error('Error uploading CSV:', error);
          throw error;
        }),
        finalize(() => {
          this.loading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (response) => {
          console.log('CSV upload successful:', response);
          
          const recordsCount = response.records_created || response.count || 0;
          const totalRows = response.total_rows || recordsCount;
          const errors = response.errors || [];
          
          // Show detailed message
          if (errors.length > 0) {
            this.showAlert(
              `Import completed: ${recordsCount}/${totalRows} records created. ${errors.length} errors occurred.`, 
              'warning'
            );
            console.warn('Import errors:', errors);
          } else {
            this.showAlert(
              `${recordsCount} transactions imported successfully!`, 
              'success'
            );
          }
          
          this.showImportForm = false;
          this.selectedFile = null;
          
          // Reload transactions to show imported data
          this.loadTransactions();
        },
        error: (error) => {
          console.error('CSV upload error:', error);
          
          if (error.status === 0) {
            this.showAlert('Cannot connect to server. Please check if backend is running.', 'error');
          } else if (error.status === 400) {
            const errorMsg = error.error?.error || error.error?.message || 'Invalid CSV format';
            this.showAlert(errorMsg, 'error');
          } else if (error.status === 404) {
            this.showAlert('Customer not found. Please check customer ID.', 'error');
          } else {
            this.showAlert('CSV upload failed. Please try again.', 'error');
          }
        }
      });
  }
}