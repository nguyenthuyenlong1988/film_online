// ============================================================================
// FILM ONLINE — Home Page Logic (index.html)
// ============================================================================

const homeState = {
    category: '',
    country: '',
    search: '',
    type: '',
    page: 1,
    limit: 24,
    categories: [],
};

let searchDebounceTimer = null;
let heroLoaded = false;
let shelvesLoaded = false;

const FEATURED_SHELVES_CONFIG = [
    {
        title: 'Phim Hàn Quốc mới',
        titleClass: 'shelf-title-purple',
        query: 'country=Hàn+Quốc&limit=7',
        viewAllUrl: 'index.html?country=' + encodeURIComponent('Hàn Quốc'),
    },
    {
        title: 'Phim Trung Quốc mới',
        titleClass: 'shelf-title-gold',
        query: 'country=Trung+Quốc&limit=7',
        viewAllUrl: 'index.html?country=' + encodeURIComponent('Trung Quốc'),
    },
    {
        title: 'Phim Âu Mỹ mới',
        titleClass: 'shelf-title-blue',
        query: 'country=Mỹ&limit=7',
        viewAllUrl: 'index.html?country=' + encodeURIComponent('Mỹ'),
    },
    {
        title: 'Phim Nhật Bản mới',
        titleClass: 'shelf-title-rose',
        query: 'country=Nhật+Bản&limit=7',
        viewAllUrl: 'index.html?country=' + encodeURIComponent('Nhật Bản'),
    },
    {
        title: 'Phim Việt Nam mới',
        titleClass: 'shelf-title-emerald',
        query: 'country=Việt+Nam&limit=7',
        viewAllUrl: 'index.html?country=' + encodeURIComponent('Việt Nam'),
    },
    {
        title: 'Phim Bộ mới',
        titleClass: 'shelf-title-red',
        query: 'type=series&limit=7',
        viewAllUrl: 'index.html?type=series',
    },
    {
        title: 'Phim Lẻ mới',
        titleClass: 'shelf-title-gold',
        query: 'type=single&limit=7',
        viewAllUrl: 'index.html?type=single',
    },
];

function shouldShowHeroSlider() {
    return (
        !homeState.category &&
        !homeState.country &&
        !homeState.search &&
        !homeState.type &&
        homeState.page === 1
    );
}

function updateHeroVisibility() {
    const heroSection = document.getElementById('heroSliderSection');
    const shelvesContainer = document.getElementById('homeShelvesContainer');
    const catalogSection = document.getElementById('catalogSection');
    const isHomeMode = shouldShowHeroSlider();

    if (shelvesContainer) shelvesContainer.classList.toggle('d-none', !isHomeMode);
    if (catalogSection) catalogSection.classList.toggle('d-none', isHomeMode);

    if (!heroSection || !heroLoaded) {
        document.body.classList.remove('has-hero-slider');
        return;
    }
    heroSection.classList.toggle('d-none', !isHomeMode);
    document.body.classList.toggle('has-hero-slider', isHomeMode);
}

/**
 * Gắn điều khiển nút mũi tên trái/phải cho 1 thanh trượt phim ngang
 */
function bindShelfSlider(sliderBox) {
    if (!sliderBox) return;
    const track = sliderBox.querySelector('.shelf-track');
    const prevBtn = sliderBox.querySelector('.shelf-nav-btn.prev');
    const nextBtn = sliderBox.querySelector('.shelf-nav-btn.next');
    if (!track || !prevBtn || !nextBtn) return;

    const updateButtons = () => {
        const maxScroll = track.scrollWidth - track.clientWidth;
        if (maxScroll <= 4) {
            prevBtn.classList.add('is-hidden');
            nextBtn.classList.add('is-hidden');
            return;
        }
        prevBtn.classList.toggle('is-hidden', track.scrollLeft <= 4);
        nextBtn.classList.toggle('is-hidden', track.scrollLeft >= maxScroll - 4);
    };

    prevBtn.addEventListener('click', () => {
        const step = Math.max(300, Math.round(track.clientWidth * 0.78));
        track.scrollBy({ left: -step, behavior: 'smooth' });
    });

    nextBtn.addEventListener('click', () => {
        const step = Math.max(300, Math.round(track.clientWidth * 0.78));
        track.scrollBy({ left: step, behavior: 'smooth' });
    });

    track.addEventListener('scroll', updateButtons, { passive: true });
    window.addEventListener('resize', updateButtons);
    requestAnimationFrame(updateButtons);
    setTimeout(updateButtons, 250);
}

/**
 * Nạp Hero Banner Slider phong cách điện ảnh (Tophim / Netflix) kèm thanh thumbnail góc phải dưới
 */
