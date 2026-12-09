// TMDB API Service Layer (Movies, TV Series, Documentaries & Studios)
const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p/w500';
const TMDB_BACKDROP_BASE = 'https://image.tmdb.org/t/p/w1280';

export class TMDBService {
  static getApiKey() {
    return localStorage.getItem('cinevault_tmdb_key') || '';
  }

  static setApiKey(key) {
    if (!key) {
      localStorage.removeItem('cinevault_tmdb_key');
    } else {
      localStorage.setItem('cinevault_tmdb_key', key.trim());
    }
  }

  static hasApiKey() {
    return Boolean(this.getApiKey());
  }

  // Official TMDB Company IDs for Studio Filtering
  static studioIds = {
    "A24": 41077,
    "Warner Bros.": 174,
    "Universal Pictures": 33,
    "Paramount Pictures": 4,
    "Sony Pictures": 5,
    "Neon": 90733,
    "Searchlight Pictures": 43,
    "MUBI": 124253,
    "Studio Ghibli": 10342,
    "Miramax": 14,
    "20th Century Studios": 25
  };

  static genreMap = {
    28: 'Action',
    12: 'Adventure',
    16: 'Animation',
    35: 'Comedy',
    80: 'Crime',
    99: 'Documentary',
    18: 'Drama',
    10751: 'Family',
    14: 'Fantasy',
    36: 'History',
    27: 'Horror',
    10402: 'Music',
    9648: 'Mystery',
    10749: 'Romance',
    878: 'Sci-Fi',
    10759: 'Action',
    10765: 'Sci-Fi',
    10768: 'Drama',
    53: 'Thriller',
    10752: 'War',
    37: 'Western'
  };

  static formatTMDBItem(item, forcedMediaType = 'movie', forcedStudio = null) {
    const isSeries = forcedMediaType === 'series' || Boolean(item.first_air_date);
    const releaseDate = item.release_date || item.first_air_date || '';
    const releaseYear = releaseDate ? parseInt(releaseDate.split('-')[0], 10) : new Date().getFullYear();

    let decade = '2020s';
    if (releaseYear >= 2020) decade = '2020s';
    else if (releaseYear >= 2010) decade = '2010s';
    else if (releaseYear >= 2000) decade = '2000s';
    else if (releaseYear >= 1990) decade = '1990s';
    else decade = 'Classics';

    const genres = (item.genre_ids || [])
      .map(id => this.genreMap[id])
      .filter(Boolean);

    const isDoc = genres.includes('Documentary') || forcedMediaType === 'documentary';
    const mediaType = isDoc ? 'documentary' : (isSeries ? 'series' : 'movie');

    let studio = forcedStudio || (isSeries ? 'TV Series' : (isDoc ? 'Documentary' : 'TMDB Catalog'));

    return {
      id: `tmdb-${mediaType}-${item.id}`,
      tmdbId: item.id,
      mediaType,
      title: item.title || item.name || item.original_title || item.original_name,
      year: releaseYear,
      decade,
      studio,
      genres: genres.length > 0 ? genres : (isSeries ? ['Series'] : ['Cinema']),
      rating: item.vote_average ? parseFloat(item.vote_average.toFixed(1)) : 7.2,
      metascore: Math.round((item.vote_average || 7.2) * 10),
      runtime: isSeries ? 'TV Series' : '120 min',
      certificate: isSeries ? 'TV-MA' : (item.adult ? 'R' : 'PG-13'),
      director: isSeries ? 'Series Creator' : 'Acclaimed Director',
      cast: ['Ensemble Cast'],
      poster: item.poster_path ? `${TMDB_IMAGE_BASE}${item.poster_path}` : null,
      backdrop: item.backdrop_path ? `${TMDB_BACKDROP_BASE}${item.backdrop_path}` : null,
      rentalPrice: isSeries ? 5.99 : 3.99,
      synopsis: item.overview || 'A captivating cinematic experience.'
    };
  }

  // Search Movies + TV Series simultaneously
  static async searchAll(query) {
    const key = this.getApiKey();
    if (!key || !query.trim()) return [];

    try {
      const [movieRes, tvRes] = await Promise.all([
        fetch(`${TMDB_BASE_URL}/search/movie?api_key=${encodeURIComponent(key)}&query=${encodeURIComponent(query)}&include_adult=false&language=en-US&page=1`), fetch(`${TMDB_BASE_URL}/search/tv?api_key=${encodeURIComponent(key)}&query=${encodeURIComponent(query)}&include_adult=false&language=en-US&page=1`)
      ]);

      const movieData = movieRes.ok ? await movieRes.json() : { results: [] };
      const tvData = tvRes.ok ? await tvRes.json() : { results: [] };

      const movies = (movieData.results || []).slice(0, 10).map(item => this.formatTMDBItem(item, 'movie'));
      const series = (tvData.results || []).slice(0, 8).map(item => this.formatTMDBItem(item, 'series'));

      return [...movies, ...series];
    } catch (err) {
      console.warn('TMDB multi-search error:', err);
      return [];
    }
  }

