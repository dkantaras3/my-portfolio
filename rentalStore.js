// Rental State & Countdown Store with LocalStorage Persistence

const CART_KEY = 'cinevault_rental_cart';
const RENTALS_KEY = 'cinevault_active_rentals';

class RentalStore {
  constructor() {
    this.cart = this.loadCart();
    this.rentals = this.loadRentals();
    this.subscribers = new Set();

    // Background timer tick to refresh countdowns every second
    setInterval(() => {
      if (this.rentals.length > 0) {
        this.notify();
      }
    }, 1000);
  }

  loadCart() {
    try {
      const data = localStorage.getItem(CART_KEY);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      return [];
    }
  }

  saveCart() {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(this.cart));
    } catch (e) {}
  }

  loadRentals() {
    try {
      const data = localStorage.getItem(RENTALS_KEY);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      return [];
    }
  }

  saveRentals() {
    try {
      localStorage.setItem(RENTALS_KEY, JSON.stringify(this.rentals));
    } catch (e) {}
  }

  subscribe(callback) {
    this.subscribers.add(callback);
    return () => this.subscribers.delete(callback);
  }

  notify() {
    for (const callback of this.subscribers) {
      callback({
        cart: this.cart,
        rentals: this.getActiveRentals()
      });
    }
  }

  addToCart(movie, period = '48h') {
    // Check if movie is already rented and active
    if (this.isMovieRented(movie.id)) {
      return { success: false, reason: 'Already actively rented!' };
    }

    const existingIndex = this.cart.findIndex(item => item.movie.id === movie.id);
    const price = period === '48h' ? (movie.rentalPrice || 3.99) : (movie.rentalPrice ? movie.rentalPrice + 2.50 : 6.49);

    if (existingIndex > -1) {
      this.cart[existingIndex].period = period;
      this.cart[existingIndex].price = price;
    } else {
      this.cart.push({
        movie,
        period,
        price
      });
    }

    this.saveCart();
    this.notify();
    return { success: true };
  }

  removeFromCart(movieId) {
    this.cart = this.cart.filter(item => item.movie.id !== movieId);
    this.saveCart();
    this.notify();
  }

  clearCart() {
    this.cart = [];
    this.saveCart();
    this.notify();
  }

  updatePeriod(movieId, period) {
    const item = this.cart.find(i => i.movie.id === movieId);
    if (item) {
      item.period = period;
      item.price = period === '48h' 
        ? (item.movie.rentalPrice || 3.99) 
        : (item.movie.rentalPrice ? item.movie.rentalPrice + 2.50 : 6.49);
      this.saveCart();
      this.notify();
    }
  }

  checkout() {
    if (this.cart.length === 0) return false;

    const now = Date.now();
    const newRentals = this.cart.map(item => {
      const hours = item.period === '48h' ? 48 : 168; // 7 days = 168 hours
      const expiresAt = now + (hours * 3600 * 1000);

      return {
        id: `rental-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
        movie: item.movie,
        period: item.period,
        rentedAt: now,
        expiresAt: expiresAt
      };
    });

    // Add to rentals (avoid duplicate rentals of same film)
    this.rentals = [...newRentals, ...this.rentals];
    this.cart = [];

    this.saveCart();
    this.saveRentals();
    this.notify();
    return true;
  }

  getActiveRentals() {
    const now = Date.now();
    return this.rentals.map(rental => {
      const remainingMs = Math.max(0, rental.expiresAt - now);
      const isExpired = remainingMs <= 0;

      const totalSeconds = Math.floor(remainingMs / 1000);
      const days = Math.floor(totalSeconds / 86400);
      const hours = Math.floor((totalSeconds % 86400) / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;

      let remainingFormatted = 'Expired';
      if (!isExpired) {
        if (days > 0) {
          remainingFormatted = `${days}d ${hours}h ${minutes}m`;
        } else {
          remainingFormatted = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
        }
      }

      return {
        ...rental,
        remainingMs,
        isExpired,
        remainingFormatted
      };
    }).filter(r => !r.isExpired);
  }

  isMovieRented(movieId) {
    const active = this.getActiveRentals();
    return active.some(r => r.movie.id === movieId);
  }

  getActiveRental(movieId) {
    const active = this.getActiveRentals();
    return active.find(r => r.movie.id === movieId);
  }
}

export const rentalStore = new RentalStore();