async function loadHeroSlider() {
    const section = document.getElementById('heroSliderSection');
    const carouselEl = document.getElementById('heroCarousel');
    const inner = document.getElementById('heroCarouselInner');
    const thumbsBar = document.getElementById('heroThumbsBar');
    if (!section || !carouselEl || !inner || !thumbsBar) return;

    try {
        const res = await apiRequest('/movies?page=1&limit=6', 'GET', null, false, {
            redirectOn401: false,
        });
        const featured = Array.isArray(res.data?.items) ? res.data.items.slice(0, 6) : [];
        if (featured.length === 0) return;

        inner.innerHTML = featured
            .map((movie, idx) => {
                const backdrop = escapeHtml(
                    movie.backdrop_url ||
                        movie.poster_url ||
                        'https://placehold.co/1280x720/1f1f1f/808080?text=Film+Online'
                );
                const watchUrl = `watch.html?slug=${encodeURIComponent(movie.slug)}`;
                const typeLabel = movie.type === 'series' ? 'Phim bộ' : 'Phim lẻ';
                const yearText = movie.release_year ? movie.release_year : 'N/A';

                return `
                    <div class="carousel-item ${idx === 0 ? 'active' : ''}">
                        <div class="hero-slide">
                            <div class="hero-backdrop" style="background-image: url('${backdrop}');"></div>
                            <div class="hero-overlay"></div>
                            <div class="container hero-content">
                                <div class="col-12 col-lg-7 col-xl-6">
                                    <h2 class="hero-title text-white mb-2">${escapeHtml(movie.title)}</h2>
                                    <div class="hero-subtitle mb-3">
                                        ${escapeHtml(movie.category_name || 'Phim nổi bật')}
                                    </div>
                                    <div class="hero-meta-badges mb-3">
                                        <span class="hero-pill-hd">FHD</span>
                                        <span class="hero-pill-glass">${yearText}</span>
                                        <span class="hero-pill-glass ${movie.type === 'series' ? 'badge-type-series' : 'badge-type-single'}">${typeLabel}</span>
                                        <span class="hero-pill-glass">👁 ${Number(movie.views || 0).toLocaleString('vi-VN')}</span>
                                    </div>
                                    <p class="hero-desc mb-4">
                                        ${escapeHtml(movie.description || 'Khám phá bộ phim hấp dẫn với chất lượng hình ảnh sắc nét trên Film Online.')}
                                    </p>
                                    <div class="hero-actions">
                                        <a href="${watchUrl}" class="hero-play-btn" title="Xem phim ngay" aria-label="Xem phim ${escapeHtml(movie.title)}">
                                            ▶
                                        </a>
                                        <div class="hero-action-pill">
                                            <button
                                                type="button"
                                                class="hero-icon-btn btn-hero-fav"
                                                data-movie-id="${movie.id}"
                                                title="Thêm vào yêu thích"
                                                aria-label="Yêu thích"
                                            >
                                                ♡
                                            </button>
                                            <span class="hero-action-divider"></span>
                                            <a
                                                href="${watchUrl}"
                                                class="hero-icon-btn"
                                                title="Chi tiết phim"
                                                aria-label="Chi tiết phim"
                                            >
                                                ⓘ
                                            </a>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                `;
            })
            .join('');

        // Thanh thumbnail ở góc phải dưới
        thumbsBar.innerHTML = featured
            .map((movie, idx) => {
                const thumb = escapeHtml(
                    movie.backdrop_url ||
                        movie.poster_url ||
                        'https://placehold.co/160x90/1f1f1f/808080?text=Film'
                );
                return `
                    <button
                        type="button"
                        class="hero-thumb-btn ${idx === 0 ? 'active' : ''}"
                        data-slide-index="${idx}"
                        title="${escapeHtml(movie.title)}"
                        aria-label="Chuyển tới ${escapeHtml(movie.title)}"
                    >
                        <img src="${thumb}" alt="${escapeHtml(movie.title)}">
                    </button>
                `;
            })
            .join('');

        const bsCarousel = window.bootstrap
            ? bootstrap.Carousel.getOrCreateInstance(carouselEl, { interval: 6000, ride: 'carousel' })
            : null;

        // Bấm thumbnail để chuyển slide
        thumbsBar.querySelectorAll('.hero-thumb-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                const index = Number(btn.getAttribute('data-slide-index'));
                if (bsCarousel && !Number.isNaN(index)) {
                    bsCarousel.to(index);
                }
            });
        });

        // Đồng bộ trạng thái active trên thumbnail khi carousel tự chuyển slide
        carouselEl.addEventListener('slide.bs.carousel', (event) => {
            const nextIdx = event.to;
            thumbsBar.querySelectorAll('.hero-thumb-btn').forEach((btn, i) => {
                btn.classList.toggle('active', i === nextIdx);
            });
        });

        // Xử lý nút Yêu thích nhanh ngay trên Hero Slider
        inner.querySelectorAll('.btn-hero-fav').forEach((btn) => {
            btn.addEventListener('click', async () => {
                if (!isLoggedIn()) {
                    showToast('Vui lòng đăng nhập để thêm phim vào yêu thích', 'error');
                    setTimeout(() => {
                        window.location.href = `login.html?redirect=${encodeURIComponent(window.location.href)}`;
                    }, 700);
                    return;
                }
                const movieId = btn.getAttribute('data-movie-id');
                if (!movieId) return;
                try {
                    await apiRequest(`/user/favorites/${movieId}`, 'POST');
                    btn.classList.add('is-fav');
                    btn.textContent = '♥';
                    showToast('Đã thêm phim vào danh sách yêu thích!');
                } catch (err) {
                    if (err.status === 409) {
                        btn.classList.add('is-fav');
                        btn.textContent = '♥';
                        showToast('Phim này đã có trong danh sách yêu thích của bạn');
                    } else {
                        showToast(err.message, 'error');
                    }
                }
            });
        });

        // Render thêm Hero Slider dạng Coverflow 3D dành riêng cho thiết bị di động (< 768px)
        renderMobileHeroSlider(featured);

        heroLoaded = true;
        updateHeroVisibility();
    } catch {
        section.classList.add('d-none');
    }
}

