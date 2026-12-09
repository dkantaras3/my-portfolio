import { CURATED_MOVIES, STUDIOS, GENRES, DECADES } from './data.js';
import { TMDBService } from './tmdb.js';
import { rentalStore } from './rentalStore.js';

// Application State
const state = {
  movies: [...CURATED_MOVIES.map(m => ({ ...m, mediaType: m.mediaType || 'movie' }))],
  activeMediaType: 'all', // 'all' | 'movie' | 'series' | 'documentary'
  activeStudio: 'All Studios',
  activeGenre: 'All Genres',
  activeDecade: 'All Eras',
  searchQuery: '',
  sortBy: 'rating-desc',
  activeTab: 'bag',
  selectedMovieForModal: null,
  activeMovieForPlayer: null,
  isPlaying: false,
  theme: localStorage.getItem('cinevault_theme') || 'dark'
};

let currentTmdbPage = 1;
const loadedStudios = new Set();

// DOM Element References
const elements = {
  movieGrid: document.getElementById('movieGrid'),
  emptyState: document.getElementById('emptyState'),
  studioFilterPills: document.getElementById('studioFilterPills'),
  genreFilterPills: document.getElementById('genreFilterPills'),
  decadeFilterPills: document.getElementById('decadeFilterPills'),
  sortSelect: document.getElementById('sortSelect'),
  resetFiltersBtn: document.getElementById('resetFiltersBtn'),
  emptyStateResetBtn: document.getElementById('emptyStateResetBtn'),
  globalSearch: document.getElementById('globalSearch'),
  mobileSearch: document.getElementById('mobileSearch'),
  clearSearchBtn: document.getElementById('clearSearchBtn'),
  catalogResultsBadge: document.getElementById('catalogResultsBadge'),
  activeFilterSummary: document.getElementById('activeFilterSummary'),
  statFilmCount: document.getElementById('statFilmCount'),
  statStudioCount: document.getElementById('statStudioCount'),
  statActiveRentals: document.getElementById('statActiveRentals'),
  themeToggleBtn: document.getElementById('themeToggleBtn'),
  themeIcon: document.getElementById('themeIcon'),
  detailModalBackdrop: document.getElementById('detailModalBackdrop'),
  detailModalCard: document.getElementById('detailModalCard'),
  detailModalContent: document.getElementById('detailModalContent'),
  dockRentalBtn: document.getElementById('dockRentalBtn'),
  dockBadgeCount: document.getElementById('dockBadgeCount'),
  navCartBadge: document.getElementById('navCartBadge'),
  drawerBackdrop: document.getElementById('drawerBackdrop'),
  closeDrawerBtn: document.getElementById('closeDrawerBtn'),
  tabBagBtn: document.getElementById('tabBagBtn'),
  tabActiveBtn: document.getElementById('tabActiveBtn'),
  drawerBagCount: document.getElementById('drawerBagCount'),
  drawerActiveCount: document.getElementById('drawerActiveCount'),
  drawerBagView: document.getElementById('drawerBagView'),
  drawerActiveView: document.getElementById('drawerActiveView'),
  drawerTotalPrice: document.getElementById('drawerTotalPrice'),
  drawerFooter: document.getElementById('drawerFooter'),
  checkoutBtn: document.getElementById('checkoutBtn'),
  playerModalBackdrop: document.getElementById('playerModalBackdrop'),
  playerMovieTitle: document.getElementById('playerMovieTitle'),
  playerRentalTimeLeft: document.getElementById('playerRentalTimeLeft'),
  playerBackdropImg: document.getElementById('playerBackdropImg'),
  playerTogglePlayBtn: document.getElementById('playerTogglePlayBtn'),
  closePlayerBtn: document.getElementById('closePlayerBtn'),
  openTmdbModalBtn: document.getElementById('openTmdbModalBtn'),
  tmdbModalBackdrop: document.getElementById('tmdbModalBackdrop'),
  closeTmdbModalBtn: document.getElementById('closeTmdbModalBtn'),
  tmdbApiKeyInput: document.getElementById('tmdbApiKeyInput'),
  saveTmdbKeyBtn: document.getElementById('saveTmdbKeyBtn'),
  clearTmdbKeyBtn: document.getElementById('clearTmdbKeyBtn'),
  tmdbStatusDot: document.getElementById('tmdbStatusDot'),
  tmdbStatusText: document.getElementById('tmdbStatusText'),
  toastContainer: document.getElementById('toastContainer')
};

function mergeNewItems(items) {
  const existingKeys = new Set(state.movies.map(m => `${m.mediaType}-${m.title.toLowerCase()}`));
  const uniqueNew = items.filter(m => !existingKeys.has(`${m.mediaType}-${m.title.toLowerCase()}`));
  if (uniqueNew.length > 0) {
    state.movies = [...state.movies, ...uniqueNew];
  }
}