  // Fetch Mixed Library Page (Movies + TV Series + Documentaries)
  static async fetchLibraryPage(page = 1) {
    const key = this.getApiKey();
    if (!key) return [];

    try {
      const [movieRes, tvRes, docRes] = await Promise.all([
        fetch(`${TMDB_BASE_URL}/movie/popular?api_key=${encodeURIComponent(key)}&language=en-US&page=${page}`), fetch(`${TMDB_BASE_URL}/tv/popular?api_key=${encodeURIComponent(key)}&language=en-US&page=${page}`),
        fetch(`${TMDB_BASE_URL}/discover/movie?api_key=${encodeURIComponent(key)}&with_genres=99&sort_by=popularity.desc&language=en-US&page=${page}`) ]);  const movieData = movieRes.ok ? await movieRes.json() : { results: [] }; const tvData = tvRes.ok ? await tvRes.json() : { results: [] }; const docData = docRes.ok ? await docRes.json() : { results: [] };  return [ ...(movieData.results \vert{}\vert{} []).map(item => this.formatTMDBItem(item, 'movie')), ...(tvData.results \vert{}\vert{} []).map(item => this.formatTMDBItem(item, 'series')), ...(docData.results \vert{}\vert{} []).map(item => this.formatTMDBItem(item, 'documentary')) ]; } catch (err) { console.warn('TMDB library fetch error:', err); return []; } }  // Fetch Movies specifically by Studio Name static async fetchByStudio(studioName, page = 1) { const key = this.getApiKey(); const companyId = this.studioIds[studioName]; if (!key \vert{}\vert{} !companyId) return [];  try { const res = await fetch( `${TMDB_BASE_URL}/discover/movie?api_key=${encodeURIComponent(key)}&with_companies=${companyId}&sort_by=vote_count.desc&language=en-US&page=${page}` ); if (!res.ok) return []; const data = await res.json(); return (data.results \vert{}\vert{} []).map(item => this.formatTMDBItem(item, 'movie', studioName)); } catch (err) { console.warn('TMDB studio fetch error:', err); return []; } } } ```  ---  ### 2. Για το `js/app.js` Άνοιξε το **`js/app.js`** στο GitHub, σβήσε τα πάντα, επικόλλησε αυτό και πάτα **Commit changes...**:  ```javascript import { CURATED_MOVIES, STUDIOS, GENRES, DECADES } from './data.js'; import { TMDBService } from './tmdb.js'; import { rentalStore } from './rentalStore.js';  // Application State const state = { movies: [...CURATED_MOVIES.map(m => ({ ...m, mediaType: m.mediaType \vert{}\vert{} 'movie' }))], activeMediaType: 'all', // 'all' \vert{} 'movie' \vert{} 'series' \vert{} 'documentary' activeStudio: 'All Studios', activeGenre: 'All Genres', activeDecade: 'All Eras', searchQuery: '', sortBy: 'rating-desc', activeTab: 'bag', selectedMovieForModal: null, activeMovieForPlayer: null, isPlaying: false, theme: localStorage.getItem('cinevault_theme') \vert{}\vert{} 'dark' };  let currentTmdbPage = 1; const loadedStudios = new Set();  // DOM Element References const elements = { movieGrid: document.getElementById('movieGrid'), emptyState: document.getElementById('emptyState'), studioFilterPills: document.getElementById('studioFilterPills'), genreFilterPills: document.getElementById('genreFilterPills'), decadeFilterPills: document.getElementById('decadeFilterPills'), sortSelect: document.getElementById('sortSelect'), resetFiltersBtn: document.getElementById('resetFiltersBtn'), emptyStateResetBtn: document.getElementById('emptyStateResetBtn'), globalSearch: document.getElementById('globalSearch'), mobileSearch: document.getElementById('mobileSearch'), clearSearchBtn: document.getElementById('clearSearchBtn'), catalogResultsBadge: document.getElementById('catalogResultsBadge'), activeFilterSummary: document.getElementById('activeFilterSummary'), statFilmCount: document.getElementById('statFilmCount'), statStudioCount: document.getElementById('statStudioCount'), statActiveRentals: document.getElementById('statActiveRentals'), themeToggleBtn: document.getElementById('themeToggleBtn'), themeIcon: document.getElementById('themeIcon'), detailModalBackdrop: document.getElementById('detailModalBackdrop'), detailModalCard: document.getElementById('detailModalCard'), detailModalContent: document.getElementById('detailModalContent'), dockRentalBtn: document.getElementById('dockRentalBtn'), dockBadgeCount: document.getElementById('dockBadgeCount'), navCartBadge: document.getElementById('navCartBadge'), drawerBackdrop: document.getElementById('drawerBackdrop'), closeDrawerBtn: document.getElementById('closeDrawerBtn'), tabBagBtn: document.getElementById('tabBagBtn'), tabActiveBtn: document.getElementById('tabActiveBtn'), drawerBagCount: document.getElementById('drawerBagCount'), drawerActiveCount: document.getElementById('drawerActiveCount'), drawerBagView: document.getElementById('drawerBagView'), drawerActiveView: document.getElementById('drawerActiveView'), drawerTotalPrice: document.getElementById('drawerTotalPrice'), drawerFooter: document.getElementById('drawerFooter'), checkoutBtn: document.getElementById('checkoutBtn'), playerModalBackdrop: document.getElementById('playerModalBackdrop'), playerMovieTitle: document.getElementById('playerMovieTitle'), playerRentalTimeLeft: document.getElementById('playerRentalTimeLeft'), playerBackdropImg: document.getElementById('playerBackdropImg'), playerTogglePlayBtn: document.getElementById('playerTogglePlayBtn'), closePlayerBtn: document.getElementById('closePlayerBtn'), openTmdbModalBtn: document.getElementById('openTmdbModalBtn'), tmdbModalBackdrop: document.getElementById('tmdbModalBackdrop'), closeTmdbModalBtn: document.getElementById('closeTmdbModalBtn'), tmdbApiKeyInput: document.getElementById('tmdbApiKeyInput'), saveTmdbKeyBtn: document.getElementById('saveTmdbKeyBtn'), clearTmdbKeyBtn: document.getElementById('clearTmdbKeyBtn'), tmdbStatusDot: document.getElementById('tmdbStatusDot'), tmdbStatusText: document.getElementById('tmdbStatusText'), toastContainer: document.getElementById('toastContainer') };  function mergeNewItems(items) { const existingKeys = new Set(state.movies.map(m => `${m.mediaType}-${m.title.toLowerCase()}`)); const uniqueNew = items.filter(m => !existingKeys.has(`${m.mediaType}-${m.title.toLowerCase()}`)); if (uniqueNew.length > 0) { state.movies = [...state.movies, ...uniqueNew]; } }  async function loadMoreFromLibrary(pagesToLoad = 1) { if (!TMDBService.hasApiKey()) return;  for (let i = 0; i < pagesToLoad; i++) { const results = await TMDBService.fetchLibraryPage(currentTmdbPage); currentTmdbPage++; mergeNewItems(results); }  renderCatalog(); ensureLoadMoreButton(); }  async function loadStudioCatalog(studioName) { if (studioName === 'All Studios' \vert{}\vert{} !TMDBService.hasApiKey() \vert{}\vert{} loadedStudios.has(studioName)) { return; } loadedStudios.add(studioName); showToast(`Loading ${studioName} catalog from TMDB...`, 'film');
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
  elements.catalogResultsBadge.textContent = `${filtered.length} Title${filtered.length === 1 ? '' : 's'}`;  const filtersApplied = []; if (state.activeMediaType !== 'all') filtersApplied.push(`Format: ${state.activeMediaType.toUpperCase()}`);
  if (state.activeStudio !== 'All Studios') filtersApplied.push(`Studio: ${state.activeStudio}`); if (state.activeGenre !== 'All Genres') filtersApplied.push(`Genre: ${state.activeGenre}`);
  if (state.activeDecade !== 'All Eras') filtersApplied.push(`Era: ${state.activeDecade}`); if (state.searchQuery.trim()) filtersApplied.push(`Search: "${state.searchQuery}"`);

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
            <span>${movie.year} •${movie.certificate || 'PG-13'}</span>
            <span class="truncate max-w-[100px] text-right">${movie.genres.slice(0, 2).join(', ')}</span>
          </div>

          <h3 
            class="font-bold text-sm sm:text-base text-[var(--text-main)] leading-snug line-clamp-1 group-hover:text-amber-400 transition-colors cursor-pointer mb-2.5" 
            title="${movie.title}"
            onclick="window.cineApp.open