let mobileHeroTimer = null;

/**
 * Hero Slider dạng Coverflow Poster 3D dành riêng cho di động (< 768px) giống Tophim
 * Không ảnh hưởng tới Hero Slider trên máy tính (>= 768px)
 */
function renderMobileHeroSlider(featured) {
    const container = document.getElementById('heroMobileSlider');
    if (!container || !Array.isArray(featured) || featured.length === 0) return;

    const total = featured.length;
    let activeIdx = 0;

    const resolveImg = (url, fallback) => {
        const raw = url || fallback;
        return typeof normalizeImageUrl === 'function' ? normalizeImageUrl(raw) : raw;
    };

    const cardsHtml = featured
        .map((movie, idx) => {
            const poster = escapeHtml(
                resolveImg(
                    movie.poster_url || movie.backdrop_url,
                    'https://placehold.co/320x480/1f1f1f/808080?text=Film+Online'
                )
            );
            const watchUrl = `watch.html?slug=${encodeURIComponent(movie.slug)}`;
            return `
                <div class="hero-mobile-card" data-idx="${idx}" data-watch-url="${watchUrl}">
                    <img src="${poster}" alt="${escapeHtml(movie.title)}" loading="eager">
                </div>
            `;
        })
        .join('');

    const dotsHtml = featured
        .map(
            (movie, idx) => `
                <button
                    type="button"
                    class="hero-mobile-dot ${idx === 0 ? 'is-active' : ''}"
                    data-idx="${idx}"
                    aria-label="Chuyển tới ${escapeHtml(movie.title)}"
                ></button>
            `
        )
        .join('');

    container.innerHTML = `
        <div class="hero-mobile-bg" id="heroMobileBg"></div>
        <div class="hero-mobile-bg-fade"></div>
        <div class="hero-mobile-inner">
            <div class="hero-mobile-stage" id="heroMobileStage">
                ${cardsHtml}
            </div>
            <div class="hero-mobile-info" id="heroMobileInfo">
                <h2 class="hero-mobile-title" id="heroMobileTitle"></h2>
                <div class="hero-mobile-subtitle" id="heroMobileSubtitle"></div>
                <div class="hero-mobile-actions">
                    <a href="#" class="hero-mobile-btn-play" id="heroMobilePlayBtn">&#9654; Xem phim</a>
                    <a href="#" class="hero-mobile-btn-info" id="heroMobileInfoBtn">&#9432; Thông tin</a>
                </div>
                <div class="hero-mobile-meta" id="heroMobileMeta"></div>
                <p class="hero-mobile-desc" id="heroMobileDesc"></p>
            </div>
            <div class="hero-mobile-dots" id="heroMobileDots">
                ${dotsHtml}
            </div>
        </div>
    `;

    const bgEl = container.querySelector('#heroMobileBg');
    const stageEl = container.querySelector('#heroMobileStage');
    const titleEl = container.querySelector('#heroMobileTitle');
    const subtitleEl = container.querySelector('#heroMobileSubtitle');
    const playBtn = container.querySelector('#heroMobilePlayBtn');
    const infoBtn = container.querySelector('#heroMobileInfoBtn');
    const metaEl = container.querySelector('#heroMobileMeta');
    const descEl = container.querySelector('#heroMobileDesc');
    const cardEls = Array.from(container.querySelectorAll('.hero-mobile-card'));
    const dotEls = Array.from(container.querySelectorAll('.hero-mobile-dot'));

    const getCircularOffset = (idx, current) => {
        let diff = idx - current;
        if (diff > total / 2) diff -= total;
        if (diff < -total / 2) diff += total;
        return diff;
    };

    const updateView = (nextIdx) => {
        activeIdx = ((nextIdx % total) + total) % total;
        const movie = featured[activeIdx];
        const bgUrl = resolveImg(
            movie.backdrop_url || movie.poster_url,
            'https://placehold.co/720x1080/141414/555555?text=Film+Online'
        );
        const watchUrl = `watch.html?slug=${encodeURIComponent(movie.slug)}`;
        const typeLabel = movie.type === 'series' ? 'Phim bộ' : 'Phim lẻ';
        const typeBadgeClass = movie.type === 'series' ? 'badge-type-series' : 'badge-type-single';
        const yearText = movie.release_year ? movie.release_year : 'N/A';

        if (bgEl) {
            bgEl.style.backgroundImage = `url('${bgUrl.replace(/'/g, "\\'")}')`;
        }

        cardEls.forEach((card, idx) => {
            const offset = getCircularOffset(idx, activeIdx);
            card.classList.remove('is-active', 'is-prev', 'is-next', 'is-far-prev', 'is-far-next');
            if (offset === 0) {
                card.classList.add('is-active');
            } else if (offset === -1) {
                card.classList.add('is-prev');
            } else if (offset === 1) {
                card.classList.add('is-next');
            } else if (offset < -1) {
                card.classList.add('is-far-prev');
            } else {
                card.classList.add('is-far-next');
            }
        });

        dotEls.forEach((dot, idx) => {
            dot.classList.toggle('is-active', idx === activeIdx);
        });

        if (titleEl) titleEl.textContent = movie.title || '';
        if (subtitleEl) {
            const subParts = [movie.category_name, movie.country].filter(Boolean);
            subtitleEl.textContent = subParts.length > 0 ? subParts.join(' • ') : 'Phim nổi bật';
        }
        if (playBtn) playBtn.href = watchUrl;
        if (infoBtn) infoBtn.href = watchUrl;
        if (metaEl) {
            metaEl.innerHTML = `
                <span class="hero-pill-hd">FHD</span>
                <span class="hero-pill-glass">${yearText}</span>
                <span class="hero-pill-glass ${typeBadgeClass}">${typeLabel}</span>
                <span class="hero-pill-glass">&#128065; ${Number(movie.views || 0).toLocaleString('vi-VN')}</span>
            `;
        }
        if (descEl) {
            descEl.textContent =
                movie.description ||
                'Khám phá bộ phim hấp dẫn với chất lượng hình ảnh sắc nét trên Film Online.';
        }
    };

    const restartAutoPlay = () => {
        if (mobileHeroTimer) clearInterval(mobileHeroTimer);
        mobileHeroTimer = setInterval(() => {
            if (window.innerWidth < 768) {
                updateView(activeIdx + 1);
            }
        }, 5500);
    };

    // Chạm vào card giữa để xem phim; chạm vào card hai bên để trượt ra giữa
    cardEls.forEach((card) => {
        card.addEventListener('click', () => {
            const idx = Number(card.getAttribute('data-idx'));
            if (idx === activeIdx) {
                const url = card.getAttribute('data-watch-url');
                if (url) window.location.href = url;
            } else if (!Number.isNaN(idx)) {
                updateView(idx);
                restartAutoPlay();
            }
        });
    });

    // Bấm dot indicator để chuyển slide
    dotEls.forEach((dot) => {
        dot.addEventListener('click', () => {
            const idx = Number(dot.getAttribute('data-idx'));
            if (!Number.isNaN(idx)) {
                updateView(idx);
                restartAutoPlay();
            }
        });
    });

    // Vuốt ngang bằng ngón tay trên mobile (touch swipe)
    let touchStartX = 0;
    let touchStartY = 0;
    if (stageEl) {
        stageEl.addEventListener(
            'touchstart',
            (e) => {
                if (!e.touches || e.touches.length === 0) return;
                touchStartX = e.touches[0].clientX;
                touchStartY = e.touches[0].clientY;
            },
            { passive: true }
        );

        stageEl.addEventListener(
            'touchend',
            (e) => {
                if (!e.changedTouches || e.changedTouches.length === 0) return;
                const dx = e.changedTouches[0].clientX - touchStartX;
                const dy = e.changedTouches[0].clientY - touchStartY;
                if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy)) {
                    updateView(dx < 0 ? activeIdx + 1 : activeIdx - 1);
                    restartAutoPlay();
                }
            },
            { passive: true }
        );
    }

    updateView(0);
    restartAutoPlay();
}