async function loadMoreFromLibrary(pagesToLoad = 1) {
  if (!TMDBService.hasApiKey()) return;

  for (let i = 0; i < pagesToLoad; i++) {
    const results = await TMDBService.fetchLibraryPage(currentTmdbPage);
    currentTmdbPage++;
    mergeNewItems(results);
  }

  renderCatalog();
  ensureLoadMoreButton();
}

async function loadStudioCatalog(studioName) {
  if (studioName === 'All Studios' || !TMDBService.hasApiKey() || loadedStudios.has(studioName)) {
    return;
  }
  loadedStudios.add(studioName);
  showToast(`Loading ${studioName} catalog from TMDB...`, 'film');
  const results = await TMDBService.fetchByStudio(studioName, 1);
  mergeNewItems(results);
  renderCatalog();
}

function ensureLoadMoreButton() {
  if (!TMDBService.hasApiKey()) return;
  let btnContainer = document.getElementById('loadMoreContainer');
  if (!btnContainer) {
    btnContainer = document.createElement('div');
    btnContainer.id = 'loadMoreContainer';
    btnContainer.style.cssText = 'text-align: center; margin: 2.5rem 0;';
    btnContainer.innerHTML = `
      <button id="loadMoreBtn" class="btn-tactile btn-gold py-3 px-6 font-bold rounded-xl shadow-lg">
        + Load More Movies, Series &amp; Documentaries
      </button>
    `;
    elements.movieGrid.parentNode.insertBefore(btnContainer, elements.movieGrid.nextSibling);
    document.getElementById('loadMoreBtn').addEventListener('click', () => loadMoreFromLibrary(2));
  }
}

// Inject Media Type Filter Bar (All / Movies / Series / Documentaries)
function setupMediaTypeBar() {
  if (document.getElementById('mediaTypeFilterBar')) return;
  const bar = document.createElement('div');
  bar.id = 'mediaTypeFilterBar';
  bar.className = 'flex flex-wrap items-center gap-2 mb-3';
  elements.studioFilterPills.parentNode.insertBefore(bar, elements.studioFilterPills);
  renderMediaTypePills();
}

function renderMediaTypePills() {
  const bar = document.getElementById('mediaTypeFilterBar');
  if (!bar) return;

  const types = [
    { id: 'all', label: 'All Titles' },
    { id: 'movie', label: 'Movies' },
    { id: 'series', label: 'TV Series' },
    { id: 'documentary', label: 'Documentaries' }
  ];

  bar.innerHTML = `
    <span class="text-[11px] font-bold uppercase tracking-wider text-[var(--text-faint)] mr-1">FORMAT:</span>
    ${types.map(t => `
      <button 
        class="filter-pill ${state.activeMediaType === t.id ? 'active' : ''}" 
        data-mediatype="${t.id}"
      >
        ${t.label}
      </button>
    `).join('')}
  `;
}

// Initialize Application
function init() {
  applyTheme(state.theme);
  updateTmdbStatusUI();
  setupMediaTypeBar();
  setupFilterPills();
  setupEventListeners();
  renderCatalog();
  loadMoreFromLibrary(3);
  updateRentalUI();

  rentalStore.subscribe(() => {
    updateRentalUI();
    renderCatalog();
  });

  lucide.createIcons();
}

function showToast(message, icon = 'check-circle') {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerHTML = `
    <i data-lucide="${icon}" class="w-4 h-4 text-amber-500"></i>
    <span>${message}</span>
  `;
  elements.toastContainer.appendChild(toast);
  lucide.createIcons();

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-10px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3200);
}

function applyTheme(theme) {
  state.theme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('cinevault_theme', theme);

  if (theme === 'light') {
    elements.themeIcon.setAttribute('data-lucide', 'sun');
  } else {
    elements.themeIcon.setAttribute('data-lucide', 'moon');
  }
  lucide.createIcons();
}

function toggleTheme() {
  const nextTheme = state.theme === 'dark' ? 'light' : 'dark';
  applyTheme(nextTheme);
  showToast(`Switched to ${nextTheme === 'dark' ? 'Cinema Dark' : 'Clean Light'} mode`, 'sparkles');
}

function updateTmdbStatusUI() {
  if (TMDBService.hasApiKey()) {
    elements.tmdbStatusDot.className = 'w-2 h-2 rounded-full bg-emerald-400';
    elements.tmdbStatusText.textContent = 'TMDB: Live Connected';
  } else {
    elements.tmdbStatusDot.className = 'w-2 h-2 rounded-full bg-amber-500 animate-pulse';
    elements.tmdbStatusText.textContent = 'TMDB: Offline Ready';
  }
}

