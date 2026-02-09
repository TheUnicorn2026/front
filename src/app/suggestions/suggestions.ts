import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Router, RouterModule } from '@angular/router';
import { BehaviorSubject, Observable } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import { of } from 'rxjs';

interface Transaction {
  credit_amt: number;
  debit_amt: number;
  expense_type?: string;
}

interface Stats {
  total: number;
  deposit: number;
  expense: number;
}

interface Suggestion {
  title: string;
  description: string;
  icon: string;
  priority: 'high' | 'medium' | 'low';
  impact: number;
}

interface Customer {
  id: number;
  name: string;
}

interface DashboardData {
  transactions: Transaction[];
  stats: Stats;
  suggestions: Suggestion[];
  userName: string;
  loading: boolean;
}

@Component({
  selector: 'app-suggestions',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './suggestions.html',
  styleUrls: ['./suggestions.css']
})
export class Suggestions implements OnInit {
  private readonly API_BASE_URL = 'http://127.0.0.1:8000';
  
  private dataSubject = new BehaviorSubject<DashboardData>({
    transactions: [],
    stats: { total: 0, deposit: 0, expense: 0 },
    suggestions: [],
    userName: 'User',
    loading: true
  });
  
  data$: Observable<DashboardData> = this.dataSubject.asObservable();
  customerId: number | null = null;

  constructor(
    private http: HttpClient,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.loadUserData();
  }

  loadUserData(): void {
    const customerData = localStorage.getItem('customer');
    console.log('Customer data:', customerData);
    
    if (!customerData) {
      this.router.navigate(['/']);
      return;
    }

    try {
      const customer: Customer = JSON.parse(customerData);
      this.customerId = customer.id;
      
      // Update userName immediately
      this.dataSubject.next({
        ...this.dataSubject.value,
        userName: customer.name || 'User'
      });
      
      this.loadTransactions();
    } catch (e) {
      console.error('Error:', e);
      this.router.navigate(['/']);
    }
  }

  loadTransactions(): void {
    if (!this.customerId) {
      this.dataSubject.next({
        ...this.dataSubject.value,
        loading: false
      });
      return;
    }

    console.log('Fetching transactions...');
    
    this.http.get<Transaction[]>(`${this.API_BASE_URL}/transactions/${this.customerId}/`)
      .pipe(
        tap(transactions => console.log('Transactions received:', transactions)),
        map(transactions => {
          const stats = this.calculateStats(transactions);
          const suggestions = this.generateSuggestions(transactions, stats);
          
          return {
            transactions,
            stats,
            suggestions,
            userName: this.dataSubject.value.userName,
            loading: false
          };
        }),
        catchError(error => {
          console.error('Error loading transactions:', error);
          return of({
            ...this.dataSubject.value,
            loading: false
          });
        })
      )
      .subscribe(data => {
        console.log('Updating data:', data);
        this.dataSubject.next(data);
      });
  }

  calculateStats(transactions: Transaction[]): Stats {
    const stats = {
      deposit: 0,
      expense: 0,
      total: 0
    };

    transactions.forEach(txn => {
      stats.deposit += parseFloat(String(txn.credit_amt)) || 0;
      stats.expense += parseFloat(String(txn.debit_amt)) || 0;
    });

    stats.total = stats.deposit - stats.expense;
    return stats;
  }

  getSavingsRate(stats: Stats): string {
    if (stats.deposit === 0) return '0';
    return ((stats.deposit - stats.expense) / stats.deposit * 100).toFixed(1);
  }

  getTopExpenseCategory(transactions: Transaction[]): string {
    const breakdown: { [key: string]: number } = {};
    
    transactions.forEach(txn => {
      if (txn.debit_amt > 0) {
        const cat = txn.expense_type || 'other';
        breakdown[cat] = (breakdown[cat] || 0) + parseFloat(String(txn.debit_amt));
      }
    });

    let topCategory = 'None';
    let maxAmount = 0;

    Object.keys(breakdown).forEach(cat => {
      if (breakdown[cat] > maxAmount) {
        maxAmount = breakdown[cat];
        topCategory = cat.charAt(0).toUpperCase() + cat.slice(1);
      }
    });

    return topCategory;
  }

