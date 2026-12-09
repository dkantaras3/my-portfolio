// TMDB API Service Layer (Hybrid Offline + Live Fetch)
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

  // Genre map from TMDB genre ids to names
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
    10770: 'TV Movie',
    53: 'Thriller',
    10752: 'War',
    37: 'Western'
  };

  static formatTMDBMovie(item, details = {}) {
    const releaseDate = item.release_date || '';
    const releaseYear = releaseDate ? parseInt(releaseDate.split('-')[0], 10) : new Date().getFullYear();
    
    // Decade calculation
    let decade = '2020s';
    if (releaseYear >= 2020) decade = '2020s';
    else if (releaseYear >= 2010) decade = '2010s';
    else if (releaseYear >= 2000) decade = '2000s';
    else if (releaseYear >= 1990) decade = '1990s';
    else decade = 'Classics';

    const genres = (item.genre_ids || [])
      .map(id => this.genreMap[id])
      .filter(Boolean);
    
    if (details.genres && details.genres.length > 0) {
      details.genres.forEach(g => {
        if (!genres.includes(g.name)) genres.push(g.name);
      });
    }

    // Determine studio / production company
    let studio = 'Independent';
    if (details.production_companies && details.production_companies.length > 0) {
      studio = details.production_companies[0].name;
    }

    // Extract cast / director
    let director = 'Acclaimed Director';
    let cast = [];
    if (details.credits) {
      const dirObj = details.credits.crew?.find(c => c.job === 'Director');
      if (dirObj) director = dirObj.name;
      cast = (details.credits.cast || []).slice(0, 3).map(c => c.name);
    }

    return {
      id: `tmdb-${item.id}`,
      tmdbId: item.id,
      title: item.title || item.original_title,
      year: releaseYear,
      decade,
      studio: studio,
      genres: genres.length > 0 ? genres : ['Cinema'],
      rating: item.vote_average ? parseFloat(item.vote_average.toFixed(1)) : 7.0,
      metascore: Math.round((item.vote_average || 7.0) * 10),
      runtime: details.runtime ? `${details.runtime} min` : '120 min',
      certificate: item.adult ? 'R' : 'PG-13',
      director,
      cast: cast.length > 0 ? cast : ['Ensemble Cast'],
      poster: item.poster_path ? `${TMDB_IMAGE_BASE}${item.poster_path}` : null,
      backdrop: item.backdrop_path ? `${TMDB_BACKDROP_BASE}${item.backdrop_path}` : null,
      rentalPrice: 3.99,
      synopsis: item.overview || 'A captivating cinematic experience.'
    };
  }

  static async searchMovies(query) {
    const key = this.getApiKey();
    if (!key || !query.trim()) return [];

    try {
      const res = await fetch(`${TMDB_BASE_URL}/search/movie?api_key=${encodeURIComponent(key)}&query=${encodeURIComponent(query)}&include_adult=false&language=en-US&page=1`);
      if (!res.ok) throw new Error(`TMDB error: ${res.statusText}`);
      const data = await res.json();
      return (data.results || []).slice(0, 12).map(item => this.formatTMDBMovie(item));
    } catch (err) {
      console.warn('TMDB search error:', err);
      return [];
    }
    static async fetchTrending() {
    const key = this.getApiKey();
    if (!key) return [];

    try {
      const res = await fetch(`${TMDB_BASE_URL}/trending/movie/week?api_key=${encodeURIComponent(key)}&language=en-US&page=1`);
      if (!res.ok) return [];
      const data = await res.json();
      return (data.results || []).map(item => this.formatTMDBMovie(item));
    } catch (err) {
      console.warn('TMDB trending error:', err);
      return [];
    }
  }
  }

  static async fetchMovieDetails(tmdbId) {
    const key = this.getApiKey();
    if (!key || !tmdbId) return null;

    try {
      const res = await fetch(`${TMDB_BASE_URL}/movie/${tmdbId}?api_key=${encodeURIComponent(key)}&append_to_response=credits`);
      if (!res.ok) return null;
      const data = await res.json();
      return this.formatTMDBMovie(data, data);
    } catch (err) {
      console.warn('TMDB details error:', err);
      return null;
    }
  }
}