function setupFilterPills() {
  elements.studioFilterPills.innerHTML = STUDIOS.map(studio => `
    <button 
      class="filter-pill ${studio === state.activeStudio ? 'active' : ''}" 
      data-studio="${studio}"
    >
      ${studio}
    </button>
  `).join('');

  elements.genreFilterPills.innerHTML = GENRES.map(genre => `
    <button 
      class="filter-pill ${genre === state.activeGenre ? 'active' : ''}" 
      data-genre="${genre}"
    >
      ${genre}
    </button>
  `).join('');

  elements.decadeFilterPills.innerHTML = DECADES.map(decade => `
    <button 
      class="filter-pill ${decade === state.activeDecade ? 'active' : ''}" 
      data-decade="${decade}"
    >
      ${decade}
    </button>
  `).join('');
}

function getFilteredAndSortedMovies() {
  let list = [...state.movies];

  // Media Type filter
  if (state.activeMediaType !== 'all') {
    list = list.filter(m => (m.mediaType || 'movie') === state.activeMediaType);
  }

  // Studio filter
  if (state.activeStudio !== 'All Studios') {
    list = list.filter(m => m.studio === state.activeStudio);
  }

  // Genre filter
  if (state.activeGenre !== 'All Genres') {
    list = list.filter(m => m.genres && m.genres.includes(state.activeGenre));
  }

  // Decade / Era filter
  if (state.activeDecade !== 'All Eras') {
    list = list.filter(m => m.decade === state.activeDecade);
  }

  // Search filter
  if (state.searchQuery.trim()) {
    const q = state.searchQuery.toLowerCase();
    list = list.filter(m => 
      m.title.toLowerCase().includes(q) ||
      m.studio.toLowerCase().includes(q) ||
      (m.director && m.director.toLowerCase().includes(q)) ||
      (m.cast && m.cast.some(c => c.toLowerCase().includes(q))) ||
      m.genres.some(g => g.toLowerCase().includes(q))
    );
  }

  list.sort((a, b) => {
    switch (state.sortBy) {
      case 'rating-desc':
        return b.rating - a.rating;
      case 'year-desc':
        return b.year - a.year;
      case 'year-asc':
        return a.year - b.year;
      case 'price-asc':
        return a.rentalPrice - b.rentalPrice;
      case 'title-asc':
        return a.title.localeCompare(b.title);
      default:
        return 0;
    }
  });

  return list;
}

