const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p/w500';
const TMDB_BACKDROP_BASE = 'https://image.tmdb.org/t/p/w1280';

export class TMDBService {
  static getApiKey() { return localStorage.getItem('cinevault_tmdb_key') || ''; }
  static setApiKey(key) { key ? localStorage.setItem('cinevault_tmdb_key', key.trim()) : localStorage.removeItem('cinevault_tmdb_key'); }
  static hasApiKey() { return Boolean(this.getApiKey()); }

  static studioIds = {
    "A24": 41077, "Warner Bros.": 174, "Universal Pictures": 33, "Paramount Pictures": 4,
    "Sony Pictures": 5, "Neon": 90733, "Searchlight Pictures": 43, "MUBI": 124253,
    "Studio Ghibli": 10342, "Miramax": 14, "20th Century Studios": 25
  };

  static genreMap = {
    28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime',
    99: 'Documentary', 18: 'Drama', 10751: 'Family', 14: 'Fantasy', 36: 'History',
    27: 'Horror', 10402: 'Music', 9648: 'Mystery', 10749: 'Romance', 878: 'Sci-Fi',
    10759: 'Action', 10765: 'Sci-Fi', 10768: 'Drama', 53: 'Thriller', 10752: 'War', 37: 'Western'
  };

  static formatTMDBItem(item, forcedMediaType = 'movie', forcedStudio = null) {
    const isSeries = forcedMediaType === 'series' || Boolean(item.first_air_date);
    const releaseDate = item.release_date || item.first_air_date || '';
    const releaseYear = releaseDate ? parseInt(releaseDate.split('-')[0], 10) : new Date().getFullYear();
    let decade = releaseYear >= 2020 ? '2020s' : releaseYear >= 2010 ? '2010s' : releaseYear >= 2000 ? '2000s' : releaseYear >= 1990 ? '1990s' : 'Classics';
    const genres = (item.genre_ids || []).map(id => this.genreMap[id]).filter(Boolean);
    const isDoc = genres.includes('Documentary') || forcedMediaType === 'documentary';
    const mediaType = isDoc ? 'documentary' : (isSeries ? 'series' : 'movie');
    const studio = forcedStudio || (isSeries ? 'TV Series' : (isDoc ? 'Documentary' : 'TMDB Catalog'));
    return {
      id: `tmdb-${mediaType}-${item.id}`, tmdbId: item.id, mediaType,
      title: item.title || item.name || item.original_title || item.original_name,
      year: releaseYear, decade, studio,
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

  static async searchAll(query) {
    const key = this.getApiKey();
    if (!key || !query.trim()) return [];
    try {
      const [mRes, tRes] = await Promise.all([
        fetch(`${TMDB_BASE_URL}/search/movie?api_key=${encodeURIComponent(key)}&query=${encodeURIComponent(query)}&include_adult=false&language=en-US&page=1`),
        fetch(`${TMDB_BASE_URL}/search/tv?api_key=${encodeURIComponent(key)}&query=${encodeURIComponent(query)}&include_adult=false&language=en-US&page=1`)
      ]);
      const mData = mRes.ok ? await mRes.json() : { results: [] };
      const tData = tRes.ok ? await tRes.json() : { results: [] };
      return [
        ...(mData.results || []).slice(0, 10).map(i => this.formatTMDBItem(i, 'movie')),
        ...(tData.results || []).slice(0, 8).map(i => this.formatTMDBItem(i, 'series'))
      ];
    } catch { return []; }
  }

  static async fetchLibraryPage(page = 1) {
    const key = this.getApiKey();
    if (!key) return [];
    try {
      const [mRes, tRes, dRes] = await Promise.all([
        fetch(`${TMDB_BASE_URL}/movie/popular?api_key=${encodeURIComponent(key)}&language=en-US&page=${page}`),
        fetch(`${TMDB_BASE_URL}/tv/popular?api_key=${encodeURIComponent(key)}&language=en-US&page=${page}`),
        fetch(`${TMDB_BASE_URL}/discover/movie?api_key=${encodeURIComponent(key)}&with_genres=99&sort_by=popularity.desc&language=en-US&page=${page}`)
      ]);
      const mData = mRes.ok ? await mRes.json() : { results: [] };
      const tData = tRes.ok ? await tRes.json() : { results: [] };
      const dData = dRes.ok ? await dRes.json() : { results: [] };
      return [
        ...(mData.results || []).map(i => this.formatTMDBItem(i, 'movie')),
        ...(tData.results || []).map(i => this.formatTMDBItem(i, 'series')),
        ...(dData.results || []).map(i => this.formatTMDBItem(i, 'documentary'))
      ];
    } catch { return []; }
  }

  static async fetchByStudio(studioName, page = 1) {
    const key = this.getApiKey();
    const companyId = this.studioIds[studioName];
    if (!key || !companyId) return [];
    try {
      const res = await fetch(`${TMDB_BASE_URL}/discover/movie?api_key=${encodeURIComponent(key)}&with_companies=${companyId}&sort_by=vote_count.desc&language=en-US&page=${page}`);
      if (!res.ok) return [];
      const data = await res.json();
      return (data.results || []).map(i => this.formatTMDBItem(i, 'movie', studioName));
    } catch { return []; }
  }
}
