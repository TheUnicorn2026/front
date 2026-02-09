import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Router, RouterModule } from '@angular/router';
import { catchError, finalize, timeout } from 'rxjs/operators';
import { of } from 'rxjs';

interface Transaction {
  id?: number;
  transaction_id?: string;
  description: string;
  credit_amt: number;
  debit_amt: number;
  deposite_type?: string;
  expense_type?: string;
  date?: string;
  created_at?: string;
  time?: string;
}

interface Stats {
  total: number;
  deposit: number;
  expense: number;
}

interface CategoryBreakdown {
  name: string;
  amount: number;
  count: number;
  percentage: string;
  icon: string;
}

@Component({
  selector: 'app-insight',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './insight.html',
  styleUrl: './insight.css',
})
export class Insight implements OnInit {
  private readonly API_BASE_URL = 'http://127.0.0.1:8000';

  userName: string = 'User';
  customerId: number | null = null;
  loading: boolean = true;
  transactions: Transaction[] = [];
  stats: Stats = { total: 0, deposit: 0, expense: 0 };
  categoryBreakdown: CategoryBreakdown[] = [];

  // For Math.abs in template
  Math = Math;

  constructor(
    private http: HttpClient,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadUserData();
  }

  // Load user data
  loadUserData(): void {
    const customerData = localStorage.getItem('customer');
    console.log('Customer data from localStorage:', customerData);
    
    if (!customerData) {
      console.log('No customer data found, redirecting...');
      this.router.navigate(['/']);
      return;
    }

    try {
      const customer = JSON.parse(customerData);
      this.userName = customer.name || 'User';
      this.customerId = customer.id;
      console.log('Logged in user:', customer.name, 'ID:', customer.id);
      this.cdr.detectChanges();
      this.loadTransactions();
    } catch (e) {
      console.error('Error parsing customer data:', e);
      this.router.navigate(['/']);
    }
  }

  // Load transactions
  loadTransactions(): void {
    if (!this.customerId) {
      console.error('No customer ID found');
      this.loading = false;
      this.cdr.detectChanges();
      return;
    }

    this.loading = true;
    this.cdr.detectChanges();
    
    const requestUrl = `${this.API_BASE_URL}/transactions/${this.customerId}/`;
    console.log('Loading transactions from:', requestUrl);

    this.http.get<Transaction[]>(requestUrl)
      .pipe(
        timeout(10000), // 10 second timeout
        catchError((error) => {
          console.error('Error loading transactions:', error);
          return of([]); // Return empty array on error
        }),
        finalize(() => {
          this.loading = false;
          console.log('Loading complete, loading state:', this.loading);
          this.cdr.detectChanges(); // Force change detection
        })
      )
      .subscribe({
        next: (response) => {
          console.log('Transactions received:', response);
          
          if (!Array.isArray(response)) {
            console.error('Response is not an array');
            this.transactions = [];
            this.calculateStats();
            this.calculateCategoryBreakdown();
            this.cdr.detectChanges();
            return;
          }
          
          this.transactions = response;
          this.calculateStats();
          this.calculateCategoryBreakdown();
          this.cdr.detectChanges(); // Force change detection after data update
          console.log('Loaded', this.transactions.length, 'transactions');
        },
        error: (error) => {
          console.error('Subscription error:', error);
          this.transactions = [];
          this.calculateStats();
          this.calculateCategoryBreakdown();
        }
      });
  }

  // Calculate stats
  calculateStats(): void {
    this.stats.deposit = 0;
    this.stats.expense = 0;

    this.transactions.forEach((txn) => {
      this.stats.deposit += parseFloat(String(txn.credit_amt)) || 0;
      this.stats.expense += parseFloat(String(txn.debit_amt)) || 0;
    });

    this.stats.total = this.stats.deposit - this.stats.expense;
    console.log('Stats calculated:', this.stats);
  }

  // Get savings rate
  getSavingsRate(): number {
    if (this.stats.deposit === 0) return 0;
    return +((((this.stats.deposit - this.stats.expense) / this.stats.deposit) * 100).toFixed(1));
  }

  // Calculate category breakdown
  calculateCategoryBreakdown(): void {
    const breakdown: { [key: string]: { amount: number; count: number } } = {};

    this.transactions.forEach((txn) => {
      if (txn.debit_amt > 0) {
        const cat = txn.expense_type || 'other';
        if (!breakdown[cat]) {
          breakdown[cat] = { amount: 0, count: 0 };
        }
        breakdown[cat].amount += parseFloat(String(txn.debit_amt));
        breakdown[cat].count += 1;
      }
    });

    const icons: { [key: string]: string } = {
      food: 'fa-utensils',
      transport: 'fa-car',
      shopping: 'fa-shopping-cart',
      bills: 'fa-file-invoice',
      entertainment: 'fa-film',
      health: 'fa-heartbeat',
      education: 'fa-graduation-cap',
      other: 'fa-ellipsis-h'
    };

    this.categoryBreakdown = Object.keys(breakdown).map((cat) => {
      const percentage = this.stats.expense > 0
        ? ((breakdown[cat].amount / this.stats.expense) * 100).toFixed(1)
        : '0';

      return {
        name: cat.charAt(0).toUpperCase() + cat.slice(1),
        amount: breakdown[cat].amount,
        count: breakdown[cat].count,
        percentage: percentage,
        icon: icons[cat] || 'fa-ellipsis-h'
      };
    }).sort((a, b) => b.amount - a.amount);
    
    console.log('Category breakdown calculated:', this.categoryBreakdown.length, 'categories');
  }