function syncUrlQuery() {
    const params = new URLSearchParams();
    if (homeState.category) params.set('category', homeState.category);
    if (homeState.country) params.set('country', homeState.country);
    if (homeState.search) params.set('search', homeState.search);
    if (homeState.type) params.set('type', homeState.type);
    if (homeState.page > 1) params.set('page', String(homeState.page));

    const queryString = params.toString();
    const newUrl = queryString ? `index.html?${queryString}` : 'index.html';
    window.history.replaceState({}, '', newUrl);
}

/**
 * Nạp khu vực "Xem Tiếp" dạng slide ngang (tối đa 12 phim, chỉ gọi khi đã đăng nhập)
 */
async function loadContinueWatching() {
    const section = document.getElementById('continueWatchingSection');
    const track = document.getElementById('continueWatchingTrack');
    if (!section || !track || !isLoggedIn()) return;

    try {
        const res = await apiRequest('/user/history', 'GET', null, false, { redirectOn401: false });
        const historyList = Array.isArray(res.data) ? res.data : [];

        if (historyList.length === 0) {
            section.classList.add('d-none');
            return;
        }

        section.classList.remove('d-none');
        track.innerHTML = historyList
            .slice(0, 12)
            .map((item) => {
                const percent =
                    item.duration_seconds > 0
                        ? Math.min(100, Math.round((item.progress_seconds / item.duration_seconds) * 100))
                        : 0;
                const watchUrl = `watch.html?slug=${encodeURIComponent(item.slug)}&ep=${encodeURIComponent(
                    item.episode_number
                )}&t=${encodeURIComponent(item.progress_seconds)}`;
                const poster = escapeHtml(
                    item.poster_url || 'https://placehold.co/300x450/1f1f1f/808080?text=No+Poster'
                );
                const isSeries = item.type === 'series';
                const typeLabel = isSeries ? 'Phim bộ' : 'Phim lẻ';
                const badgeClass = isSeries ? 'badge-type-series' : 'badge-type-single';
                const timeText = `${formatTime(item.progress_seconds)} / ${formatTime(item.duration_seconds)}`;
                const metaLine = isSeries
                    ? `Tập ${escapeHtml(item.episode_number)} &middot; ${timeText}`
                    : timeText;

                return `
                    <a href="${watchUrl}" class="shelf-poster-card">
                        <div class="shelf-poster-thumb">
                            <img src="${poster}" alt="${escapeHtml(item.title)}" loading="lazy">
                            <div class="catalog-badge-bottom">
                                <span class="catalog-pill-dark">FHD</span>
                                <span class="catalog-pill-green ${badgeClass}">${typeLabel}</span>
                            </div>
                        </div>
                        <div class="shelf-progress-mini" title="Đã xem ${percent}%">
                            <div class="shelf-progress-mini-fill" style="width: ${percent}%"></div>
                        </div>
                        <div class="shelf-card-meta-center">${metaLine}</div>
                        <div class="shelf-card-title-center" title="${escapeHtml(item.title)}">
                            ${escapeHtml(item.title)}
                        </div>
                    </a>
                `;
            })
            .join('');

        bindShelfSlider(section.querySelector('.shelf-slider-box'));
    } catch {
        section.classList.add('d-none');
    }
}

