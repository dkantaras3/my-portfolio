# 🎬 CineVault — Tactile Film Library & Rental Platform

An interactive movie library and rental web application blending the tactile micro-interactions of [deckerj.com](https://www.deckerj.com/) with the rich metadata and categorization of **IMDb**.

Built as a portfolio showcase and production-ready for **Google Cloud Run**.

---

## ✨ Features

- **Categorized Browsing:** Filter films seamlessly by **Studio** (A24, Warner Bros., Universal, Paramount, Sony, etc.), **Genre** (Sci-Fi, Drama, Thriller, Action, etc.), and **Release Era** (2020s, 2010s, 2000s, 1990s).
- **IMDb Curated Metadata:** Real IMDb star ratings, Metascores, MPAA ratings, runtimes, directors, lead cast pills, and plot synopses.
- **deckerj.com-Inspired Tactile Interactivity:** 3D card tilt effects, glassmorphic headers, responsive pills, floating dock, and micro-hover physics.
- **Dual Theme Support:** Cinema Dark Mode (default) and Clean Light Mode with persistent theme storage.
- **Interactive Rental System:**
  - Floating rental bag dock with dynamic count.
  - Choose rental duration: **48 Hours** ($3.99) or **7 Days** ($6.49).
  - 1-Click checkout simulation.
  - **My Active Rentals** drawer with live ticking countdown timers.
  - **Cinema Theater Player Modal:** Simulated 4K playback screen with cinema ambient glow.
- **Hybrid Data Engine:**
  - Rich offline catalog of curated masterworks across top studios.
  - Built-in **Connect TMDB API** modal to seamlessly plug in a free TMDB API key for limitless live search.

---

## 🚀 Running Locally

### Option 1: Direct File
Simply open `index.html` in your web browser.

### Option 2: Local Web Server (Python)
```bash
python -m http.server 8080
```
Then navigate to `http://localhost:8080` in your browser.

---

## ☁️ Deploying to Google Cloud Run

This project is packaged with a production-grade `Dockerfile` and `nginx.conf` tailored for Google Cloud Run (listening on port 8080).

### 1-Command Cloud Run Deploy:
```bash
gcloud run deploy cinevault \
  --source . \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated
```

### Or using Docker directly:
```bash
# Build the container
docker build -t cinevault .

# Test locally
docker run -p 8080:8080 cinevault
```