function renderCatalog() {
  const filtered = getFilteredAndSortedMovies();

  elements.statFilmCount.textContent = state.movies.length;
  elements.catalogResultsBadge.textContent = `${filtered.length} Title${filtered.length === 1 ? '' : 's'}`;
  
  const filtersApplied = [];
  if (state.activeMediaType !== 'all') filtersApplied.push(`Format: ${state.activeMediaType.toUpperCase()}`);
  if (state.activeStudio !== 'All Studios') filtersApplied.push(`Studio: ${state.activeStudio}`);
  if (state.activeGenre !== 'All Genres') filtersApplied.push(`Genre: ${state.activeGenre}`);
  if (state.activeDecade !== 'All Eras') filtersApplied.push(`Era: ${state.activeDecade}`);
  if (state.searchQuery.trim()) filtersApplied.push(`Search: "${state.searchQuery}"`);

  if (filtersApplied.length > 0) {
    elements.activeFilterSummary.textContent = `Filtered by: ${filtersApplied.join(' • ')}`;
    elements.resetFiltersBtn.classList.remove('hidden');
  } else {
    elements.activeFilterSummary.textContent = 'Showing all catalog titles';
    elements.resetFiltersBtn.classList.add('hidden');
  }

  if (filtered.length === 0) {
    elements.movieGrid.innerHTML = '';
    elements.emptyState.classList.remove('hidden');
    return;
  }

  elements.emptyState.classList.add('hidden');

  elements.movieGrid.innerHTML = filtered.map(movie => {
    const isRented = rentalStore.isMovieRented(movie.id);
    const activeRental = isRented ? rentalStore.getActiveRental(movie.id) : null;
    const typeLabel = movie.mediaType === 'series' ? 'SERIES' : (movie.mediaType === 'documentary' ? 'DOC' : '');

    return `
      <article class="movie-card bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden p-3 flex flex-col justify-between group">
        <div class="poster-container mb-3 cursor-pointer" onclick="window.cineApp.openDetailModal('${movie.id}')">
          <img 
            src="${movie.poster || 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22300%22 height=%22450%22%3E%3Crect width=%22100%25%22 height=%22100%25%22 fill=%22%231e293b%22/%3E%3Ctext x=%2250%25%22 y=%2250%25%22 dominant-baseline=%22middle%22 text-anchor=%22middle%22 fill=%22%2394a3b8%22 font-family=%22sans-serif%22%3ENo Poster%3C/text%3E%3C/svg%3E'}" 
            alt="${movie.title}" 
            loading="lazy"
            class="poster-img"
            onerror="this.src='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22300%22 height=%22450%22%3E%3Crect width=%22100%25%22 height=%22100%25%22 fill=%22%231e293b%22/%3E%3Ctext x=%2250%25%22 y=%2250%25%22 dominant-baseline=%22middle%22 text-anchor=%22middle%22 fill=%22%2394a3b8%22 font-family=%22sans-serif%22%3ECinema Archive%3C/text%3E%3C/svg%3E'"
          />

          <div class="absolute top-2.5 left-2.5 z-10 flex items-center gap-1">
            <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-black/80 backdrop-blur-md text-slate-200 border border-white/10 shadow-sm">
              ${movie.studio}
            </span>
            ${typeLabel ? `
              <span class="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-amber-500 text-black shadow-sm">
                ${typeLabel}
              </span>
            ` : ''}
          </div>

          <div class="absolute top-2.5 right-2.5 z-10">
            <span class="imdb-badge px-2 py-0.5 rounded-full bg-black/80 backdrop-blur-md border border-white/10 shadow-sm">
              <i data-lucide="star" class="w-3 h-3 fill-amber-400 text-amber-400"></i>
              <span>${movie.rating.toFixed(1)}</span>
            </span>
          </div>

          ${isRented ? `
            <div class="absolute bottom-2.5 inset-x-2.5 z-10 bg-emerald-500/90 backdrop-blur-md text-black font-extrabold text-[11px] py-1 px-2 rounded-lg text-center shadow-lg flex items-center justify-center gap-1.5">
              <i data-lucide="clock" class="w-3 h-3"></i>
              <span>Rented (${activeRental.remainingFormatted})</span>
            </div>
          ` : ''}
        </div>

        <div>
          <div class="flex items-center justify-between text-[11px] text-[var(--text-faint)] font-medium mb-1">
            <span>${movie.year} • ${movie.certificate || 'PG-13'}</span>
            <span class="truncate max-w-[100px] text-right">${movie.genres.slice(0, 2).join(', ')}</span>
          </div>

          <h3 
            class="font-bold text-sm sm:text-base text-[var(--text-main)] leading-snug line-clamp-1 group-hover:text-amber-400 transition-colors cursor-pointer mb-2.5" 
            title="${movie.title}"
            onclick="window.cineApp.openDetailModal('${movie.id}')"
          >
            ${movie.title}
          </h3>

          <div class="flex items-center gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <button 
              onclick="window.cineApp.openDetailModal('${movie.id}')" 
              class="flex-1 btn-tactile btn-outline py-1.5 px-2 text-xs"
              title="View Details"
            >
              <i data-lucide="info" class="w-3.5 h-3.5"></i>
              <span>Details</span>
            </button>

            ${isRented ? `
              <button 
                onclick="window.cineApp.openCinemaPlayer('${movie.id}')" 
                class="btn-tactile bg-emerald-500 text-black hover:bg-emerald-400 py-1.5 px-3 text-xs font-bold"
                title="Watch Now"
              >
                <i data-lucide="play" class="w-3.5 h-3.5 fill-black"></i>
                <span>Watch</span>
              </button>
            ` : `
              <button 
                onclick="window.cineApp.rentMovieDirectly('${movie.id}')" 
                class="btn-tactile btn-gold py-1.5 px-2.5 text-xs font-bold"
                title="Rent for $${movie.rentalPrice.toFixed(2)}"
              >
                <i data-lucide="ticket" class="w-3.5 h-3.5"></i>
                <span>$${movie.rentalPrice.toFixed(2)}</span>
              </button>
            `}
          </div>
        </div>
      </article>
    `;
  }).join('');

  lucide.createIcons();
}