/**
 * Render 1 vùng Top 10 (Phim bộ hoặc Phim lẻ) theo lượt xem cao nhất
 */
async function loadTop10Row(type, sectionId, trackId) {
    const section = document.getElementById(sectionId);
    const track = document.getElementById(trackId);
    if (!section || !track) return;

    try {
        const res = await apiRequest(
            `/movies?type=${encodeURIComponent(type)}&sort=views&limit=10`,
            'GET',
            null,
            false,
            { redirectOn401: false }
        );
        const items = Array.isArray(res.data?.items) ? res.data.items.slice(0, 10) : [];
        if (items.length === 0) {
            section.classList.add('d-none');
            return;
        }

        const typeLabel = type === 'series' ? 'Phim bộ' : 'Phim lẻ';
        const badgeTypeClass = type === 'series' ? 'badge-type-series' : 'badge-type-single';

        track.innerHTML = items
            .map((movie, idx) => {
                const rank = idx + 1;
                const poster = escapeHtml(
                    movie.poster_url || 'https://placehold.co/300x450/1f1f1f/808080?text=No+Poster'
                );
                const watchUrl = `watch.html?slug=${encodeURIComponent(movie.slug)}`;
                const subText = [movie.category_name, movie.country].filter(Boolean).join(' • ');
                const yearText = movie.release_year ? movie.release_year : 'FHD';

                return `
                    <a href="${watchUrl}" class="top10-card">
                        <div class="top10-poster-frame">
                            <img src="${poster}" alt="${escapeHtml(movie.title)}" loading="lazy">
                            <div class="catalog-badge-bottom">
                                <span class="catalog-pill-dark">FHD</span>
                                <span class="catalog-pill-green ${badgeTypeClass}">${typeLabel}</span>
                            </div>
                        </div>
                        <div class="top10-info-row">
                            <span class="top10-rank-num">${rank}</span>
                            <div class="top10-text-col">
                                <div class="top10-title" title="${escapeHtml(movie.title)}">
                                    ${escapeHtml(movie.title)}
                                </div>
                                <div class="top10-sub">${escapeHtml(subText)}</div>
                                <div class="top10-meta">
                                    ${yearText} &bull; 👁 ${Number(movie.views || 0).toLocaleString('vi-VN')}
                                </div>
                            </div>
                        </div>
                    </a>
                `;
            })
            .join('');

        section.classList.remove('d-none');
        bindShelfSlider(section.querySelector('.shelf-slider-box'));
    } catch {
        section.classList.add('d-none');
    }
}

/**
 * Nạp 2 vùng Top 10 Phim bộ & Top 10 Phim lẻ xem nhiều nhất
 */
function loadTop10Shelves() {
    loadTop10Row('series', 'top10SeriesSection', 'top10SeriesTrack');
    loadTop10Row('single', 'top10SingleSection', 'top10SingleTrack');
}

/**
 * Nạp các vùng phim dạng slide ngang chia 2 cột (Quốc gia / Loại phim, tối đa 7 phim/vùng)
 */
