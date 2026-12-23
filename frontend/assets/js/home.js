// ============================================================================
// FILM ONLINE — Home Page Logic (SCR-01: Tophim-faithful Desktop & Mobile)
// ============================================================================

const homeState = {
    category: '',
    country: '',
    search: '',
    type: '',
    language: '',
    year: '',
    topic: '',
    actor: '',
    sort: '',
    page: 1,
    limit: 24,
    categories: [],
    countries: [],
};

// Trạng thái nháp trong bảng Bộ lọc (chỉ áp dụng khi bấm "Lọc kết quả →")
const draftFilter = {
    type: '',
    country: '',
    category: '',
    language: '',
    year: '',
    sort: '',
};

let searchDebounceTimer = null;
let heroLoaded = false;
let homeDataLoaded = false;
let mobileHeroTimer = null;

function resolveImgUrl(url, fallback) {
    const raw = url || fallback;
    return typeof normalizeImageUrl === 'function' ? normalizeImageUrl(raw) : raw;
}

function shouldShowHeroSlider() {
    return (
        !homeState.category &&
        !homeState.country &&
        !homeState.search &&
        !homeState.type &&
        !homeState.language &&
        !homeState.year &&
        !homeState.topic &&
        !homeState.actor &&
        !homeState.sort &&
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
 * Định dạng badge ngôn ngữ/tập chuẩn Tophim: PĐ. Full, PĐ. 6, TM. 10, Sắp chiếu
 */
function formatAudioEpisodeBadge(movie) {
    if (movie.status === 'upcoming') {
        return { text: 'Sắp chiếu', isUpcoming: true };
    }
    const prefix =
        movie.language_type === 'thuyetminh'
            ? 'TM.'
            : movie.language_type === 'longtieng'
              ? 'LT.'
              : 'PĐ.';
    if (movie.type === 'series') {
        const ep = Number(movie.latest_episode || 1);
        const text = movie.status === 'completed' ? `${prefix} ${ep}/${ep}` : `${prefix} ${ep}`;
        return { text, isUpcoming: false };
    }
    return { text: `${prefix} Full`, isUpcoming: false };
}

function formatDurationShort(sec) {
    const total = Math.max(0, Math.floor(Number(sec) || 0));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m`;
}

/**
 * Gắn điều khiển nút mũi tên trái/phải cho 1 thanh trượt phim ngang
 */
function bindShelfSlider(sliderBox) {
    if (!sliderBox || sliderBox.dataset.sliderBound === '1') return;
    const track = sliderBox.querySelector('.shelf-track');
    const prevBtn = sliderBox.querySelector('.shelf-nav-btn.prev');
    const nextBtn = sliderBox.querySelector('.shelf-nav-btn.next');
    if (!track || !prevBtn || !nextBtn) return;

    sliderBox.dataset.sliderBound = '1';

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
    setTimeout(updateButtons, 280);
}

/**
 * Nạp toàn bộ 16 khối Trang chủ (SCR-01) bằng 1 request duy nhất GET /api/home
 */
async function loadHomeScr01() {
    const regionalContainer = document.getElementById('regionalShelvesList');
    if (homeDataLoaded) return;

    try {
        const res = await apiRequest('/home', 'GET', null, false, { redirectOn401: false });
        const data = res.data || {};
        homeDataLoaded = true;

        // Cập nhật tổng số phim ở Footer
        const totalEl = document.getElementById('footerTotalMoviesNum');
        if (totalEl && data.total_movies != null) {
            totalEl.textContent = Number(data.total_movies).toLocaleString('vi-VN');
        }

        // BLK-01: Hero Slider (Desktop 100vh + Mobile Coverflow 3D)
        renderHeroSection(data.hero || []);

        // BLK-02: Bạn đang quan tâm gì? (5 thẻ chủ đề)
        renderTopicsSection(data.topics || { total: 0, items: [] });

        // BLK-03: Xem Tiếp (chỉ Member)
        renderContinueWatchingSection(data.continue_watching || []);

        // BLK-04..06: 3 kệ Quốc gia 2 cột (16:9)
        renderRegionalShelves(data.regional_shelves || []);

        // BLK-07: Cộng đồng — Bình luận mới + 3 cột BXH
        renderCommunitySection(data.community || {});

        // BLK-08: Phim Song Ngữ
        renderPosterShelfSection('bilingualSection', 'bilingualTrack', data.bilingual_movies || [], {
            showBilingualBadge: true,
        });

        // BLK-09: Phim Mới Cập Nhật
        renderPosterShelfSection('recentlyUpdatedSection', 'recentlyUpdatedTrack', data.recently_updated || []);

        // BLK-10: Top 10 phim bộ hôm nay
        renderTop10Section('top10SeriesSection', 'top10SeriesTrack', data.top10_series || []);

        // BLK-11: Kệ biên tập Kinh Dị
        renderPosterShelfSection('editorialHorrorSection', 'editorialHorrorTrack', data.editorial_horror || []);

        // BLK-12: Phim Bộ
        renderPosterShelfSection('latestSeriesSection', 'latestSeriesTrack', data.latest_series || []);

        // BLK-13: Phim Điện Ảnh Mới Coóng
        renderPosterShelfSection('cinemaMoviesSection', 'cinemaMoviesTrack', data.cinema_movies || []);

        // BLK-14: Top 10 phim lẻ hôm nay
        renderTop10Section('top10SingleSection', 'top10SingleTrack', data.top10_single || []);

        // BLK-15: Thế giới Anime (Interactive Mini-Spotlight + 13 thumbnails)
        renderAnimeSpotlight(data.anime_spotlight || []);
    } catch (err) {
        if (regionalContainer) {
            regionalContainer.innerHTML = `
                <div class="alert alert-danger bg-dark text-danger border-danger">
                    Không thể tải dữ liệu trang chủ: ${escapeHtml(err.message)}
                </div>
            `;
        }
    }
}

/**
 * BLK-01: Render Hero Slider Desktop (100vh + 9 thumbnails) & Mobile (Coverflow 3D)
 */
function renderHeroSection(featured) {
    const section = document.getElementById('heroSliderSection');
    const carouselEl = document.getElementById('heroCarousel');
    const inner = document.getElementById('heroCarouselInner');
    const thumbsBar = document.getElementById('heroThumbsBar');
    if (!section || !carouselEl || !inner || !thumbsBar || featured.length === 0) return;

    inner.innerHTML = featured
        .map((movie, idx) => {
            const backdrop = escapeHtml(
                resolveImgUrl(
                    movie.backdrop_url || movie.poster_url,
                    'https://placehold.co/1280x720/1f1f1f/808080?text=Film+Online'
                )
            );
            const watchUrl = `watch.html?slug=${encodeURIComponent(movie.slug)}`;
            const detailUrl = `movie.html?slug=${encodeURIComponent(movie.slug)}`;
            const typeLabel = movie.type === 'series' ? 'Phim bộ' : 'Phim lẻ';
            const yearText = movie.release_year || 'N/A';
            const statusText =
                movie.status === 'upcoming'
                    ? 'Sắp chiếu'
                    : movie.type === 'series'
                      ? `Tập ${movie.latest_episode || 1}`
                      : 'Hoàn tất';
            const tmdbHtml = movie.tmdb_rating
                ? `<span class="hero-pill-tmdb">TMDb ${Number(movie.tmdb_rating).toFixed(1)}</span>`
                : '';
            const origTitle = movie.original_title && movie.original_title !== movie.title
                ? movie.original_title
                : movie.category_name || 'Phim nổi bật';
            const favActive = movie.is_favorited ? 'is-fav' : '';
            const favIcon = movie.is_favorited ? '♥' : '♡';

            return `
                <div class="carousel-item ${idx === 0 ? 'active' : ''}">
                    <div class="hero-slide">
                        <div class="hero-backdrop" style="background-image: url('${backdrop}');"></div>
                        <div class="hero-overlay"></div>
                        <div class="container hero-content">
                            <div class="col-12 col-lg-7 col-xl-6">
                                <h2 class="hero-title text-white mb-1">${escapeHtml(movie.title)}</h2>
                                <div class="hero-subtitle mb-3">${escapeHtml(origTitle)}</div>
                                <div class="hero-meta-badges mb-3">
                                    <span class="hero-pill-hd">FHD</span>
                                    <span class="hero-pill-glass">${yearText}</span>
                                    <span class="hero-pill-glass ${movie.type === 'series' ? 'badge-type-series' : 'badge-type-single'}">${typeLabel}</span>
                                    <span class="hero-pill-glass">${statusText}</span>
                                    ${tmdbHtml}
                                </div>
                                <p class="hero-desc mb-4">
                                    ${escapeHtml(movie.description || 'Khám phá bộ phim hấp dẫn với chất lượng hình ảnh sắc nét trên Film Online.')}
                                </p>
                                <div class="hero-actions">
                                    <a href="${watchUrl}" class="hero-play-btn" title="Xem phim ngay" aria-label="Xem phim ${escapeHtml(movie.title)}">
                                        &#9654;
                                    </a>
                                    <div class="hero-action-pill">
                                        <button
                                            type="button"
                                            class="hero-icon-btn btn-hero-fav ${favActive}"
                                            data-movie-id="${movie.id}"
                                            title="Thêm vào yêu thích"
                                            aria-label="Yêu thích"
                                        >
                                            ${favIcon}
                                        </button>
                                        <span class="hero-action-divider"></span>
                                        <a
                                            href="${detailUrl}"
                                            class="hero-icon-btn"
                                            title="Chi tiết phim"
                                            aria-label="Chi tiết phim"
                                        >
                                            &#9432;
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

    thumbsBar.innerHTML = featured
        .map((movie, idx) => {
            const thumb = escapeHtml(
                resolveImgUrl(
                    movie.backdrop_url || movie.poster_url,
                    'https://placehold.co/160x90/1f1f1f/808080?text=Film'
                )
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

    thumbsBar.querySelectorAll('.hero-thumb-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            const index = Number(btn.getAttribute('data-slide-index'));
            if (bsCarousel && !Number.isNaN(index)) {
                bsCarousel.to(index);
            }
        });
    });

    carouselEl.addEventListener('slide.bs.carousel', (event) => {
        const nextIdx = event.to;
        thumbsBar.querySelectorAll('.hero-thumb-btn').forEach((btn, i) => {
            btn.classList.toggle('active', i === nextIdx);
        });
    });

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

    renderMobileHeroSlider(featured);
    heroLoaded = true;
    updateHeroVisibility();
}

/**
 * BLK-01 Mobile (< 768px): Coverflow Poster 3D + 3 pill lọc nhanh (Đề xuất / Phim Bộ / Phim Lẻ)
 */
function renderMobileHeroSlider(featured) {
    const container = document.getElementById('heroMobileSlider');
    if (!container || !Array.isArray(featured) || featured.length === 0) return;

    const total = featured.length;
    let activeIdx = 0;

    const cardsHtml = featured
        .map((movie, idx) => {
            const poster = escapeHtml(
                resolveImgUrl(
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
            <div class="hero-mobile-quick-pills">
                <a href="index.html" class="hero-mobile-qpill is-active">Đề xuất</a>
                <a href="index.html?type=series" class="hero-mobile-qpill">Phim Bộ</a>
                <a href="index.html?type=single" class="hero-mobile-qpill">Phim Lẻ</a>
            </div>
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
        const bgUrl = resolveImgUrl(
            movie.backdrop_url || movie.poster_url,
            'https://placehold.co/720x1080/141414/555555?text=Film+Online'
        );
        const watchUrl = `watch.html?slug=${encodeURIComponent(movie.slug)}`;
        const statusText =
            movie.type === 'series'
                ? movie.status === 'completed'
                    ? `Hoàn tất (${movie.latest_episode || 1}/${movie.latest_episode || 1})`
                    : `Tập ${movie.latest_episode || 1}`
                : 'Full';
        const yearText = movie.release_year || 'N/A';

        if (bgEl) {
            bgEl.style.backgroundImage = `url('${bgUrl.replace(/'/g, "\\'")}')`;
        }

        cardEls.forEach((card, idx) => {
            const offset = getCircularOffset(idx, activeIdx);
            card.classList.remove('is-active', 'is-prev', 'is-next', 'is-far-prev', 'is-far-next');
            if (offset === 0) card.classList.add('is-active');
            else if (offset === -1) card.classList.add('is-prev');
            else if (offset === 1) card.classList.add('is-next');
            else if (offset < -1) card.classList.add('is-far-prev');
            else card.classList.add('is-far-next');
        });

        dotEls.forEach((dot, idx) => {
            dot.classList.toggle('is-active', idx === activeIdx);
        });

        if (titleEl) titleEl.textContent = movie.title || '';
        if (subtitleEl) {
            subtitleEl.textContent =
                movie.original_title && movie.original_title !== movie.title
                    ? movie.original_title
                    : [movie.category_name, movie.country].filter(Boolean).join(' • ') || 'Phim nổi bật';
        }
        if (playBtn) playBtn.href = watchUrl;
        if (infoBtn) infoBtn.href = watchUrl;
        if (metaEl) {
            metaEl.innerHTML = `
                <span class="hero-pill-glass">${yearText}</span>
                <span class="hero-pill-hd">FHD</span>
                <span class="hero-pill-glass">${escapeHtml(statusText)}</span>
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

    dotEls.forEach((dot) => {
        dot.addEventListener('click', () => {
            const idx = Number(dot.getAttribute('data-idx'));
            if (!Number.isNaN(idx)) {
                updateView(idx);
                restartAutoPlay();
            }
        });
    });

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

/**
 * BLK-02: Bạn đang quan tâm gì? (5 thẻ màu gradient + ô thứ 6 "+16 chủ đề" trên Mobile)
 */
function renderTopicsSection(topicsData) {
    const section = document.getElementById('topicsSection');
    const grid = document.getElementById('topicsGrid');
    const items = Array.isArray(topicsData?.items) ? topicsData.items : [];
    const total = Number(topicsData?.total || items.length);
    if (!section || !grid || items.length === 0) return;

    const extraCount = Math.max(0, total - items.length);
    const cardsHtml = items
        .map(
            (t) => `
                <a href="index.html?topic=${encodeURIComponent(t.slug)}" class="topic-card" style="background: ${escapeHtml(t.bg_gradient)};">
                    <h3 class="topic-card-title">${escapeHtml(t.name)}</h3>
                    <span class="topic-card-cta">Xem chủ đề &rsaquo;</span>
                </a>
            `
        )
        .join('');

    const moreTileHtml = `
        <a href="index.html?sort=updated_at" class="topic-card topic-card-more d-flex d-md-none">
            <h3 class="topic-card-title">+ ${extraCount > 0 ? extraCount : 16} chủ đề</h3>
            <span class="topic-card-cta">Khám phá &rsaquo;</span>
        </a>
    `;

    grid.innerHTML = cardsHtml + moreTileHtml;
    section.classList.remove('d-none');
}

/**
 * BLK-03: Xem Tiếp (chỉ Member, tối đa 12 phim, có nút xóa nhanh ×)
 */
function renderContinueWatchingSection(historyList) {
    const section = document.getElementById('continueWatchingSection');
    const track = document.getElementById('continueWatchingTrack');
    if (!section || !track || !isLoggedIn() || !Array.isArray(historyList) || historyList.length === 0) {
        if (section) section.classList.add('d-none');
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
                resolveImgUrl(item.poster_url, 'https://placehold.co/300x450/1f1f1f/808080?text=No+Poster')
            );
            const isSeries = item.type === 'series';
            const typeLabel = isSeries ? 'Phim bộ' : 'Phim lẻ';
            const badgeClass = isSeries ? 'badge-type-series' : 'badge-type-single';
            const timeText = `${formatDurationShort(item.progress_seconds)} / ${formatDurationShort(item.duration_seconds)}`;
            const metaLine = isSeries
                ? `Tập ${escapeHtml(item.episode_number)} &bull; ${timeText}`
                : timeText;

            return `
                <div class="shelf-poster-card cw-card-wrap" data-cw-movie-id="${item.movie_id}">
                    <button
                        type="button"
                        class="card-corner-remove btn-remove-cw"
                        data-movie-id="${item.movie_id}"
                        title="Xóa khỏi danh sách"
                        aria-label="Xóa khỏi danh sách"
                    >&times;</button>
                    <a href="${watchUrl}" class="text-decoration-none text-reset d-flex flex-column">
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
                        <div class="shelf-card-title-center" title="${escapeHtml(item.title)}">${escapeHtml(item.title)}</div>
                        ${
                            item.original_title && item.original_title !== item.title
                                ? `<div class="shelf-card-sub-center">${escapeHtml(item.original_title)}</div>`
                                : ''
                        }
                    </a>
                </div>
            `;
        })
        .join('');

    track.querySelectorAll('.btn-remove-cw').forEach((btn) => {
        btn.addEventListener('click', async (e) => {
            e.preventDefault();
            e.stopPropagation();
            const movieId = btn.getAttribute('data-movie-id');
            if (!movieId) return;
            try {
                await apiRequest(`/user/history/${movieId}`, 'DELETE');
                const card = btn.closest('.cw-card-wrap');
                if (card) card.remove();
                if (track.querySelectorAll('.cw-card-wrap').length === 0) {
                    section.classList.add('d-none');
                }
                showToast('Đã xóa phim khỏi danh sách Xem tiếp');
            } catch (err) {
                showToast(err.message || 'Không thể xóa mục này', 'error');
            }
        });
    });

    bindShelfSlider(section.querySelector('.shelf-slider-box'));
}

/**
 * BLK-04..06: 3 kệ Quốc gia 2 cột (Ảnh ngang 16:9)
 */
function renderRegionalShelves(shelves) {
    const container = document.getElementById('regionalShelvesList');
    if (!container) return;

    const validShelves = shelves.filter((s) => Array.isArray(s.items) && s.items.length > 0);
    if (validShelves.length === 0) {
        container.innerHTML = '';
        return;
    }

    container.innerHTML = `<div class="regional-shelves-card">${validShelves
        .map((shelf) => {
            const viewAllUrl = `index.html?country=${encodeURIComponent(shelf.country)}`;
            const cardsHtml = shelf.items
                .map((movie) => {
                    const thumb = escapeHtml(
                        resolveImgUrl(
                            movie.backdrop_url || movie.poster_url,
                            'https://placehold.co/640x360/1f1f1f/808080?text=No+Image'
                        )
                    );
                    const watchUrl = `movie.html?slug=${encodeURIComponent(movie.slug)}`;
                    const badge = formatAudioEpisodeBadge(movie);
                    const sub =
                        movie.original_title && movie.original_title !== movie.title
                            ? movie.original_title
                            : [movie.category_name, movie.release_year].filter(Boolean).join(' • ');

                    return `
                        <a href="${watchUrl}" class="shelf-landscape-card">
                            <div class="shelf-landscape-thumb">
                                <img src="${thumb}" alt="${escapeHtml(movie.title)}" loading="lazy">
                                <div class="shelf-landscape-badges">
                                    <span class="${badge.isUpcoming ? 'badge-upcoming-pill' : 'catalog-pill-dark'}">${escapeHtml(badge.text)}</span>
                                </div>
                            </div>
                            <div class="shelf-landscape-title" title="${escapeHtml(movie.title)}">${escapeHtml(movie.title)}</div>
                            <div class="shelf-landscape-sub">${escapeHtml(sub)}</div>
                        </a>
                    `;
                })
                .join('');

            return `
                <section class="shelf-section regional-shelf-item">
                    <div class="shelf-split">
                        <div class="shelf-sidebar">
                            <h2 class="shelf-split-title ${escapeHtml(shelf.title_class || 'shelf-title-gold')}">${escapeHtml(shelf.title)}</h2>
                            <a href="${viewAllUrl}" class="shelf-view-all">Xem toàn bộ &rsaquo;</a>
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
        .join('')}</div>`;

    container.querySelectorAll('.shelf-slider-box').forEach((box) => bindShelfSlider(box));
}

/**
 * BLK-07: Bảng Cộng Đồng — BÌNH LUẬN MỚI + 3 cột BXH (Sôi Nổi Nhất / Yêu Thích Nhất / Thể Loại Hot)
 */
function renderCommunitySection(community) {
    const section = document.getElementById('communitySection');
    const cmtTrack = document.getElementById('recentCommentsTrack');
    const trendList = document.getElementById('rankTrendingList');
    const favList = document.getElementById('rankFavoritedList');
    const catList = document.getElementById('rankHotCatsList');
    if (!section || !cmtTrack) return;

    const comments = Array.isArray(community.recent_comments) ? community.recent_comments : [];
    const trending = Array.isArray(community.trending_movies) ? community.trending_movies : [];
    const favorited = Array.isArray(community.top_favorited_movies) ? community.top_favorited_movies : [];
    const hotCats = Array.isArray(community.hot_categories) ? community.hot_categories : [];

    if (comments.length === 0 && trending.length === 0) return;

    cmtTrack.innerHTML = comments
        .map((c) => {
            const bg = escapeHtml(
                resolveImgUrl(c.movie?.backdrop_url || c.movie?.poster_url, 'https://placehold.co/400x220/1a1a1a/555')
            );
            const miniPoster = escapeHtml(
                resolveImgUrl(c.movie?.poster_url, 'https://placehold.co/80x120/1a1a1a/555')
            );
            const avatar = escapeHtml(resolveAvatarUrl(c.user?.avatar_url));
            const isAdmin = c.user?.role === 'admin';
            const watchUrl = `watch.html?slug=${encodeURIComponent(c.movie?.slug || '')}#commentsSection`;

            return `
                <a href="${watchUrl}" class="community-cmt-card">
                    <div class="community-cmt-bg" style="background-image: url('${bg}');"></div>
                    <div class="community-cmt-body">
                        <div class="d-flex align-items-start justify-content-between gap-2 mb-2">
                            <div class="d-flex align-items-center gap-2 min-w-0">
                                <img src="${avatar}" alt="${escapeHtml(c.user?.username || 'User')}" class="community-cmt-avatar" onerror="this.src='${DEFAULT_AVATAR_SVG}'">
                                <div class="min-w-0">
                                    <div class="d-flex align-items-center gap-1">
                                        <span class="community-cmt-user">${escapeHtml(c.user?.username || 'Thành viên')}</span>
                                        ${isAdmin ? '<span class="badge-admin-mini">ADMIN</span>' : ''}
                                    </div>
                                    <div class="community-cmt-movie">${escapeHtml(c.movie?.title || '')}</div>
                                </div>
                            </div>
                            <img src="${miniPoster}" alt="${escapeHtml(c.movie?.title || '')}" class="community-cmt-poster" loading="lazy">
                        </div>
                        <p class="community-cmt-text">${escapeHtml(c.content || '')}</p>
                        <div class="community-cmt-stats">
                            <span>&#9825; 0</span>
                            <span>&middot;</span>
                            <span>&#128172; 0</span>
                        </div>
                    </div>
                </a>
            `;
        })
        .join('');

    const btnPrev = document.getElementById('btnCmtPrev');
    const btnNext = document.getElementById('btnCmtNext');
    if (btnPrev && btnNext) {
        btnPrev.onclick = () => cmtTrack.scrollBy({ left: -340, behavior: 'smooth' });
        btnNext.onclick = () => cmtTrack.scrollBy({ left: 340, behavior: 'smooth' });
    }

    const renderRankMovieItem = (m, i) => {
        const poster = escapeHtml(
            resolveImgUrl(m.poster_url, 'https://placehold.co/60x90/1f1f1f/808080?text=F')
        );
        return `
            <li>
                <a href="movie.html?slug=${encodeURIComponent(m.slug)}" class="rank-movie-link">
                    <span class="rank-idx">${i + 1}.</span>
                    <span class="rank-trend-up" aria-hidden="true">&#8599;</span>
                    <img src="${poster}" alt="${escapeHtml(m.title)}" class="rank-mini-poster" loading="lazy">
                    <span class="rank-name">${escapeHtml(m.title)}</span>
                </a>
            </li>
        `;
    };

    if (trendList) {
        trendList.innerHTML = trending.map(renderRankMovieItem).join('');
    }

    if (favList) {
        favList.innerHTML = favorited.map(renderRankMovieItem).join('');
    }

    if (catList) {
        catList.innerHTML = hotCats
            .map(
                (cat, i) => `
                    <a href="index.html?category=${encodeURIComponent(cat.slug)}" class="rank-cat-pill">
                        <span class="rank-cat-num">${i + 1}.</span>
                        <span>${escapeHtml(cat.name)}</span>
                    </a>
                `
            )
            .join('');
    }

    section.classList.remove('d-none');
}

/**
 * Render kệ Poster dọc 2:3 dùng chung cho BLK-08 (Song Ngữ), BLK-09, BLK-11, BLK-12, BLK-13
 */
function renderPosterShelfSection(sectionId, trackId, items, options = {}) {
    const section = document.getElementById(sectionId);
    const track = document.getElementById(trackId);
    if (!section || !track || !Array.isArray(items) || items.length === 0) return;

    const showBilingualBadge = Boolean(options.showBilingualBadge);

    track.innerHTML = items
        .map((movie) => {
            const poster = escapeHtml(
                resolveImgUrl(movie.poster_url, 'https://placehold.co/300x450/1f1f1f/808080?text=No+Poster')
            );
            const watchUrl = `movie.html?slug=${encodeURIComponent(movie.slug)}`;
            const badge = formatAudioEpisodeBadge(movie);
            const orig =
                movie.original_title && movie.original_title !== movie.title
                    ? movie.original_title
                    : [movie.category_name, movie.release_year].filter(Boolean).join(' • ');

            return `
                <a href="${watchUrl}" class="shelf-poster-card">
                    <div class="shelf-poster-thumb">
                        <img src="${poster}" alt="${escapeHtml(movie.title)}" loading="lazy">
                        ${
                            showBilingualBadge || movie.language_type === 'bilingual'
                                ? `<span class="badge-bilingual-top">
                                       <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8l6 6"/><path d="M4 14l6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="M22 22l-5-10-5 10"/><path d="M14 18h6"/></svg>
                                       <span>Song Ngữ</span>
                                   </span>`
                                : ''
                        }
                        <div class="catalog-badge-bottom">
                            <span class="${badge.isUpcoming ? 'badge-upcoming-pill' : 'catalog-pill-dark'}">${escapeHtml(badge.text)}</span>
                        </div>
                    </div>
                    <div class="shelf-card-title-left mt-2" title="${escapeHtml(movie.title)}">${escapeHtml(movie.title)}</div>
                    <div class="shelf-card-sub-left">${escapeHtml(orig)}</div>
                </a>
            `;
        })
        .join('');

    section.classList.remove('d-none');
    bindShelfSlider(section.querySelector('.shelf-slider-box'));
}

/**
 * BLK-10 & BLK-14: Top 10 phim bộ / phim lẻ hôm nay (vát góc xen kẽ + số vàng in nghiêng)
 */
function renderTop10Section(sectionId, trackId, items) {
    const section = document.getElementById(sectionId);
    const track = document.getElementById(trackId);
    if (!section || !track || !Array.isArray(items) || items.length === 0) return;

    track.innerHTML = items
        .slice(0, 10)
        .map((movie, idx) => {
            const rank = idx + 1;
            const slantClass = rank % 2 === 1 ? 'top10-slant-right' : 'top10-slant-left';
            const poster = escapeHtml(
                resolveImgUrl(movie.poster_url, 'https://placehold.co/300x450/1f1f1f/808080?text=No+Poster')
            );
            const watchUrl = `movie.html?slug=${encodeURIComponent(movie.slug)}`;
            const badge = formatAudioEpisodeBadge(movie);
            const statusText = movie.status === 'ongoing' ? 'Đang phát' : 'Hoàn tất';
            const orig =
                movie.original_title && movie.original_title !== movie.title
                    ? movie.original_title
                    : movie.category_name || 'Phim nổi bật';

            return `
                <a href="${watchUrl}" class="top10-card">
                    <div class="top10-poster-box ${slantClass}">
                        <img src="${poster}" alt="${escapeHtml(movie.title)}" loading="lazy">
                        <div class="catalog-badge-bottom">
                            <span class="${badge.isUpcoming ? 'badge-upcoming-pill' : 'catalog-pill-dark'}">${escapeHtml(badge.text)}</span>
                        </div>
                    </div>
                    <div class="top10-info-row">
                        <div class="top10-rank-num">${rank}</div>
                        <div class="top10-meta-col">
                            <div class="top10-title" title="${escapeHtml(movie.title)}">${escapeHtml(movie.title)}</div>
                            <div class="top10-sub">${escapeHtml(orig)}</div>
                            <div class="top10-meta">FHD &bull; ${statusText}</div>
                        </div>
                    </div>
                </a>
            `;
        })
        .join('');

    section.classList.remove('d-none');
    bindShelfSlider(section.querySelector('.shelf-slider-box'));
}

/**
 * BLK-15: Thế giới Anime — Interactive Mini-Spotlight + 13 clickable thumbnails
 */
function renderAnimeSpotlight(items) {
    const section = document.getElementById('animeSpotlightSection');
    const box = document.getElementById('animeSpotlightBox');
    if (!section || !box || !Array.isArray(items) || items.length === 0) return;

    const list = items.slice(0, 13);
    let activeIdx = 0;

    const thumbsHtml = list
        .map((m, idx) => {
            const poster = escapeHtml(
                resolveImgUrl(m.poster_url, 'https://placehold.co/120x180/1f1f1f/808080?text=Anime')
            );
            return `
                <button
                    type="button"
                    class="anime-thumb-btn ${idx === 0 ? 'is-active' : ''}"
                    data-anime-idx="${idx}"
                    title="${escapeHtml(m.title)}"
                >
                    <img src="${poster}" alt="${escapeHtml(m.title)}" loading="lazy">
                </button>
            `;
        })
        .join('');

    box.innerHTML = `
        <a href="#" class="anime-stage" id="animeStageLink">
            <div class="anime-stage-bg" id="animeStageBg"></div>
            <div class="anime-stage-fade"></div>
            <div class="anime-stage-content">
                <h3 class="anime-stage-title" id="animeStageTitle"></h3>
                <div class="anime-stage-orig" id="animeStageOrig"></div>
                <div class="anime-stage-badges" id="animeStageBadges"></div>
                <div class="anime-stage-genres" id="animeStageGenres"></div>
                <p class="anime-stage-desc" id="animeStageDesc"></p>
            </div>
        </a>
        <div class="anime-thumbs-strip" id="animeThumbsStrip">${thumbsHtml}</div>
    `;

    const stageLink = box.querySelector('#animeStageLink');
    const bgEl = box.querySelector('#animeStageBg');
    const titleEl = box.querySelector('#animeStageTitle');
    const origEl = box.querySelector('#animeStageOrig');
    const badgesEl = box.querySelector('#animeStageBadges');
    const genresEl = box.querySelector('#animeStageGenres');
    const descEl = box.querySelector('#animeStageDesc');
    const thumbBtns = Array.from(box.querySelectorAll('.anime-thumb-btn'));

    const setActive = (idx) => {
        activeIdx = idx;
        const m = list[idx];
        const bgUrl = resolveImgUrl(
            m.backdrop_url || m.poster_url,
            'https://placehold.co/1280x720/1a1a1a/555'
        );
        const watchUrl = `movie.html?slug=${encodeURIComponent(m.slug)}`;
        if (stageLink) stageLink.href = watchUrl;
        if (bgEl) bgEl.style.backgroundImage = `url('${bgUrl.replace(/'/g, "\\'")}')`;
        if (titleEl) titleEl.textContent = m.title || '';
        if (origEl) origEl.textContent = m.original_title || m.country || 'Anime';
        if (badgesEl) {
            badgesEl.innerHTML = `
                ${
                    m.imdb_rating
                        ? `<span class="split-rating-pill"><span class="split-rating-key is-imdb">IMDb</span><span class="split-rating-val">${Number(m.imdb_rating).toFixed(1)}</span></span>`
                        : ''
                }
                ${
                    m.tmdb_rating
                        ? `<span class="split-rating-pill"><span class="split-rating-key is-tmdb">TMDb</span><span class="split-rating-val">${Number(m.tmdb_rating).toFixed(1)}</span></span>`
                        : ''
                }
                <span class="hero-pill-glass">${m.release_year || '2026'}</span>
            `;
        }
        if (genresEl) {
            const tags = [m.category_name || 'Hoạt hình', m.country || 'Nhật Bản'].filter(Boolean);
            genresEl.innerHTML = tags
                .map((tag) => `<span class="anime-genre-chip">${escapeHtml(tag)}</span>`)
                .join('');
        }
        if (descEl) {
            descEl.textContent =
                m.description || 'Bộ anime đặc sắc với đồ họa mãn nhãn và cốt truyện đầy cảm xúc.';
        }

        thumbBtns.forEach((btn, i) => btn.classList.toggle('is-active', i === idx));
    };

    thumbBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
            const i = Number(btn.getAttribute('data-anime-idx'));
            if (!Number.isNaN(i)) setActive(i);
        });
    });

    setActive(0);
    section.classList.remove('d-none');
}

// ============================================================================
// CHẾ ĐỘ DANH MỤC / TÌM KIẾM / XEM TOÀN BỘ (SCR-02 — Chuẩn 100% Tophim)
// ============================================================================

function syncUrlQuery() {
    const params = new URLSearchParams();
    if (homeState.category) params.set('category', homeState.category);
    if (homeState.country) params.set('country', homeState.country);
    if (homeState.search) params.set('search', homeState.search);
    if (homeState.type) params.set('type', homeState.type);
    if (homeState.language) params.set('language', homeState.language);
    if (homeState.year) params.set('year', homeState.year);
    if (homeState.topic) params.set('topic', homeState.topic);
    if (homeState.actor) params.set('actor', homeState.actor);
    if (homeState.sort) params.set('sort', homeState.sort);
    if (homeState.page > 1) params.set('page', String(homeState.page));

    const queryString = params.toString();
    const newUrl = queryString ? `index.html?${queryString}` : 'index.html';
    window.history.replaceState({}, '', newUrl);
}

function syncDraftFromState() {
    draftFilter.type = homeState.type;
    draftFilter.country = homeState.country;
    draftFilter.category = homeState.category;
    draftFilter.language = homeState.language;
    draftFilter.year = homeState.year;
    draftFilter.sort = homeState.sort;
    renderDraftFilterUI();
}

function renderDraftFilterUI() {
    document.querySelectorAll('#filterTypeChips .tophim-chip').forEach((btn) => {
        btn.classList.toggle('is-active', (btn.getAttribute('data-draft-type') || '') === draftFilter.type);
    });
    document.querySelectorAll('#filterCountryChips .tophim-chip').forEach((btn) => {
        btn.classList.toggle('is-active', (btn.getAttribute('data-draft-country') || '') === draftFilter.country);
    });
    document.querySelectorAll('#filterCategoryChips .tophim-chip').forEach((btn) => {
        btn.classList.toggle('is-active', (btn.getAttribute('data-draft-category') || '') === draftFilter.category);
    });
    document.querySelectorAll('#filterLanguageChips .tophim-chip').forEach((btn) => {
        btn.classList.toggle('is-active', (btn.getAttribute('data-draft-language') || '') === draftFilter.language);
    });
    const presetYears = ['', '2026', '2025', '2024', '2023', '2022', '2021', '2020', 'older'];
    const isPresetYear = presetYears.includes(draftFilter.year);
    document.querySelectorAll('#filterYearChips .tophim-chip').forEach((btn) => {
        btn.classList.toggle(
            'is-active',
            isPresetYear && (btn.getAttribute('data-draft-year') || '') === draftFilter.year
        );
    });
    const customYearInput = document.getElementById('filterCustomYearInput');
    if (customYearInput) {
        customYearInput.value = !isPresetYear && draftFilter.year ? draftFilter.year : '';
    }
    document.querySelectorAll('#filterSortChips .tophim-chip').forEach((btn) => {
        btn.classList.toggle('is-active', (btn.getAttribute('data-draft-sort') || '') === draftFilter.sort);
    });
}

function updateActiveFilterBadge() {
    const countEl = document.getElementById('activeFilterCount');
    const chipsBar = document.getElementById('activeFilterChipsBar');
    const activeEntries = [];

    if (homeState.type) {
        activeEntries.push({ key: 'type', label: homeState.type === 'series' ? 'Loại: Phim bộ' : 'Loại: Phim lẻ' });
    }
    if (homeState.country) {
        activeEntries.push({ key: 'country', label: `Quốc gia: ${homeState.country}` });
    }
    if (homeState.category) {
        const matched = homeState.categories.find((c) => c.slug === homeState.category);
        activeEntries.push({ key: 'category', label: `Thể loại: ${matched ? matched.name : homeState.category}` });
    }
    if (homeState.language) {
        const langMap = { vietsub: 'Phụ đề', thuyetminh: 'Thuyết minh', longtieng: 'Lồng tiếng', bilingual: 'Song Ngữ' };
        activeEntries.push({ key: 'language', label: `Ngôn ngữ: ${langMap[homeState.language] || homeState.language}` });
    }
    if (homeState.year) {
        activeEntries.push({ key: 'year', label: homeState.year === 'older' ? 'Năm: Trước 2020' : `Năm: ${homeState.year}` });
    }
    if (homeState.topic) {
        activeEntries.push({ key: 'topic', label: `Chủ đề: ${homeState.topic.replace(/-/g, ' ')}` });
    }
    if (homeState.actor) {
        activeEntries.push({ key: 'actor', label: `Diễn viên: ${homeState.actor.replace(/-/g, ' ')}` });
    }
    if (homeState.search) {
        activeEntries.push({ key: 'search', label: `Tìm: "${homeState.search}"` });
    }

    if (countEl) {
        countEl.textContent = String(activeEntries.length);
        countEl.classList.toggle('d-none', activeEntries.length === 0);
    }

    if (chipsBar) {
        if (activeEntries.length === 0) {
            chipsBar.innerHTML = '';
        } else {
            chipsBar.innerHTML =
                activeEntries
                    .map(
                        (e) => `
                            <span class="catalog-active-chip">
                                <span>${escapeHtml(e.label)}</span>
                                <button type="button" class="btn-rm-active-chip" data-rm-key="${e.key}" aria-label="Bỏ lọc">&times;</button>
                            </span>
                        `
                    )
                    .join('') +
                (activeEntries.length >= 2
                    ? '<button type="button" class="catalog-active-clear-all" id="btnQuickClearChips">Xóa tất cả</button>'
                    : '');

            chipsBar.querySelectorAll('.btn-rm-active-chip').forEach((btn) => {
                btn.addEventListener('click', () => {
                    const key = btn.getAttribute('data-rm-key');
                    if (key && key in homeState) {
                        homeState[key] = '';
                        if (key === 'search') {
                            const si = document.getElementById('navbarSearchInput');
                            if (si) si.value = '';
                        }
                        homeState.page = 1;
                        syncDraftFromState();
                        syncUrlQuery();
                        if (shouldShowHeroSlider()) {
                            updateHeroVisibility();
                            if (!homeDataLoaded) loadHomeScr01();
                        } else {
                            loadMovies();
                        }
                    }
                });
            });
            document.getElementById('btnQuickClearChips')?.addEventListener('click', resetAllFilters);
        }
    }
}

function resetAllFilters() {
    homeState.category = '';
    homeState.country = '';
    homeState.search = '';
    homeState.type = '';
    homeState.language = '';
    homeState.year = '';
    homeState.topic = '';
    homeState.actor = '';
    homeState.sort = '';
    homeState.page = 1;

    const searchInput = document.getElementById('navbarSearchInput');
    if (searchInput) searchInput.value = '';

    syncDraftFromState();
    updateActiveFilterBadge();
    syncUrlQuery();
    document.getElementById('catalogFilterPanel')?.classList.add('d-none');
    document.getElementById('btnToggleFilterPanel')?.setAttribute('aria-expanded', 'false');
    updateHeroVisibility();
    if (!homeDataLoaded) {
        loadHomeScr01();
    }
}

function renderCategoryFilterChips() {
    const bar = document.getElementById('filterCategoryChips');
    if (!bar) return;

    bar.innerHTML = [
        `<button type="button" class="tophim-chip ${draftFilter.category === '' ? 'is-active' : ''}" data-draft-category="">Tất cả</button>`,
        ...homeState.categories.map(
            (cat) =>
                `<button type="button" class="tophim-chip ${draftFilter.category === cat.slug ? 'is-active' : ''}" data-draft-category="${escapeHtml(cat.slug)}">${escapeHtml(cat.name)}</button>`
        ),
    ].join('');

    bar.querySelectorAll('.tophim-chip').forEach((btn) => {
        btn.addEventListener('click', () => {
            draftFilter.category = btn.getAttribute('data-draft-category') || '';
            renderDraftFilterUI();
        });
    });
}

function renderCountryFilterChips() {
    const bar = document.getElementById('filterCountryChips');
    if (!bar) return;

    bar.innerHTML = [
        `<button type="button" class="tophim-chip ${draftFilter.country === '' ? 'is-active' : ''}" data-draft-country="">Tất cả</button>`,
        ...homeState.countries.map(
            (c) =>
                `<button type="button" class="tophim-chip ${draftFilter.country === c ? 'is-active' : ''}" data-draft-country="${escapeHtml(c)}">${escapeHtml(c)}</button>`
        ),
    ].join('');

    bar.querySelectorAll('.tophim-chip').forEach((btn) => {
        btn.addEventListener('click', () => {
            draftFilter.country = btn.getAttribute('data-draft-country') || '';
            renderDraftFilterUI();
        });
    });
}

async function loadCategoryFilters() {
    try {
        const res = await apiRequest('/categories', 'GET', null, false, { redirectOn401: false });
        homeState.categories = Array.isArray(res.data) ? res.data : [];
        renderCategoryFilterChips();
        updateActiveFilterBadge();
    } catch {
        // giữ nguyên
    }
}

async function loadCountryFilterChips() {
    try {
        const res = await apiRequest('/countries', 'GET', null, false, { redirectOn401: false });
        homeState.countries = Array.isArray(res.data) ? res.data : [];
        renderCountryFilterChips();
    } catch {
        // giữ nguyên
    }
}

/**
 * Tạo cụm nhãn cạnh dưới poster chuẩn 100% Tophim (phẳng đáy, bo góc trên, tách đôi PĐ. + TM. cho Song Ngữ)
 */
function buildTophimBottomBadgesHtml(movie) {
    if (movie.status === 'upcoming') {
        return `<div class="tophim-card-bottom-bar"><span class="tophim-pill-upcoming">Sắp chiếu</span></div>`;
    }
    const ep = Number(movie.latest_episode || 1);
    const epText = movie.type === 'series' ? String(ep) : 'Full';

    if (movie.language_type === 'bilingual') {
        return `
            <div class="tophim-card-bottom-bar">
                <span class="tophim-pill-pd">PĐ. ${epText}</span>
                <span class="tophim-pill-tm">TM. ${epText}</span>
            </div>
        `;
    }
    if (movie.language_type === 'thuyetminh') {
        return `<div class="tophim-card-bottom-bar"><span class="tophim-pill-tm">TM. ${epText}</span></div>`;
    }
    if (movie.language_type === 'longtieng') {
        return `<div class="tophim-card-bottom-bar"><span class="tophim-pill-pd">LT. ${epText}</span></div>`;
    }
    return `<div class="tophim-card-bottom-bar"><span class="tophim-pill-pd">PĐ. ${epText}</span></div>`;
}

async function loadMovies() {
    const grid = document.getElementById('moviesGrid');
    const statusEl = document.getElementById('moviesStatus');
    const titleEl = document.getElementById('moviesSectionTitle');
    if (!grid) return;

    updateHeroVisibility();
    updateActiveFilterBadge();

    grid.innerHTML = `
        <div class="text-center py-5 text-secondary" style="grid-column: 1 / -1;">
            <div class="spinner-border text-warning" role="status"></div>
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
    if (homeState.language) params.set('language', homeState.language);
    if (homeState.year) params.set('year', homeState.year);
    if (homeState.topic) params.set('topic', homeState.topic);
    if (homeState.actor) params.set('actor', homeState.actor);
    if (homeState.sort) params.set('sort', homeState.sort);

    // Nạp song song dãy Diễn viên khớp từ khóa nếu đang tìm kiếm (SCR-03)
    loadMatchedActorsForSearch(homeState.search);

    try {
        const res = await apiRequest(`/movies?${params.toString()}`, 'GET', null, false, {
            redirectOn401: false,
        });
        const items = res.data?.items || [];
        const pagination = res.data?.pagination || { page: 1, total_items: 0, total_pages: 0 };

        if (titleEl) {
            if (homeState.search) {
                titleEl.textContent = `Kết quả tìm kiếm: "${homeState.search}"`;
            } else if (homeState.actor) {
                titleEl.textContent = `Phim có sự tham gia của: ${homeState.actor.replace(/-/g, ' ')}`;
            } else if (homeState.topic) {
                titleEl.textContent = `Chủ đề: ${homeState.topic.replace(/-/g, ' ')}`;
            } else if (homeState.language === 'bilingual') {
                titleEl.textContent = 'Phim Song Ngữ';
            } else if (homeState.country) {
                titleEl.textContent = `Phim ${homeState.country}`;
            } else if (homeState.category) {
                const matched = homeState.categories.find((c) => c.slug === homeState.category);
                titleEl.textContent = matched ? `Phim ${matched.name}` : 'Danh sách phim';
            } else if (homeState.type === 'single') {
                titleEl.textContent = 'Phim Lẻ';
            } else if (homeState.type === 'series') {
                titleEl.textContent = 'Phim Bộ';
            } else if (homeState.sort === 'updated_at') {
                titleEl.textContent = 'Phim Mới Cập Nhật';
            } else if (homeState.sort === 'views') {
                titleEl.textContent = 'Phim Xem Nhiều Nhất';
            } else if (homeState.sort === 'imdb') {
                titleEl.textContent = 'Phim Điểm IMDb Cao';
            } else {
                titleEl.textContent = 'Khám phá phim';
            }
        }

        if (statusEl) {
            statusEl.textContent = `${Number(pagination.total_items).toLocaleString('vi-VN')} phim`;
        }

        if (items.length === 0) {
            grid.innerHTML = `
                <div style="grid-column: 1 / -1;">
                    <div class="surface-card p-5 text-center text-secondary">
                        <p class="mb-2 fs-5 text-white">Không tìm thấy bộ phim nào phù hợp</p>
                        <p class="mb-3 small">Hãy thử từ khóa khác (có thể gõ không dấu) hoặc khám phá nhanh bên dưới:</p>
                        <div class="d-flex flex-wrap justify-content-center gap-2 mb-4">
                            <a href="index.html?language=bilingual" class="fyp-chip">&#127760; Phim Song Ngữ</a>
                            <a href="index.html?sort=updated_at" class="fyp-chip">&#10024; Phim Mới Cập Nhật</a>
                            <a href="index.html?category=hanh-dong" class="fyp-chip">&#128293; Phim Hành Động</a>
                            <a href="index.html?category=hoat-hinh" class="fyp-chip">&#127916; Thế Giới Anime</a>
                        </div>
                        <div class="d-flex justify-content-center gap-2">
                            <button type="button" class="btn btn-sm btn-outline-light" id="btnReopenFilter">Mở lại bộ lọc</button>
                            <button type="button" class="btn btn-sm btn-netflix" id="btnResetFilters">Đặt lại tất cả</button>
                        </div>
                    </div>
                </div>
            `;
            document.getElementById('btnResetFilters')?.addEventListener('click', resetAllFilters);
            document.getElementById('btnReopenFilter')?.addEventListener('click', () => {
                document.getElementById('catalogFilterPanel')?.classList.remove('d-none');
                document.getElementById('btnToggleFilterPanel')?.setAttribute('aria-expanded', 'true');
            });
            renderPagination({ page: 1, total_pages: 0 });
            return;
        }

        grid.innerHTML = items
            .map((movie) => {
                const poster = escapeHtml(
                    resolveImgUrl(movie.poster_url, 'https://placehold.co/300x450/1f1f1f/808080?text=No+Poster')
                );
                const ratingVal = movie.imdb_rating ?? movie.tmdb_rating;
                const ratingHtml = ratingVal
                    ? `<span class="tophim-card-star">&#9733; ${Number(ratingVal).toFixed(1)}</span>`
                    : '';
                const bottomBadgesHtml = buildTophimBottomBadgesHtml(movie);
                const subText =
                    movie.original_title && movie.original_title !== movie.title
                        ? movie.original_title
                        : [movie.category_name, movie.release_year].filter(Boolean).join(' • ');

                return `
                    <a href="movie.html?slug=${encodeURIComponent(movie.slug)}" class="catalog-poster-card tophim-catalog-card">
                        <div class="catalog-poster-thumb">
                            <img src="${poster}" alt="${escapeHtml(movie.title)}" loading="lazy">
                            ${ratingHtml}
                            ${bottomBadgesHtml}
                        </div>
                        <div class="catalog-card-title tophim-card-title" title="${escapeHtml(movie.title)}">${escapeHtml(movie.title)}</div>
                        <div class="catalog-card-sub tophim-card-sub">${escapeHtml(subText)}</div>
                    </a>
                `;
            })
            .join('');

        renderPagination(pagination);
    } catch (err) {
        grid.innerHTML = `
            <div style="grid-column: 1 / -1;">
                <div class="alert alert-danger bg-dark text-danger border-danger">
                    Không thể tải danh sách phim: ${escapeHtml(err.message)}
                </div>
            </div>
        `;
    }
}

function renderPagination(pagination) {
    const container = document.getElementById('moviesPagination');
    if (!container) return;

    const totalPages = pagination.total_pages || 0;
    const page = pagination.page || 1;
    if (totalPages <= 1) {
        container.innerHTML = '';
        return;
    }

    container.innerHTML = `
        <button type="button" class="catalog-page-circle tophim-page-circle" id="btnPagePrev" ${page <= 1 ? 'disabled' : ''} aria-label="Trang trước">&lsaquo;</button>
        <div class="catalog-page-pill tophim-page-pill">
            <span>Trang</span>
            <input type="number" id="catalogPageInput" class="catalog-page-input" min="1" max="${totalPages}" value="${page}" aria-label="Nhập số trang">
            <span>/ ${totalPages}</span>
        </div>
        <button type="button" class="catalog-page-circle tophim-page-circle" id="btnPageNext" ${page >= totalPages ? 'disabled' : ''} aria-label="Trang sau">&rsaquo;</button>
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

function bindTophimFilterEvents() {
    const filterToggleBtn = document.getElementById('btnToggleFilterPanel');
    const filterPanel = document.getElementById('catalogFilterPanel');

    const closePanel = () => {
        filterPanel?.classList.add('d-none');
        filterToggleBtn?.setAttribute('aria-expanded', 'false');
    };

    filterToggleBtn?.addEventListener('click', () => {
        if (!filterPanel) return;
        const willOpen = filterPanel.classList.contains('d-none');
        if (willOpen) {
            syncDraftFromState();
        }
        filterPanel.classList.toggle('d-none');
        filterToggleBtn.setAttribute('aria-expanded', String(willOpen));
    });

    document.getElementById('btnCloseFilterPanel')?.addEventListener('click', closePanel);
    document.getElementById('btnClearAllFilters')?.addEventListener('click', resetAllFilters);

    document.querySelectorAll('#filterTypeChips .tophim-chip').forEach((btn) => {
        btn.addEventListener('click', () => {
            draftFilter.type = btn.getAttribute('data-draft-type') || '';
            renderDraftFilterUI();
        });
    });

    document.querySelectorAll('#filterLanguageChips .tophim-chip').forEach((btn) => {
        btn.addEventListener('click', () => {
            draftFilter.language = btn.getAttribute('data-draft-language') || '';
            renderDraftFilterUI();
        });
    });

    document.querySelectorAll('#filterYearChips .tophim-chip').forEach((btn) => {
        btn.addEventListener('click', () => {
            draftFilter.year = btn.getAttribute('data-draft-year') || '';
            renderDraftFilterUI();
        });
    });

    const customYearInput = document.getElementById('filterCustomYearInput');
    customYearInput?.addEventListener('input', () => {
        const val = customYearInput.value.trim();
        draftFilter.year = val;
        document.querySelectorAll('#filterYearChips .tophim-chip').forEach((btn) => {
            btn.classList.toggle('is-active', val === '' && (btn.getAttribute('data-draft-year') || '') === '');
        });
    });

    document.querySelectorAll('#filterSortChips .tophim-chip').forEach((btn) => {
        btn.addEventListener('click', () => {
            draftFilter.sort = btn.getAttribute('data-draft-sort') || '';
            renderDraftFilterUI();
        });
    });

    document.getElementById('btnApplyCatalogFilters')?.addEventListener('click', () => {
        if (draftFilter.year && draftFilter.year !== 'older') {
            const yNum = Number(draftFilter.year);
            if (!Number.isInteger(yNum) || yNum < 1900 || yNum > 2100) {
                showToast('Năm sản xuất phải nằm trong khoảng 1900 – 2100', 'error');
                return;
            }
        }
        homeState.type = draftFilter.type;
        homeState.country = draftFilter.country;
        homeState.category = draftFilter.category;
        homeState.language = draftFilter.language;
        homeState.year = draftFilter.year;
        homeState.sort = draftFilter.sort;
        homeState.page = 1;
        closePanel();
        syncUrlQuery();
        if (shouldShowHeroSlider()) {
            // Người dùng chọn "Tất cả" hết trong trang danh mục -> vẫn giữ chế độ khám phá tất cả
            homeState.sort = 'updated_at';
            syncUrlQuery();
        }
        loadMovies();
    });
}

async function loadMatchedActorsForSearch(query) {
    const sec = document.getElementById('matchedActorsSection');
    const bar = document.getElementById('matchedActorsBar');
    if (!sec || !bar) return;

    const q = String(query || '').trim();
    if (q.length < 2) {
        sec.classList.add('d-none');
        bar.innerHTML = '';
        return;
    }

    try {
        const res = await apiRequest(`/search/suggest?q=${encodeURIComponent(q)}`, 'GET', null, false, {
            redirectOn401: false,
        });
        const actors = Array.isArray(res.data?.actors) ? res.data.actors : [];
        if (actors.length === 0) {
            sec.classList.add('d-none');
            bar.innerHTML = '';
            return;
        }
        bar.innerHTML = actors
            .map((a) => {
                const init = escapeHtml((a.name || 'A').trim().charAt(0).toUpperCase());
                const avHtml = a.avatar_url
                    ? `<img src="${escapeHtml(a.avatar_url)}" alt="${escapeHtml(a.name)}" class="matched-actor-img">`
                    : `<span class="matched-actor-init">${init}</span>`;
                const countTxt = a.movie_count > 0 ? `<span class="matched-actor-cnt">${a.movie_count} phim</span>` : '';
                return `
                    <a href="index.html?actor=${encodeURIComponent(a.slug)}" class="matched-actor-chip">
                        ${avHtml}
                        <span class="matched-actor-name">${escapeHtml(a.name)}</span>
                        ${countTxt}
                        <span class="text-secondary">&rsaquo;</span>
                    </a>
                `;
            })
            .join('');
        sec.classList.remove('d-none');
    } catch {
        sec.classList.add('d-none');
    }
}

function initHomePage() {
    const params = new URLSearchParams(window.location.search);
    homeState.category = (params.get('category') || '').trim();
    homeState.country = (params.get('country') || '').trim();
    homeState.search = (params.get('search') || '').trim();
    homeState.type = (params.get('type') || '').trim();
    homeState.language = (params.get('language') || '').trim();
    homeState.year = (params.get('year') || '').trim();
    homeState.topic = (params.get('topic') || '').trim();
    homeState.actor = (params.get('actor') || '').trim();
    homeState.sort = (params.get('sort') || '').trim();
    homeState.page = Math.max(1, parseInt(params.get('page') || '1', 10) || 1);

    if (homeState.search && typeof saveRecentSearch === 'function') {
        saveRecentSearch(homeState.search);
    }

    renderNavbar({
        activePage: 'home',
        showSearch: true,
        initialSearch: homeState.search,
        activeCategory: homeState.category,
        activeCountry: homeState.country,
        activeType: homeState.type,
    });
    renderFooter();
    syncDraftFromState();

    const searchInput = document.getElementById('navbarSearchInput');
    const searchForm = document.getElementById('navbarSearchForm');
    if (searchForm) {
        searchForm.addEventListener('submit', (e) => {
            e.preventDefault();
            clearTimeout(searchDebounceTimer);
            const dropdown = document.getElementById('liveSearchDropdown');
            if (dropdown) dropdown.classList.add('d-none');
            homeState.search = (searchInput?.value || '').trim();
            homeState.page = 1;
            if (homeState.search && typeof saveRecentSearch === 'function') {
                saveRecentSearch(homeState.search);
            }
            syncUrlQuery();
            if (shouldShowHeroSlider()) {
                updateHeroVisibility();
                if (!homeDataLoaded) loadHomeScr01();
            } else {
                loadMovies();
            }
        });
    }

    bindTophimFilterEvents();

    updateHeroVisibility();
    updateActiveFilterBadge();
    loadCategoryFilters();
    loadCountryFilterChips();

    if (shouldShowHeroSlider()) {
        loadHomeScr01();
    } else {
        loadMovies();
    }

    const onScrollNavbar = () => {
        document.body.classList.toggle('navbar-scrolled', window.scrollY > 40);
    };
    window.addEventListener('scroll', onScrollNavbar, { passive: true });
    onScrollNavbar();
}

document.addEventListener('DOMContentLoaded', initHomePage);