function openDetailModal(movieId) {
  const movie = state.movies.find(m => m.id === movieId);
  if (!movie) return;

  state.selectedMovieForModal = movie;
  const isRented = rentalStore.isMovieRented(movie.id);
  const activeRental = isRented ? rentalStore.getActiveRental(movie.id) : null;

  elements.detailModalContent.innerHTML = `
    <div class="relative h-44 sm:h-52 overflow-hidden bg-slate-900">
      <img 
        src="${movie.backdrop || movie.poster}" 
        alt="${movie.title}" 
        class="w-full h-full object-cover opacity-40 filter blur-sm scale-105" 
      />
      <div class="absolute inset-0 bg-gradient-to-t from-[var(--bg-surface)] via-transparent to-black/60"></div>
      
      <button 
        onclick="window.cineApp.closeDetailModal()" 
        class="absolute top-4 right-4 z-20 w-8 h-8 rounded-full bg-black/60 backdrop-blur-md text-white flex items-center justify-center hover:bg-black/90 transition-colors"
      >
        <i data-lucide="x" class="w-4 h-4"></i>
      </button>

      <div class="absolute top-4 left-4 z-10 flex items-center gap-2">
        <span class="text-xs font-bold px-3 py-1 rounded-full bg-black/70 backdrop-blur-md text-amber-400 border border-amber-500/30">
          ${movie.studio}
        </span>
        <span class="text-xs font-bold px-2 py-0.5 rounded-md bg-black/70 backdrop-blur-md text-white border border-white/20">
          ${movie.certificate || 'PG-13'}
        </span>
      </div>

      <div class="absolute bottom-3 right-4 z-10 flex items-center gap-2">
        <span class="imdb-badge px-2.5 py-1 rounded-lg bg-black/80 backdrop-blur-md border border-amber-500/30">
          <i data-lucide="star" class="w-3.5 h-3.5 fill-amber-400 text-amber-400"></i>
          <span class="text-sm font-black">${movie.rating.toFixed(1)}</span>
          <span class="text-[10px] text-[var(--text-faint)]">/ 10</span>
        </span>
        <span class="metascore-badge">${movie.metascore || 80} Metascore</span>
      </div>
    </div>

    <div class="p-6">
      <div class="flex items-start justify-between gap-4 mb-2">
        <div>
          <h2 class="text-2xl font-black text-[var(--text-main)] tracking-tight">${movie.title}</h2>
          <p class="text-xs text-[var(--text-faint)] font-medium mt-0.5">
            ${movie.year} • ${movie.runtime} • <strong class="text-[var(--text-muted)]">${movie.director || 'Acclaimed Director'}</strong>
          </p>
        </div>
      </div>

      <div class="flex flex-wrap gap-1.5 my-3">
        ${movie.genres.map(g => `
          <span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
            ${g}
          </span>
        `).join('')}
      </div>

      <p class="text-sm text-[var(--text-muted)] leading-relaxed mb-4">
        ${movie.synopsis}
      </p>

      <div class="mb-6 text-xs text-[var(--text-faint)]">
        <span class="font-bold text-[var(--text-main)] uppercase tracking-wider">Starring:</span> 
        <span class="text-[var(--text-muted)]">${movie.cast ? movie.cast.join(', ') : 'Ensemble Cast'}</span>
      </div>

      <div class="flex items-center justify-between gap-3 pt-4 border-t border-[var(--border-subtle)]">
        ${isRented ? `
          <div class="flex items-center gap-2 text-xs text-emerald-400 font-bold">
            <i data-lucide="clock" class="w-4 h-4"></i>
            <span>Active Rental: ${activeRental.remainingFormatted} remaining</span>
          </div>
          <button 
            onclick="window.cineApp.openCinemaPlayer('${movie.id}')" 
            class="btn-tactile bg-emerald-500 text-black hover:bg-emerald-400 py-2.5 px-6 font-black rounded-xl"
          >
            <i data-lucide="play" class="w-4 h-4 fill-black"></i>
            <span>Watch Now</span>
          </button>
        ` : `
          <div class="text-xs text-[var(--text-muted)]">
            Instant 48-Hour access: <strong class="text-amber-400 font-extrabold text-base">$${movie.rentalPrice.toFixed(2)}</strong>
          </div>
          <div class="flex items-center gap-2">
            <button 
              onclick="window.cineApp.rentMovieDirectly('${movie.id}', '48h')" 
              class="btn-tactile btn-gold py-2.5 px-5 font-black rounded-xl shadow-lg"
            >
              <i data-lucide="ticket" class="w-4 h-4"></i>
              <span>Rent 48h ($${movie.rentalPrice.toFixed(2)})</span>
            </button>
            <button 
              onclick="window.cineApp.rentMovieDirectly('${movie.id}', '7d')" 
              class="btn-tactile btn-outline py-2.5 px-3.5 text-xs font-semibold rounded-xl"
              title="Rent for 7 Days"
            >
              <span>7 Days ($${(movie.rentalPrice + 2.50).toFixed(2)})</span>
            </button>
          </div>
        `}
      </div>
    </div>
  `;

  elements.detailModalBackdrop.classList.remove('opacity-0', 'pointer-events-none');
  elements.detailModalCard.classList.remove('scale-95');
  elements.detailModalCard.classList.add('scale-100');
  lucide.createIcons();
}

function closeDetailModal() {
  elements.detailModalBackdrop.classList.add('opacity-0', 'pointer-events-none');
  elements.detailModalCard.classList.remove('scale-100');
  elements.detailModalCard.classList.add('scale-95');
  state.selectedMovieForModal = null;
}

function toggleDrawer(forceOpen = null, tab = null) {
  const isOpen = !elements.drawerBackdrop.classList.contains('open');
  const shouldOpen = forceOpen !== null ? forceOpen : isOpen;

  if (tab) {
    state.activeTab = tab;
  }

  if (shouldOpen) {
    elements.drawerBackdrop.classList.add('open');
    updateDrawerTabUI();
  } else {
    elements.drawerBackdrop.classList.remove('open');
  }
}