async function loadFeaturedShelves() {
    const container = document.getElementById('featuredShelvesList');
    if (!container || shelvesLoaded) return;

    try {
        const results = await Promise.all(
            FEATURED_SHELVES_CONFIG.map(async (shelf) => {
                try {
                    const res = await apiRequest(`/movies?${shelf.query}`, 'GET', null, false, {
                        redirectOn401: false,
                    });
                    return { ...shelf, items: res.data?.items || [] };
                } catch {
                    return { ...shelf, items: [] };
                }
            })
        );

        const nonEmpty = results.filter((s) => s.items.length > 0);
        if (nonEmpty.length === 0) {
            container.innerHTML = '';
            return;
        }

        container.innerHTML = nonEmpty
            .map((shelf) => {
                const cardsHtml = shelf.items
                    .slice(0, 7)
                    .map((movie) => {
                        const thumb = escapeHtml(
                            movie.backdrop_url ||
                                movie.poster_url ||
                                'https://placehold.co/640x360/1f1f1f/808080?text=Film+Online'
                        );
                        const watchUrl = `watch.html?slug=${encodeURIComponent(movie.slug)}`;
                        const typeLabel = movie.type === 'series' ? 'Phim bộ' : 'Phim lẻ';
                        const badgeTypeClass = movie.type === 'series' ? 'badge-type-series' : 'badge-type-single';
                        const subText = [movie.category_name, movie.release_year]
                            .filter(Boolean)
                            .join(' • ');

                        return `
                            <a href="${watchUrl}" class="shelf-landscape-card">
                                <div class="shelf-landscape-thumb">
                                    <img src="${thumb}" alt="${escapeHtml(movie.title)}" loading="lazy">
                                    <div class="shelf-landscape-badges">
                                        <span class="catalog-pill-dark">FHD</span>
                                        <span class="catalog-pill-green ${badgeTypeClass}">${typeLabel}</span>
                                    </div>
                                </div>
                                <div class="shelf-landscape-title" title="${escapeHtml(movie.title)}">
                                    ${escapeHtml(movie.title)}
                                </div>
                                <div class="shelf-landscape-sub">${escapeHtml(subText)}</div>
                            </a>
                        `;
                    })
                    .join('');

                return `
                    <section class="shelf-section">
                        <div class="shelf-split">
                            <div class="shelf-sidebar">
                                <h2 class="shelf-split-title ${shelf.titleClass}">${escapeHtml(shelf.title)}</h2>
                                <a href="${shelf.viewAllUrl}" class="shelf-view-all">
                                    Xem toàn bộ &rsaquo;
                                </a>
                            </div>
                            <div class="shelf-slider-box">
                                <button type="button" class="shelf-nav-btn prev is-hidden" aria-label="Lướt trái">&lsaquo;</button>
                                <div class="shelf-track">${cardsHtml}</div>
                                <button type="button" class="shelf-nav-btn next" aria-label="Lướt phải">&rsaquo;</button>
                            </div>
                        </div>
                    </section>
                `;
            })
            .join('');

        container.querySelectorAll('.shelf-slider-box').forEach((box) => bindShelfSlider(box));
        shelvesLoaded = true;
    } catch {
        container.innerHTML = '';
    }
}

/**
 * Nạp danh sách thể loại lên thanh lọc
 */
async function loadCategoryFilters() {
    const bar = document.getElementById('categoryFilterBar');
    if (!bar) return;

    try {
        const res = await apiRequest('/categories', 'GET', null, false, { redirectOn401: false });
        homeState.categories = Array.isArray(res.data) ? res.data : [];
        renderCategoryFilterBar();
    } catch {
        // Giữ nguyên nút "Tất cả thể loại" nếu lỗi
    }
}

function renderCategoryFilterBar() {
    const bar = document.getElementById('categoryFilterBar');
    if (!bar) return;

    const allBtn = `
        <button
            type="button"
            class="btn btn-sm ${homeState.category === '' ? 'btn-netflix' : 'btn-dark-subtle'}"
            data-category=""
        >
            Tất cả thể loại
        </button>
    `;

    const catBtns = homeState.categories
        .map(
            (cat) => `
                <button
                    type="button"
                    class="btn btn-sm ${homeState.category === cat.slug ? 'btn-netflix' : 'btn-dark-subtle'}"
                    data-category="${escapeHtml(cat.slug)}"
                >
                    ${escapeHtml(cat.name)}
                </button>
            `
        )
        .join('');

    bar.innerHTML = allBtn + catBtns;

    bar.querySelectorAll('button[data-category]').forEach((btn) => {
        btn.addEventListener('click', () => {
            homeState.category = btn.getAttribute('data-category') || '';
            homeState.page = 1;
            renderCategoryFilterBar();
            syncUrlQuery();
            loadMovies();
        });
    });
}

function updateActiveFilterBadge() {
    const badge = document.getElementById('activeFilterCount');
    if (!badge) return;

    let count = 0;
    if (homeState.category) count++;
    if (homeState.country) count++;
    if (homeState.type) count++;
    if (homeState.search) count++;

    badge.textContent = String(count);
    badge.classList.toggle('d-none', count === 0);
}

async function loadCountryFilterSelect() {
    const select = document.getElementById('countryFilterSelect');
    if (!select) return;

    try {
        const res = await apiRequest('/countries', 'GET', null, false, { redirectOn401: false });
        const countries = Array.isArray(res.data) ? res.data : [];
        select.innerHTML = [
            '<option value="">Tất cả quốc gia</option>',
            ...countries.map(
                (c) =>
                    `<option value="${escapeHtml(c)}" ${
                        homeState.country === c ? 'selected' : ''
                    }>${escapeHtml(c)}</option>`
            ),
        ].join('');
    } catch {
        // giữ nguyên option mặc định
    }
}

/**
 * Nạp lưới danh sách phim 8 cột tối giản kèm phân trang dạng pill
 */