  // Get most active day
  getMostActiveDay(): string {
    if (this.transactions.length === 0) return 'N/A';
    
    const days: { [key: string]: number } = {};
    this.transactions.forEach((txn) => {
      const dateStr = txn.date || txn.created_at || '';
      if (!dateStr) return;
      
      try {
        const date = new Date(dateStr);
        const dayName = date.toLocaleDateString('en-US', { weekday: 'long' });
        days[dayName] = (days[dayName] || 0) + 1;
      } catch (e) {
        console.error('Error parsing date:', e);
      }
    });

    let maxDay = 'N/A';
    let maxCount = 0;
    Object.keys(days).forEach((day) => {
      if (days[day] > maxCount) {
        maxCount = days[day];
        maxDay = day;
      }
    });

    return maxDay;
  }

  getMostActiveDayCount(): number {
    const day = this.getMostActiveDay();
    if (day === 'N/A') return 0;

    return this.transactions.filter((txn) => {
      const dateStr = txn.date || txn.created_at || '';
      if (!dateStr) return false;
      
      try {
        const date = new Date(dateStr);
        const dayName = date.toLocaleDateString('en-US', { weekday: 'long' });
        return dayName === day;
      } catch (e) {
        return false;
      }
    }).length;
  }

  // Get average transaction
  getAverageTransaction(): number {
    if (this.transactions.length === 0) return 0;
    const total = this.transactions.reduce((sum, txn) =>
      sum + (parseFloat(String(txn.credit_amt)) || 0) + (parseFloat(String(txn.debit_amt)) || 0), 0
    );
    return total / this.transactions.length;
  }

  // Get largest expense
  getLargestExpense(): number {
    if (this.transactions.length === 0) return 0;
    return Math.max(...this.transactions.map(txn => parseFloat(String(txn.debit_amt)) || 0));
  }

  // Get best savings day
  getBestSavingsDay(): number {
    if (this.transactions.length === 0) return 0;
    return Math.max(...this.transactions.map(txn => parseFloat(String(txn.credit_amt)) || 0));
  }

  // Get income percentage
  getIncomePercentage(): number {
    const max = Math.max(this.stats.deposit, this.stats.expense);
    if (max === 0) return 0;
    return (this.stats.deposit / max) * 100;
  }

  // Get expense percentage
  getExpensePercentage(): number {
    const max = Math.max(this.stats.deposit, this.stats.expense);
    if (max === 0) return 0;
    return (this.stats.expense / max) * 100;
  }

  // Get top income transactions
  getTopIncome(): Transaction[] {
    return this.transactions
      .filter(txn => txn.credit_amt > 0)
      .sort((a, b) => b.credit_amt - a.credit_amt)
      .map(txn => ({
        ...txn,
        time: this.formatTime(txn.date || txn.created_at || '')
      }));
  }

  // Get top expense transactions
  getTopExpenses(): Transaction[] {
    return this.transactions
      .filter(txn => txn.debit_amt > 0)
      .sort((a, b) => b.debit_amt - a.debit_amt)
      .map(txn => ({
        ...txn,
        time: this.formatTime(txn.date || txn.created_at || '')
      }));
  }

  // Format time
  private formatTime(dateString: string): string {
    if (!dateString) return 'N/A';
    
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (e) {
      console.error('Error formatting time:', e);
      return 'N/A';
    }
  }

  // Calculate health score
  getHealthScore(): number {
    let score = 0;

    // Savings rate (0-40 points)
    const savingsRate = this.getSavingsRate();
    if (savingsRate >= 20) score += 40;
    else score += (savingsRate / 20) * 40;

    // Positive balance (0-30 points)
    if (this.stats.total >= 0) score += 30;

    // Transaction tracking (0-15 points)
    if (this.transactions.length >= 10) score += 15;
    else score += (this.transactions.length / 10) * 15;

    // Expense control (0-15 points)
    const expenseRatio = this.stats.deposit > 0 ? (this.stats.expense / this.stats.deposit) : 1;
    if (expenseRatio <= 0.8) score += 15;
    else score += Math.max(0, (1 - expenseRatio) * 15);

    return Math.round(score);
  }

  // Get stroke dashoffset for health score circle
  getHealthScoreDashoffset(): number {
    return 565 - (565 * this.getHealthScore() / 100);
  }

  // Logout
  customer_logout(): void {
    console.log('Logging out...');
    localStorage.removeItem('access');
    localStorage.removeItem('refresh');
    localStorage.removeItem('customer');
    localStorage.clear();
    this.router.navigate(['/']);
  }
}