function updateDrawerTabUI() {
  if (state.activeTab === 'bag') {
    elements.tabBagBtn.className = 'flex-1 py-2 text-xs font-bold rounded-xl border border-amber-500 bg-amber-500/10 text-amber-400 flex items-center justify-center gap-1.5 transition-all';
    elements.tabActiveBtn.className = 'flex-1 py-2 text-xs font-bold rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-muted)] flex items-center justify-center gap-1.5 transition-all';
    elements.drawerBagView.classList.remove('hidden');
    elements.drawerActiveView.classList.add('hidden');
    elements.drawerFooter.classList.remove('hidden');
  } else {
    elements.tabActiveBtn.className = 'flex-1 py-2 text-xs font-bold rounded-xl border border-emerald-500 bg-emerald-500/10 text-emerald-400 flex items-center justify-center gap-1.5 transition-all';
    elements.tabBagBtn.className = 'flex-1 py-2 text-xs font-bold rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-muted)] flex items-center justify-center gap-1.5 transition-all';
    elements.drawerActiveView.classList.remove('hidden');
    elements.drawerBagView.classList.add('hidden');
    elements.drawerFooter.classList.add('hidden');
  }
}

function updateRentalUI() {
  const cart = rentalStore.cart;
  const rentals = rentalStore.getActiveRentals();

  elements.navCartBadge.textContent = cart.length;
  elements.dockBadgeCount.textContent = cart.length + rentals.length;
  elements.drawerBagCount.textContent = cart.length;
  elements.drawerActiveCount.textContent = rentals.length;
  elements.statActiveRentals.textContent = rentals.length;

  const total = cart.reduce((sum, item) => sum + item.price, 0);
  elements.drawerTotalPrice.textContent = `$${total.toFixed(2)}`;

  if (cart.length === 0) {
    elements.drawerBagView.innerHTML = `
      <div class="text-center py-12 px-4 rounded-2xl border border-dashed border-[var(--border-subtle)]">
        <i data-lucide="shopping-bag" class="w-10 h-10 text-[var(--text-faint)] mx-auto mb-3"></i>
        <h4 class="font-bold text-sm text-[var(--text-main)] mb-1">Your rental bag is empty</h4>
        <p class="text-xs text-[var(--text-muted)]">Browse our curated collection and add titles to rent on demand.</p>
      </div>
    `;
    elements.checkoutBtn.disabled = true;
    elements.checkoutBtn.classList.add('opacity-50', 'cursor-not-allowed');
  } else {
    elements.checkoutBtn.disabled = false;
    elements.checkoutBtn.classList.remove('opacity-50', 'cursor-not-allowed');

    elements.drawerBagView.innerHTML = cart.map(item => `
      <div class="p-3.5 rounded-2xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] flex items-center gap-3">
        <img 
          src="${item.movie.poster}" 
          alt="${item.movie.title}" 
          class="w-12 h-16 object-cover rounded-lg shrink-0" 
        />
        <div class="flex-1 min-w-0">
          <h4 class="font-bold text-sm text-[var(--text-main)] truncate">${item.movie.title}</h4>
          <span class="text-[11px] text-[var(--text-muted)]">${item.movie.studio} • ${item.movie.year}</span>
          
          <div class="flex items-center gap-2 mt-1.5">
            <select 
              onchange="window.cineApp.changePeriod('${item.movie.id}', this.value)" 
              class="bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-main)] text-[11px] rounded-md px-2 py-0.5 outline-none font-semibold"
            >
              <option value="48h" ${item.period === '48h' ? 'selected' : ''}>48 Hours ($${(item.movie.rentalPrice || 3.99).toFixed(2)})</option>
              <option value="7d" ${item.period === '7d' ? 'selected' : ''}>7 Days ($${((item.movie.rentalPrice || 3.99) + 2.50).toFixed(2)})</option>
            </select>
          </div>
        </div>
        <div class="text-right">
          <span class="block font-black text-amber-400 text-sm">$${item.price.toFixed(2)}</span>
          <button 
            onclick="window.cineApp.removeFromBag('${item.movie.id}')" 
            class="text-[var(--text-faint)] hover:text-red-400 text-xs mt-1 p-1"
            title="Remove from bag"
          >
            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
          </button>
        </div>
      </div>
    `).join('');
  }

  if (rentals.length === 0) {
    elements.drawerActiveView.innerHTML = `
      <div class="text-center py-12 px-4 rounded-2xl border border-dashed border-[var(--border-subtle)]">
        <i data-lucide="tv" class="w-10 h-10 text-[var(--text-faint)] mx-auto mb-3"></i>
        <h4 class="font-bold text-sm text-[var(--text-main)] mb-1">No active rentals right now</h4>
        <p class="text-xs text-[var(--text-muted)]">When you rent a title, it appears here with a live countdown watch window.</p>
      </div>
    `;
  } else {
    elements.drawerActiveView.innerHTML = rentals.map(r => `
      <div class="p-3.5 rounded-2xl bg-[var(--bg-surface-elevated)] border border-emerald-500/30 flex items-center gap-3">
        <img 
          src="${r.movie.poster}" 
          alt="${r.movie.title}" 
          class="w-12 h-16 object-cover rounded-lg shrink-0" 
        />
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-1.5">
            <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span class="text-[10px] font-bold text-emerald-400 uppercase tracking-wider">Unlocked</span>
          </div>
          <h4 class="font-bold text-sm text-[var(--text-main)] truncate">${r.movie.title}</h4>
          
          <div class="text-[11px] font-mono text-amber-400 font-bold mt-1 flex items-center gap-1">
            <i data-lucide="clock" class="w-3 h-3"></i>
            <span>${r.remainingFormatted}</span>
          </div>
        </div>

        <button 
          onclick="window.cineApp.openCinemaPlayer('${r.movie.id}')" 
          class="btn-tactile bg-emerald-500 text-black hover:bg-emerald-400 py-2 px-3 text-xs font-bold rounded-xl shrink-0"
        >
          <i data-lucide="play" class="w-3.5 h-3.5 fill-black"></i>
          <span>Watch</span>
        </button>
      </div>
    `).join('');
  }

  lucide.createIcons();
}