  getRecommendedSavings(stats: Stats): number {
    return stats.deposit * 0.2;
  }

  getGoalProgress(stats: Stats): string {
    const recommended = this.getRecommendedSavings(stats);
    if (recommended === 0) return '0';
    return Math.min(100, (stats.total / recommended) * 100).toFixed(1);
  }

  getCreditCount(transactions: Transaction[]): number {
    return transactions.filter(t => t.credit_amt > 0).length;
  }

  getDebitCount(transactions: Transaction[]): number {
    return transactions.filter(t => t.debit_amt > 0).length;
  }

  generateSuggestions(transactions: Transaction[], stats: Stats): Suggestion[] {
    const suggestions: Suggestion[] = [];

    // Suggestion 1: High spending alert
    if (stats.expense > stats.deposit * 0.8) {
      suggestions.push({
        title: 'High Spending Alert',
        description: 'Your expenses are over 80% of your income. Consider reducing non-essential spending to build savings.',
        icon: 'fa-exclamation-triangle',
        priority: 'high',
        impact: stats.expense * 0.2
      });
    }

    // Suggestion 2: Savings opportunity
    const savingsRate = parseFloat(this.getSavingsRate(stats));
    if (savingsRate < 20 && savingsRate >= 0) {
      suggestions.push({
        title: 'Increase Your Savings',
        description: `You're currently saving ${savingsRate}% of your income. Try to reach 20% by cutting back on discretionary spending.`,
        icon: 'fa-piggy-bank',
        priority: 'medium',
        impact: (stats.deposit * 0.2) - stats.total
      });
    }

    // Suggestion 3: Category-specific advice
    const topCategory = this.getTopExpenseCategory(transactions).toLowerCase();
    if (topCategory !== 'none' && topCategory !== 'other') {
      const categoryAdvice: { [key: string]: string } = {
        food: 'Consider meal planning and cooking at home more often to reduce food expenses.',
        transport: 'Explore carpooling, public transport, or fuel-efficient routes to save on transportation.',
        shopping: 'Create a shopping list and stick to it. Wait 24 hours before making impulse purchases.',
        entertainment: 'Look for free or low-cost entertainment alternatives like parks, free events, or streaming services.',
        bills: 'Review your subscriptions and utilities. You might find better deals or unused services to cancel.',
        health: 'Consider preventive care to avoid costly treatments. Look into generic medications.'
      };

      if (categoryAdvice[topCategory]) {
        suggestions.push({
          title: `Optimize ${topCategory.charAt(0).toUpperCase() + topCategory.slice(1)} Spending`,
          description: categoryAdvice[topCategory],
          icon: 'fa-lightbulb',
          priority: 'medium',
          impact: stats.expense * 0.15
        });
      }
    }

    // Suggestion 4: Emergency fund
    const emergencyFund = stats.expense * 3;
    if (stats.total < emergencyFund) {
      suggestions.push({
        title: 'Build Emergency Fund',
        description: `Your emergency fund should cover 3-6 months of expenses (₹${emergencyFund.toFixed(0)}). Start setting aside money each month.`,
        icon: 'fa-shield-alt',
        priority: 'high',
        impact: 0
      });
    }

    // Suggestion 5: Good job message
    if (savingsRate >= 20) {
      suggestions.push({
        title: 'Excellent Financial Health!',
        description: `You're saving ${savingsRate}% of your income - that's fantastic! Consider investing these savings for long-term growth.`,
        icon: 'fa-star',
        priority: 'low',
        impact: 0
      });
    }

    // If no suggestions, add a default one
    if (suggestions.length === 0) {
      suggestions.push({
        title: 'Keep Up the Good Work!',
        description: 'Your financial habits look good. Keep tracking your expenses and maintain this balance.',
        icon: 'fa-thumbs-up',
        priority: 'low',
        impact: 0
      });
    }

    return suggestions;
  }

  customerLogout(): void {
    localStorage.removeItem('access');
    localStorage.removeItem('refresh');
    localStorage.removeItem('customer');
    localStorage.clear();
    this.router.navigate(['/']);
  }
}