async function loadMovies() {
    const grid = document.getElementById('moviesGrid');
    const statusEl = document.getElementById('moviesStatus');
    const titleEl = document.getElementById('moviesSectionTitle');
    if (!grid) return;

    updateHeroVisibility();
    updateActiveFilterBadge();

    const countrySelect = document.getElementById('countryFilterSelect');
    if (countrySelect && countrySelect.value !== homeState.country) {
        countrySelect.value = homeState.country;
    }

    grid.innerHTML = `
        <div class="text-center py-5 text-secondary" style="grid-column: 1 / -1;">
            <div class="spinner-border text-danger" role="status"></div>
            <p class="mt-2 mb-0">Đang tải phim...</p>
        </div>
    `;

    const params = new URLSearchParams();
    params.set('page', String(homeState.page));
    params.set('limit', String(homeState.limit));
    if (homeState.category) params.set('category', homeState.category);
    if (homeState.country) params.set('country', homeState.country);
    if (homeState.search) params.set('search', homeState.search);
    if (homeState.type) params.set('type', homeState.type);

    try {
        const res = await apiRequest(`/movies?${params.toString()}`, 'GET', null, false, {
            redirectOn401: false,
        });
        const items = res.data?.items || [];
        const pagination = res.data?.pagination || { page: 1, total_items: 0, total_pages: 0 };

        if (titleEl) {
            if (homeState.search) {
                titleEl.textContent = `Kết quả tìm kiếm: "${homeState.search}"`;
            } else if (homeState.country) {
                titleEl.textContent = `Phim ${homeState.country}`;
            } else if (homeState.category) {
                const matched = homeState.categories.find((c) => c.slug === homeState.category);
                titleEl.textContent = matched ? `Phim ${matched.name}` : 'Danh sách phim';
            } else if (homeState.type === 'single') {
                titleEl.textContent = 'Phim lẻ';
            } else if (homeState.type === 'series') {
                titleEl.textContent = 'Phim bộ';
            } else {
                titleEl.textContent = 'Khám phá phim';
            }
        }

        if (statusEl) {
            statusEl.textContent = `${pagination.total_items} phim`;
        }

        if (items.length === 0) {
            grid.innerHTML = `
                <div style="grid-column: 1 / -1;">
                    <div class="surface-card p-5 text-center text-secondary">
                        <p class="mb-2 fs-5 text-white">Không tìm thấy bộ phim nào phù hợp</p>
                        <p class="mb-3 small">Hãy thử từ khóa khác hoặc thay đổi bộ lọc.</p>
                        <button type="button" class="btn btn-netflix btn-sm" id="btnResetFilters">
                            Quay về trang chủ
                        </button>
                    </div>
                </div>
            `;
            document.getElementById('btnResetFilters')?.addEventListener('click', resetAllFilters);
            renderPagination({ page: 1, total_pages: 0 });
            return;
        }

        grid.innerHTML = items
            .map((movie) => {
                const poster = escapeHtml(
                    movie.poster_url || 'https://placehold.co/300x450/1f1f1f/808080?text=No+Poster'
                );
                const typeLabel = movie.type === 'series' ? 'Phim bộ' : 'Phim lẻ';
                const yearText = movie.release_year ? String(movie.release_year) : '';
                const subText = [movie.category_name, yearText].filter(Boolean).join(' • ');

                return `
                    <a href="watch.html?slug=${encodeURIComponent(movie.slug)}" class="catalog-poster-card">
                        <div class="catalog-poster-thumb">
                            <img src="${poster}" alt="${escapeHtml(movie.title)}" loading="lazy">
                            <div class="catalog-badge-bottom">
                                <span class="catalog-pill-dark">FHD</span>
                                <span class="catalog-pill-green ${movie.type === 'series' ? 'badge-type-series' : 'badge-type-single'}">${typeLabel}</span>
                            </div>
                        </div>
                        <div class="catalog-card-title" title="${escapeHtml(movie.title)}">
                            ${escapeHtml(movie.title)}
                        </div>
                        <div class="catalog-card-sub" title="${escapeHtml(subText)}">
                            ${escapeHtml(subText)}
                        </div>
                    </a>
                `;
            })
            .join('');

        renderPagination(pagination);
    } catch (error) {
        grid.innerHTML = `
            <div style="grid-column: 1 / -1;">
                <div class="alert alert-danger bg-dark text-danger border-danger">
                    ${escapeHtml(error.message)}
                </div>
            </div>
        `;
        renderPagination({ page: 1, total_pages: 0 });
    }
}