function rentMovieDirectly(movieId, period = '48h') {
  const movie = state.movies.find(m => m.id === movieId);
  if (!movie) return;

  const res = rentalStore.addToCart(movie, period);
  if (!res.success) {
    showToast(res.reason, 'alert-circle');
    return;
  }

  closeDetailModal();
  showToast(`Added "${movie.title}" to Rental Bag!`, 'shopping-bag');
  toggleDrawer(true, 'bag');
}

function checkout() {
  const success = rentalStore.checkout();
  if (success) {
    showToast('🎉 Rental unlocked! Enjoy watching.', 'sparkles');
    state.activeTab = 'active';
    updateDrawerTabUI();
    updateRentalUI();
    renderCatalog();
  }
}

function openCinemaPlayer(movieId) {
  const movie = state.movies.find(m => m.id === movieId);
  if (!movie) return;

  state.activeMovieForPlayer = movie;
  const activeRental = rentalStore.getActiveRental(movieId);

  elements.playerMovieTitle.textContent = `${movie.title} (${movie.year}) — ${movie.studio}`;
  elements.playerRentalTimeLeft.textContent = activeRental ? `Active Rental: ${activeRental.remainingFormatted} remaining` : 'Active Streaming License';
  elements.playerBackdropImg.src = movie.backdrop || movie.poster;

  elements.playerModalBackdrop.classList.remove('opacity-0', 'pointer-events-none');
  lucide.createIcons();
  showToast(`Starting stream for "${movie.title}"...`, 'play');
}

function closeCinemaPlayer() {
  elements.playerModalBackdrop.classList.add('opacity-0', 'pointer-events-none');
  state.activeMovieForPlayer = null;
  state.isPlaying = false;
}

async function handleSearch(query) {
  state.searchQuery = query;

  if (query.trim()) {
    elements.clearSearchBtn.classList.remove('hidden');
  } else {
    elements.clearSearchBtn.classList.add('hidden');
  }

  if (TMDBService.hasApiKey() && query.trim().length >= 3) {
    try {
      const liveResults = await TMDBService.searchAll(query);
      if (liveResults && liveResults.length > 0) {
        mergeNewItems(liveResults);
      }
    } catch (err) {
      console.warn('TMDB live search error:', err);
    }
  }

  renderCatalog();
}

function setupEventListeners() {
  elements.themeToggleBtn.addEventListener('click', toggleTheme);

  // Media Type Pill Clicks
  const mediaBar = document.getElementById('mediaTypeFilterBar');
  if (mediaBar) {
    mediaBar.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-mediatype]');
      if (!btn) return;
      state.activeMediaType = btn.dataset.mediatype;
      renderMediaTypePills();
      renderCatalog();
    });
  }

  // Filter Pill Clicks (Studio) + Dynamic TMDB Studio Fetch
  elements.studioFilterPills.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-studio]');
    if (!btn) return;
    state.activeStudio = btn.dataset.studio;
    setupFilterPills();
    renderCatalog();
    await loadStudioCatalog(state.activeStudio);
  });

  // Filter Pill Clicks (Genre)
  elements.genreFilterPills.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-genre]');
    if (!btn) return;
    state.activeGenre = btn.dataset.genre;
    setupFilterPills();
    renderCatalog();
  });

  // Filter Pill Clicks (Decade)
  elements.decadeFilterPills.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-decade]');
    if (!btn) return;
    state.activeDecade = btn.dataset.decade;
    setupFilterPills();
    renderCatalog();
  });

  elements.sortSelect.addEventListener('change', (e) => {
    state.sortBy = e.target.value;
    renderCatalog();
  });

  let debounceTimeout;
  const onSearchInput = (val) => {
    clearTimeout(debounceTimeout);
    debounceTimeout = setTimeout(() => handleSearch(val), 250);
  };

  elements.globalSearch.addEventListener('input', (e) => {
    elements.mobileSearch.value = e.target.value;
    onSearchInput(e.target.value);
  });

  elements.mobileSearch.addEventListener('input', (e) => {
    elements.globalSearch.value = e.target.value;
    onSearchInput(e.target.value);
  });

  elements.clearSearchBtn.addEventListener('click', () => {
    elements.globalSearch.value = '';
    elements.mobileSearch.value = '';
    handleSearch('');
  });

  const resetAllFilters = () => {
    state.activeMediaType = 'all';
    state.activeStudio = 'All Studios';
    state.activeGenre = 'All Genres';
    state.activeDecade = 'All Eras';
    state.searchQuery = '';
    state.sortBy = 'rating-desc';
    elements.globalSearch.value = '';
    elements.mobileSearch.value = '';
    elements.sortSelect.value = 'rating-desc';
    renderMediaTypePills();
    setupFilterPills();
    renderCatalog();
    showToast('Filters reset to default', 'rotate-ccw');
  };

  elements.resetFiltersBtn.addEventListener('click', resetAllFilters);
  elements.emptyStateResetBtn.addEventListener('click', resetAllFilters);

  elements.dockRentalBtn.addEventListener('click', () => toggleDrawer(true));
  document.getElementById('openDrawerBtn').addEventListener('click', () => toggleDrawer(true));
  elements.closeDrawerBtn.addEventListener('click', () => toggleDrawer(false));
  elements.drawerBackdrop.addEventListener('click', (e) => {
    if (e.target === elements.drawerBackdrop) toggleDrawer(false);
  });

  elements.tabBagBtn.addEventListener('click', () => {
    state.activeTab = 'bag';
    updateDrawerTabUI();
  });
  elements.tabActiveBtn.addEventListener('click', () => {
    state.activeTab = 'active';
    updateDrawerTabUI();
  });

  elements.checkoutBtn.addEventListener('click', checkout);

  elements.detailModalBackdrop.addEventListener('click', (e) => {
    if (e.target === elements.detailModalBackdrop) closeDetailModal();
  });

  elements.closePlayerBtn.addEventListener('click', closeCinemaPlayer);
  elements.playerModalBackdrop.addEventListener('click', (e) => {
    if (e.target === elements.playerModalBackdrop) closeCinemaPlayer();
  });

  elements.playerTogglePlayBtn.addEventListener('click', () => {
    state.isPlaying = !state.isPlaying;
    showToast(state.isPlaying ? 'Playback resumed' : 'Playback paused', state.isPlaying ? 'play' : 'pause');
  });

  elements.openTmdbModalBtn.addEventListener('click', () => {
    elements.tmdbApiKeyInput.value = TMDBService.getApiKey();
    elements.tmdbModalBackdrop.classList.remove('opacity-0', 'pointer-events-none');
  });

  elements.closeTmdbModalBtn.addEventListener('click', () => {
    elements.tmdbModalBackdrop.classList.add('opacity-0', 'pointer-events-none');
  });

  elements.tmdbModalBackdrop.addEventListener('click', (e) => {
    if (e.target === elements.tmdbModalBackdrop) {
      elements.tmdbModalBackdrop.classList.add('opacity-0', 'pointer-events-none');
    }
  });

  elements.saveTmdbKeyBtn.addEventListener('click', () => {
    const key = elements.tmdbApiKeyInput.value.trim();
    if (key) {
      TMDBService.setApiKey(key);
      showToast('TMDB API Key connected!', 'check-circle');
    } else {
      TMDBService.setApiKey('');
      showToast('TMDB API Key removed (Offline mode)', 'info');
    }
    updateTmdbStatusUI();
    loadMoreFromLibrary(3);
    elements.tmdbModalBackdrop.classList.add('opacity-0', 'pointer-events-none');
  });

  elements.clearTmdbKeyBtn.addEventListener('click', () => {
    TMDBService.setApiKey('');
    elements.tmdbApiKeyInput.value = '';
    updateTmdbStatusUI();
    showToast('TMDB key cleared. Running offline.', 'info');
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeDetailModal();
      toggleDrawer(false);
      closeCinemaPlayer();
      elements.tmdbModalBackdrop.classList.add('opacity-0', 'pointer-events-none');
    }
  });
}

window.cineApp = {
  openDetailModal,
  closeDetailModal,
  rentMovieDirectly,
  removeFromBag: (id) => rentalStore.removeFromCart(id),
  changePeriod: (id, p) => rentalStore.updatePeriod(id, p),
  openCinemaPlayer
};

document.addEventListener('DOMContentLoaded', init);