function resetAllFilters() {
    homeState.category = '';
    homeState.country = '';
    homeState.search = '';
    homeState.type = '';
    homeState.page = 1;
    const searchInput = document.getElementById('navbarSearchInput');
    if (searchInput) searchInput.value = '';
    const countrySelect = document.getElementById('countryFilterSelect');
    if (countrySelect) countrySelect.value = '';
    updateTypeFilterUI();
    renderCategoryFilterBar();
    updateActiveFilterBadge();
    syncUrlQuery();
    updateHeroVisibility();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderPagination(pagination) {
    const container = document.getElementById('moviesPagination');
    if (!container) return;

    const { page = 1, total_pages: totalPages = 0 } = pagination;
    if (totalPages <= 1) {
        container.innerHTML = '';
        return;
    }

    container.innerHTML = `
        <button
            type="button"
            class="catalog-page-circle"
            id="btnPagePrev"
            ${page <= 1 ? 'disabled' : ''}
            aria-label="Trang trước"
        >&lsaquo;</button>
        <div class="catalog-page-pill">
            <span>Trang</span>
            <input
                type="number"
                min="1"
                max="${totalPages}"
                value="${page}"
                id="catalogPageInput"
                class="catalog-page-input"
                aria-label="Nhập số trang"
            >
            <span>/ ${totalPages}</span>
        </div>
        <button
            type="button"
            class="catalog-page-circle"
            id="btnPageNext"
            ${page >= totalPages ? 'disabled' : ''}
            aria-label="Trang sau"
        >&rsaquo;</button>
    `;

    const goToPage = (targetPage) => {
        const clamped = Math.max(1, Math.min(totalPages, Number(targetPage) || 1));
        if (clamped === homeState.page) return;
        homeState.page = clamped;
        syncUrlQuery();
        loadMovies();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    document.getElementById('btnPagePrev')?.addEventListener('click', () => goToPage(page - 1));
    document.getElementById('btnPageNext')?.addEventListener('click', () => goToPage(page + 1));

    const pageInput = document.getElementById('catalogPageInput');
    pageInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            goToPage(pageInput.value);
        }
    });
    pageInput?.addEventListener('change', () => goToPage(pageInput.value));
}

function updateTypeFilterUI() {
    document.querySelectorAll('button[data-type-filter]').forEach((btn) => {
        const val = btn.getAttribute('data-type-filter') || '';
        btn.classList.toggle('btn-netflix', val === homeState.type);
        btn.classList.toggle('btn-dark-subtle', val !== homeState.type);
        btn.classList.toggle('active', val === homeState.type);
    });
}

function initHomePage() {
    const params = new URLSearchParams(window.location.search);
    homeState.category = (params.get('category') || '').trim();
    homeState.country = (params.get('country') || '').trim();
    homeState.search = (params.get('search') || '').trim();
    homeState.type = (params.get('type') || '').trim();
    homeState.page = Math.max(1, parseInt(params.get('page') || '1', 10) || 1);

    renderNavbar({
        activePage: 'home',
        showSearch: true,
        initialSearch: homeState.search,
        activeCategory: homeState.category,
        activeCountry: homeState.country,
        activeType: homeState.type,
    });
    renderFooter();
    updateTypeFilterUI();

    // Debounce 400ms cho thanh tìm kiếm
    const searchInput = document.getElementById('navbarSearchInput');
    const searchForm = document.getElementById('navbarSearchForm');
    if (searchForm) {
        searchForm.addEventListener('submit', (e) => {
            e.preventDefault();
            clearTimeout(searchDebounceTimer);
            homeState.search = (searchInput?.value || '').trim();
            homeState.page = 1;
            syncUrlQuery();
            loadMovies();
        });
    }
    if (searchInput) {
        searchInput.addEventListener('input', () => {
            clearTimeout(searchDebounceTimer);
            searchDebounceTimer = setTimeout(() => {
                homeState.search = searchInput.value.trim();
                homeState.page = 1;
                syncUrlQuery();
                loadMovies();
            }, 400);
        });
    }

    // Lọc Phim lẻ / Phim bộ
    document.querySelectorAll('button[data-type-filter]').forEach((btn) => {
        btn.addEventListener('click', () => {
            homeState.type = btn.getAttribute('data-type-filter') || '';
            homeState.page = 1;
            updateTypeFilterUI();
            syncUrlQuery();
            loadMovies();
        });
    });

    // Bật/tắt bảng Bộ lọc trong trang Xem toàn bộ
    const filterToggleBtn = document.getElementById('btnToggleFilterPanel');
    const filterPanel = document.getElementById('catalogFilterPanel');
    filterToggleBtn?.addEventListener('click', () => {
        if (!filterPanel) return;
        const isHidden = filterPanel.classList.toggle('d-none');
        filterToggleBtn.setAttribute('aria-expanded', String(!isHidden));
    });

    // Lọc Quốc gia trong bảng Bộ lọc
    document.getElementById('countryFilterSelect')?.addEventListener('change', (e) => {
        homeState.country = e.target.value || '';
        homeState.page = 1;
        syncUrlQuery();
        loadMovies();
    });

    // Nút đặt lại bộ lọc
    document.getElementById('btnClearAllFilters')?.addEventListener('click', resetAllFilters);

    updateHeroVisibility();
    updateActiveFilterBadge();
    loadHeroSlider();
    loadContinueWatching();
    loadTop10Shelves();
    loadFeaturedShelves();
    loadCategoryFilters();
    loadCountryFilterSelect();
    if (!shouldShowHeroSlider()) {
        loadMovies();
    }

    // Đổi nền Navbar sang tối đặc khi cuộn chuột qua Hero Slider
    const onScrollNavbar = () => {
        document.body.classList.toggle('navbar-scrolled', window.scrollY > 40);
    };
    window.addEventListener('scroll', onScrollNavbar, { passive: true });
    onScrollNavbar();
}

document.addEventListener('DOMContentLoaded', initHomePage);
