// ============================================================================
// FILM ONLINE — Movie Detail Page (SCR-04) — Chuẩn UI Tophim.rest
// ============================================================================

const movieDetailState = {
    movie: null,
    isFavorite: false,
    activeTab: 'versions',
    commentSort: 'latest',
    epChunkIndex: 0,
    selectedGifUrl: '',
};

const QUICK_REACTION_GIFS = [
    { label: 'Vỗ tay', url: 'https://media.giphy.com/media/l3q2XhfQ8oCkm1Ts4/giphy.gif' },
    { label: 'Đỉnh quá', url: 'https://media.giphy.com/media/111ebonMs90YLu/giphy.gif' },
    { label: 'Bất ngờ', url: 'https://media.giphy.com/media/5VKbvrjxpVJCM/giphy.gif' },
    { label: 'Cười xỉu', url: 'https://media.giphy.com/media/10JhviFuU2gWD6/giphy.gif' },
    { label: 'Xúc động', url: 'https://media.giphy.com/media/OPU6wzx8JrHna/giphy.gif' },
    { label: 'Ăn bắp', url: 'https://media.giphy.com/media/pUeXcg80cO8I8/giphy.gif' },
];

function resolveDetailImg(url, fallback) {
    if (typeof normalizeImageUrl === 'function') {
        const normalized = normalizeImageUrl(url || '');
        if (normalized) return normalized;
    }
    return url || fallback;
}

function getYoutubeId(url) {
    if (!url) return '';
    const str = String(url).trim();
    const patterns = [
        /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/i,
    ];
    for (const p of patterns) {
        const m = str.match(p);
        if (m) return m[1];
    }
    return '';
}

function mapStatusLabel(status) {
    if (status === 'upcoming') return 'Sắp chiếu';
    if (status === 'ongoing') return 'Đang phát';
    return 'Hoàn thành';
}

function mapLanguageLabel(lang) {
    switch (lang) {
        case 'thuyetminh':
            return 'Thuyết Minh';
        case 'longtieng':
            return 'Lồng Tiếng';
        case 'bilingual':
            return 'Vietsub + Song Ngữ';
        default:
            return 'Vietsub';
    }
}

function formatCatalogCardBottomBadge(movie) {
    if (movie.status === 'upcoming') {
        return `<span class="tophim-pill pill-upcoming">Sắp chiếu</span>`;
    }
    const epText = movie.type === 'series' ? String(movie.latest_episode || 1) : 'Full';
    if (movie.language_type === 'bilingual') {
        return `<span class="tophim-pill-split"><span class="split-pd">PĐ. ${epText}</span><span class="split-tm">TM. ${epText}</span></span>`;
    }
    if (movie.language_type === 'thuyetminh') {
        return `<span class="tophim-pill pill-tm">TM. ${epText}</span>`;
    }
    if (movie.language_type === 'longtieng') {
        return `<span class="tophim-pill pill-lt">LT. ${epText}</span>`;
    }
    return `<span class="tophim-pill pill-pd">PĐ. ${epText}</span>`;
}

function showDetailError(msg) {
    document.getElementById('movieLoading')?.classList.add('d-none');
    document.getElementById('movieContent')?.classList.add('d-none');
    const errEl = document.getElementById('movieError');
    const msgEl = document.getElementById('movieErrorMsg');
    if (msgEl) msgEl.textContent = msg;
    errEl?.classList.remove('d-none');
}

function updateDetailFavoriteUI() {
    const btn = document.getElementById('btnDetailFav');
    const svg = document.getElementById('iconFavSvg');
    const label = document.getElementById('labelFavText');
    if (!btn || !svg || !label) return;

    btn.classList.toggle('is-active', movieDetailState.isFavorite);
    svg.setAttribute('fill', movieDetailState.isFavorite ? '#F5C518' : 'none');
    svg.setAttribute('stroke', movieDetailState.isFavorite ? '#F5C518' : 'currentColor');
    label.textContent = movieDetailState.isFavorite ? 'Đã thích' : 'Yêu thích';
}

function bindSynopsisToggle(textElId, btnId, fullText) {
    const textEl = document.getElementById(textElId);
    const btn = document.getElementById(btnId);
    if (!textEl || !btn) return;

    textEl.textContent = fullText || 'Chưa có mô tả cho bộ phim này.';
    textEl.classList.add('is-clamped');

    requestAnimationFrame(() => {
        if (textEl.scrollHeight > textEl.clientHeight + 4) {
            btn.classList.remove('d-none');
            btn.onclick = () => {
                const clamped = textEl.classList.toggle('is-clamped');
                btn.textContent = clamped ? 'Xem thêm ▾' : 'Thu gọn ▴';
            };
        } else {
            btn.classList.add('d-none');
        }
    });
}

function renderBadges(movie) {
    const wrap = document.getElementById('detailBadges');
    if (!wrap) return;

    const parts = [];
    const hasExclusiveTopic =
        movie.language_type === 'vietsub' ||
        (Array.isArray(movie.topics) && movie.topics.some((t) => t.slug === 'vietsub-doc-quyen'));

    if (hasExclusiveTopic) {
        parts.push(
            `<span class="scr04-badge-exclusive"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"></polyline></svg> VIETSUB ĐỘC QUYỀN</span>`
        );
    }

    const firstEpTitle = String(movie.episodes?.[0]?.title || '').toLowerCase();
    const qualityTag = firstEpTitle.includes('4k') ? '4K' : 'FHD';
    parts.push(`<span class="scr04-badge-fhd">${qualityTag}</span>`);

    parts.push(`<span class="scr04-badge-glass">${escapeHtml(mapLanguageLabel(movie.language_type))}</span>`);

    const epTotal = Array.isArray(movie.episodes) ? movie.episodes.length : 0;
    const epStatusText =
        movie.status === 'upcoming'
            ? 'Sắp chiếu'
            : movie.type === 'series'
              ? movie.status === 'completed'
                  ? `Hoàn tất (${epTotal}/${epTotal})`
                  : `Tập ${epTotal}`
              : 'Full';
    parts.push(`<span class="scr04-badge-ep">${escapeHtml(epStatusText)}</span>`);

    if (movie.tmdb_rating) {
        parts.push(
            `<span class="scr04-badge-tmdb"><span class="tmdb-lbl">TMDb</span><span class="tmdb-val">${Number(movie.tmdb_rating).toFixed(1)}</span></span>`
        );
    }
    if (movie.imdb_rating) {
        parts.push(
            `<span class="scr04-badge-imdb"><span class="imdb-lbl">IMDb</span><span class="imdb-val">${Number(movie.imdb_rating).toFixed(1)}</span></span>`
        );
    }

    wrap.innerHTML = parts.join('');
}

function renderMetaGrid(movie) {
    const grid = document.getElementById('detailMetaGrid');
    if (!grid) return;

    const statusText = mapStatusLabel(movie.status);
    const typeText = movie.type === 'series' ? 'Phim Bộ' : 'Phim Lẻ';
    const yearText = movie.release_year || 'Đang cập nhật';
    const durText = movie.duration_minutes ? `${movie.duration_minutes} phút` : 'Đang cập nhật';
    const catHtml = movie.category_name
        ? `<a href="index.html?category=${encodeURIComponent(movie.category_slug || '')}" class="scr04-meta-link">${escapeHtml(movie.category_name)}</a>`
        : 'Đang cập nhật';
    const countryHtml = movie.country
        ? `<a href="index.html?country=${encodeURIComponent(movie.country)}" class="scr04-meta-link">${escapeHtml(movie.country)}</a>`
        : 'Đang cập nhật';
    const directorText = movie.director ? escapeHtml(movie.director) : 'Đang cập nhật';

    grid.innerHTML = `
        <div class="scr04-meta-row"><span class="scr04-meta-lbl">Trạng thái:</span><span class="scr04-meta-val">${escapeHtml(statusText)}</span></div>
        <div class="scr04-meta-row"><span class="scr04-meta-lbl">Loại:</span><span class="scr04-meta-val">${escapeHtml(typeText)}</span></div>
        <div class="scr04-meta-row"><span class="scr04-meta-lbl">Năm:</span><span class="scr04-meta-val">${escapeHtml(String(yearText))}</span></div>
        <div class="scr04-meta-row"><span class="scr04-meta-lbl">Thời lượng:</span><span class="scr04-meta-val">${escapeHtml(durText)}</span></div>
        <div class="scr04-meta-row"><span class="scr04-meta-lbl">Thể loại:</span><span class="scr04-meta-val">${catHtml}</span></div>
        <div class="scr04-meta-row"><span class="scr04-meta-lbl">Quốc gia:</span><span class="scr04-meta-val">${countryHtml}</span></div>
        <div class="scr04-meta-row scr04-meta-full"><span class="scr04-meta-lbl">Đạo diễn:</span><span class="scr04-meta-val">${directorText}</span></div>
    `;
}

function renderVersionsOrEpisodesTab(movie) {
    const panel = document.getElementById('panelVersions');
    const tabBtn = document.getElementById('tabBtnVersions');
    if (!panel) return;

    const episodes = Array.isArray(movie.episodes) ? movie.episodes : [];
    const bgUrl = escapeHtml(
        resolveDetailImg(
            movie.backdrop_url || movie.poster_url,
            'https://placehold.co/640x360/1f2233/808080?text=Film'
        )
    );

    if (episodes.length === 0) {
        panel.innerHTML = `<div class="scr04-empty-box">Phim đang được cập nhật bản chiếu / tập phim. Vui lòng quay lại sau!</div>`;
        return;
    }

    if (movie.type === 'single') {
        if (tabBtn) tabBtn.textContent = 'Bản chiếu';
        const ep = episodes[0];
        const cards = [
            {
                kind: mapLanguageLabel(movie.language_type),
                subtitle: ep.title || 'Full HD',
                url: `watch.html?slug=${encodeURIComponent(movie.slug)}&ep=${ep.episode_number}`,
                cls: movie.language_type === 'thuyetminh' ? 'is-tm' : '',
            },
        ];
        if (ep.backup_gdrive_id) {
            cards.push({
                kind: 'Server Dự Phòng',
                subtitle: `${ep.title || 'Full HD'} (Backup)`,
                url: `watch.html?slug=${encodeURIComponent(movie.slug)}&ep=${ep.episode_number}&server=backup`,
                cls: 'is-backup',
            });
        }
        // Giữ 1–2 thẻ thật đúng dữ liệu Google Drive
        panel.innerHTML = `
            <h3 class="scr04-panel-heading">Các bản chiếu</h3>
            <div class="scr04-versions-grid">
                ${cards
                    .map(
                        (c) => `
                            <article class="scr04-version-card ${c.cls}">
                                <div class="scr04-version-bg" style="background-image: url('${bgUrl}');"></div>
                                <div class="scr04-version-grad"></div>
                                <div class="scr04-version-content">
                                    <div class="scr04-version-kind">
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><line x1="6" y1="15" x2="10" y2="15"/><line x1="14" y1="15" x2="18" y2="15"/></svg>
                                        <span>${escapeHtml(c.kind)}</span>
                                    </div>
                                    <div class="scr04-version-title">${escapeHtml(movie.title)}</div>
                                    <div class="scr04-version-sub">${escapeHtml(c.subtitle)}</div>
                                    <a href="${c.url}" class="scr04-version-cta">
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M6 4.75L19.25 12L6 19.25V4.75Z"></path></svg>
                                        Xem bản này
                                    </a>
                                </div>
                            </article>
                        `
                    )
                    .join('')}
            </div>
        `;
        return;
    }

    // Phim bộ: Danh sách tập (tự chia cụm 30 tập nếu > 30 tập)
    if (tabBtn) tabBtn.textContent = `Tập phim (${episodes.length})`;
    const chunkSize = 30;
    const totalChunks = Math.ceil(episodes.length / chunkSize);
    if (movieDetailState.epChunkIndex >= totalChunks) {
        movieDetailState.epChunkIndex = 0;
    }
    const currentProgressEp = movie.watch_progress?.episode_number || 0;

    const renderChunk = () => {
        const start = movieDetailState.epChunkIndex * chunkSize;
        const slice = episodes.slice(start, start + chunkSize);

        const chunkTabs =
            totalChunks > 1
                ? `<div class="scr04-ep-chunks">
                    ${Array.from({ length: totalChunks })
                        .map((_, idx) => {
                            const s = episodes[idx * chunkSize]?.episode_number || idx * chunkSize + 1;
                            const e =
                                episodes[Math.min((idx + 1) * chunkSize - 1, episodes.length - 1)]?.episode_number ||
                                Math.min((idx + 1) * chunkSize, episodes.length);
                            return `<button type="button" class="scr04-ep-chunk-btn ${idx === movieDetailState.epChunkIndex ? 'is-active' : ''}" data-chunk="${idx}">Tập ${s}–${e}</button>`;
                        })
                        .join('')}
                   </div>`
                : '';

        panel.innerHTML = `
            <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                <h3 class="scr04-panel-heading mb-0">Danh sách tập phim</h3>
                ${chunkTabs}
            </div>
            <div class="scr04-episodes-grid">
                ${slice
                    .map((ep) => {
                        const isWatching = Number(ep.episode_number) === Number(currentProgressEp);
                        return `
                            <a
                                href="watch.html?slug=${encodeURIComponent(movie.slug)}&ep=${ep.episode_number}"
                                class="scr04-ep-pill ${isWatching ? 'is-watching' : ''}"
                                title="${escapeHtml(ep.title || 'Tập ' + ep.episode_number)}"
                            >
                                <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" class="me-1 opacity-75"><path d="M6 4.75L19.25 12L6 19.25V4.75Z"></path></svg>
                                Tập ${ep.episode_number}
                            </a>
                        `;
                    })
                    .join('')}
            </div>
        `;

        panel.querySelectorAll('[data-chunk]').forEach((btn) => {
            btn.addEventListener('click', () => {
                movieDetailState.epChunkIndex = Number(btn.getAttribute('data-chunk')) || 0;
                renderChunk();
            });
        });
    };

    renderChunk();
}

function renderGalleryTab(movie) {
    const panel = document.getElementById('panelGallery');
    if (!panel) return;

    const ytId = getYoutubeId(movie.trailer_url);
    const videosHtml = ytId
        ? `
            <h3 class="scr04-panel-heading">Videos</h3>
            <div class="scr04-gallery-videos mb-4">
                <button type="button" class="scr04-video-thumb" id="btnGalleryTrailer">
                    <img src="https://img.youtube.com/vi/${encodeURIComponent(ytId)}/hqdefault.jpg" alt="Trailer ${escapeHtml(movie.title)}">
                    <span class="scr04-video-play">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="#0f111a"><path d="M6 4.75L19.25 12L6 19.25V4.75Z"></path></svg>
                    </span>
                    <span class="scr04-video-caption">Official Trailer — ${escapeHtml(movie.title)}</span>
                </button>
            </div>
        `
        : '';

    const images = [];
    if (movie.backdrop_url) {
        images.push({
            url: resolveDetailImg(movie.backdrop_url, ''),
            label: 'Backdrop 16:9',
            cls: 'is-wide',
        });
    }
    if (movie.poster_url) {
        images.push({
            url: resolveDetailImg(movie.poster_url, ''),
            label: 'Poster 2:3',
            cls: 'is-tall',
        });
    }

    const imagesHtml =
        images.length > 0
            ? `
                <h3 class="scr04-panel-heading">Hình ảnh</h3>
                <div class="scr04-gallery-images">
                    ${images
                        .map(
                            (img) => `
                                <button type="button" class="scr04-img-thumb ${img.cls}" data-lightbox-src="${escapeHtml(img.url)}">
                                    <img src="${escapeHtml(img.url)}" alt="${escapeHtml(img.label)}">
                                </button>
                            `
                        )
                        .join('')}
                </div>
            `
            : '';

    panel.innerHTML = videosHtml + imagesHtml || `<div class="scr04-empty-box">Chưa có hình ảnh hoặc video gallery cho phim này.</div>`;

    document.getElementById('btnGalleryTrailer')?.addEventListener('click', openTrailerModal);
    panel.querySelectorAll('[data-lightbox-src]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const src = btn.getAttribute('data-lightbox-src');
            const imgEl = document.getElementById('lightboxImg');
            if (imgEl && src) {
                imgEl.src = src;
                bootstrap.Modal.getOrCreateInstance(document.getElementById('imageLightboxModal')).show();
            }
        });
    });
}

function renderActorsTab(movie) {
    const panel = document.getElementById('panelActors');
    if (!panel) return;

    const actors = Array.isArray(movie.actors) ? movie.actors : [];
    if (actors.length === 0) {
        panel.innerHTML = `<div class="scr04-empty-box">Thông tin diễn viên đang được cập nhật.</div>`;
        return;
    }

    panel.innerHTML = `
        <h3 class="scr04-panel-heading">Diễn viên (${actors.length})</h3>
        <div class="scr04-actors-grid">
            ${actors
                .map((a) => {
                    const initial = escapeHtml((a.name || 'A').trim().charAt(0).toUpperCase());
                    const avatar = a.avatar_url
                        ? `<img src="${escapeHtml(resolveDetailImg(a.avatar_url, ''))}" alt="${escapeHtml(a.name)}" class="scr04-actor-avatar-img" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='inline';"><span class="scr04-actor-avatar-fallback" style="display:none;">${initial}</span>`
                        : `<span class="scr04-actor-avatar-fallback">${initial}</span>`;
                    return `
                        <a href="index.html?actor=${encodeURIComponent(a.slug)}" class="scr04-actor-card">
                            <div class="scr04-actor-avatar-wrap">${avatar}</div>
                            <div class="scr04-actor-name">${escapeHtml(a.name)}</div>
                            <div class="scr04-actor-role">${escapeHtml(a.character_name || '')}</div>
                        </a>
                    `;
                })
                .join('')}
        </div>
    `;
}

function renderRelatedTab(movie) {
    const panel = document.getElementById('panelRelated');
    if (!panel) return;

    const related = Array.isArray(movie.related_movies) ? movie.related_movies : [];
    if (related.length === 0) {
        panel.innerHTML = `<div class="scr04-empty-box">Chưa có phim đề xuất tương tự.</div>`;
        return;
    }

    panel.innerHTML = `
        <h3 class="scr04-panel-heading">Có thể bạn sẽ thích</h3>
        <div class="scr04-related-grid">
            ${related
                .map((m) => {
                    const poster = escapeHtml(
                        resolveDetailImg(
                            m.poster_url || m.backdrop_url,
                            'https://placehold.co/300x450/16161e/808080?text=Film'
                        )
                    );
                    const scoreVal = m.imdb_rating || m.tmdb_rating;
                    const scoreHtml = scoreVal
                        ? `<span class="tophim-rating-badge">&#9733; ${Number(scoreVal).toFixed(1)}</span>`
                        : '';
                    return `
                        <a href="movie.html?slug=${encodeURIComponent(m.slug)}" class="scr04-related-card">
                            <div class="scr04-related-poster">
                                <img src="${poster}" alt="${escapeHtml(m.title)}" loading="lazy">
                                ${scoreHtml}
                                <div class="catalog-badge-bottom">${formatCatalogCardBottomBadge(m)}</div>
                            </div>
                            <div class="scr04-related-title">${escapeHtml(m.title)}</div>
                            <div class="scr04-related-sub">${escapeHtml(m.original_title || '')}</div>
                        </a>
                    `;
                })
                .join('')}
        </div>
    `;
}

function openTrailerModal() {
    const movie = movieDetailState.movie;
    if (!movie) return;

    const ytId = getYoutubeId(movie.trailer_url);
    if (!ytId) {
        const searchQuery = encodeURIComponent(`${movie.original_title || movie.title} ${movie.release_year || ''} official trailer`);
        showToast('Đang mở tìm kiếm Trailer trên YouTube...');
        window.open(`https://www.youtube.com/results?search_query=${searchQuery}`, '_blank', 'noopener');
        return;
    }

    const modalEl = document.getElementById('trailerModal');
    const iframe = document.getElementById('trailerIframe');
    const label = document.getElementById('trailerModalLabel');
    if (label) label.textContent = `Trailer — ${movie.title}`;
    if (iframe) iframe.src = `https://www.youtube.com/embed/${encodeURIComponent(ytId)}?autoplay=1&rel=0`;
    bootstrap.Modal.getOrCreateInstance(modalEl).show();
}

async function handleToggleFavoriteDetail() {
    if (!isLoggedIn()) {
        showToast('Vui lòng đăng nhập để thêm phim vào yêu thích', 'error');
        setTimeout(() => {
            window.location.href = `login.html?redirect=${encodeURIComponent(window.location.href)}`;
        }, 650);
        return;
    }

    const movieId = movieDetailState.movie?.id;
    if (!movieId) return;
    const btn = document.getElementById('btnDetailFav');
    if (btn) btn.disabled = true;
    try {
        if (movieDetailState.isFavorite) {
            await apiRequest(`/user/favorites/${movieId}`, 'DELETE');
            movieDetailState.isFavorite = false;
            showToast('Đã bỏ phim khỏi danh sách yêu thích');
        } else {
            await apiRequest(`/user/favorites/${movieId}`, 'POST');
            movieDetailState.isFavorite = true;
            showToast('Đã thêm phim vào danh sách yêu thích');
        }
        updateDetailFavoriteUI();
    } catch (err) {
        showToast(err.message, 'error');
    } finally {
        if (btn) btn.disabled = false;
    }
}

function renderDetailCommentForm(movieId) {
    const wrap = document.getElementById('detailCommentFormWrap');
    if (!wrap) return;

    if (!isLoggedIn()) {
        wrap.innerHTML = `
            <div class="scr04-cmt-guest">
                <span>Vui lòng đăng nhập để bình luận và chia sẻ cảm nhận về bộ phim này.</span>
                <a href="login.html?redirect=${encodeURIComponent(window.location.href)}" class="scr04-cmt-login-btn">
                    Đăng nhập
                </a>
            </div>
        `;
        return;
    }

    const user = getCurrentUser() || {};
    const avatar = escapeHtml(resolveAvatarUrl(user.avatar_url));
    wrap.innerHTML = `
        <form id="detailCommentForm" class="scr04-cmt-card">
            <div class="scr04-cmt-user-row">
                <img src="${avatar}" alt="Avatar" class="scr04-cmt-user-avatar" onerror="this.src='${DEFAULT_AVATAR_SVG}'">
                <span class="scr04-cmt-user-name">${escapeHtml(user.username || 'Thành viên')}</span>
            </div>
            <div class="scr04-cmt-box">
                <textarea id="detailCmtInput" maxlength="1000" rows="4" placeholder="Viết bình luận"></textarea>
                <div id="detailGifPreview" class="scr04-gif-preview d-none">
                    <img id="detailGifPreviewImg" src="" alt="GIF đã chọn">
                    <button type="button" id="btnRemoveSelectedGif" class="scr04-gif-rm-btn" aria-label="Bỏ GIF">&times;</button>
                </div>
            </div>
            <div class="scr04-cmt-toolbar position-relative">
                <div class="scr04-cmt-toolbar-left">
                    <label class="scr04-spoiler-switch">
                        <input type="checkbox" id="detailCmtSpoiler">
                        <span class="scr04-switch-slider"></span>
                        <span class="scr04-switch-label">Tiết lộ</span>
                    </label>
                    <button
                        type="button"
                        class="scr04-spoiler-help"
                        id="btnSpoilerHelp"
                        aria-label="Giải thích chế độ tiết lộ nội dung"
                        data-tooltip="Bật nếu bình luận có tiết lộ cốt truyện (Spoiler). Nội dung sẽ tự động làm mờ để tránh ảnh hưởng người chưa xem."
                    >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <circle cx="12" cy="12" r="10"></circle>
                            <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path>
                            <line x1="12" y1="17" x2="12.01" y2="17"></line>
                        </svg>
                    </button>
                    <button type="button" class="scr04-gif-btn" id="btnToggleGifPicker" aria-expanded="false">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <rect x="3" y="3" width="18" height="18" rx="3"></rect>
                            <circle cx="8.5" cy="8.5" r="1.5"></circle>
                            <polyline points="21 15 16 10 5 21"></polyline>
                        </svg>
                        <span>GIF</span>
                    </button>

                    <!-- Popover chọn GIF -->
                    <div id="detailGifPicker" class="scr04-gif-picker d-none" role="dialog" aria-label="Chọn ảnh GIF">
                        <div class="scr04-gif-picker-head">
                            <span>Chọn GIF biểu cảm</span>
                            <button type="button" id="btnCloseGifPicker" class="scr04-gif-close">&times;</button>
                        </div>
                        <div class="scr04-gif-grid">
                            ${QUICK_REACTION_GIFS.map(
                                (g) => `
                                    <button type="button" class="scr04-gif-item" data-gif-url="${escapeHtml(g.url)}" title="${escapeHtml(g.label)}">
                                        <img src="${escapeHtml(g.url)}" alt="${escapeHtml(g.label)}" loading="lazy">
                                    </button>
                                `
                            ).join('')}
                        </div>
                        <div class="scr04-gif-custom">
                            <input type="url" id="detailGifCustomInput" placeholder="Hoặc dán link ảnh GIF (https://...)">
                            <button type="button" id="btnApplyCustomGif">Chèn</button>
                        </div>
                    </div>
                </div>
                <div class="scr04-cmt-toolbar-right">
                    <span id="detailCmtCounter" class="scr04-cmt-counter">0 / 1000</span>
                    <button type="submit" id="btnDetailCmtSend" class="scr04-cmt-send-btn">
                        Gửi
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>
                    </button>
                </div>
            </div>
        </form>
    `;

    const textarea = document.getElementById('detailCmtInput');
    const counter = document.getElementById('detailCmtCounter');
    const gifPicker = document.getElementById('detailGifPicker');
    const gifBtn = document.getElementById('btnToggleGifPicker');
    const gifPreview = document.getElementById('detailGifPreview');
    const gifPreviewImg = document.getElementById('detailGifPreviewImg');

    const setSelectedGif = (url) => {
        movieDetailState.selectedGifUrl = url;
        if (url && gifPreview && gifPreviewImg) {
            gifPreviewImg.src = url;
            gifPreview.classList.remove('d-none');
        } else if (gifPreview && gifPreviewImg) {
            gifPreviewImg.src = '';
            gifPreview.classList.add('d-none');
        }
        gifPicker?.classList.add('d-none');
        gifBtn?.setAttribute('aria-expanded', 'false');
    };

    textarea?.addEventListener('input', () => {
        if (counter) counter.textContent = `${textarea.value.length} / 1000`;
    });

    gifBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        const hidden = gifPicker?.classList.toggle('d-none');
        gifBtn.setAttribute('aria-expanded', String(!hidden));
    });

    document.getElementById('btnCloseGifPicker')?.addEventListener('click', () => {
        gifPicker?.classList.add('d-none');
        gifBtn?.setAttribute('aria-expanded', 'false');
    });

    document.getElementById('btnRemoveSelectedGif')?.addEventListener('click', () => setSelectedGif(''));

    gifPicker?.querySelectorAll('[data-gif-url]').forEach((btn) => {
        btn.addEventListener('click', () => {
            setSelectedGif(btn.getAttribute('data-gif-url') || '');
        });
    });

    document.getElementById('btnApplyCustomGif')?.addEventListener('click', () => {
        const val = (document.getElementById('detailGifCustomInput')?.value || '').trim();
        if (!/^https?:\/\//i.test(val)) {
            showToast('Vui lòng nhập link GIF hợp lệ bắt đầu bằng http:// hoặc https://', 'error');
            return;
        }
        setSelectedGif(val);
        document.getElementById('detailGifCustomInput').value = '';
    });

    document.addEventListener('click', (e) => {
        if (gifPicker && !gifPicker.classList.contains('d-none')) {
            if (!e.target.closest('#detailGifPicker') && !e.target.closest('#btnToggleGifPicker')) {
                gifPicker.classList.add('d-none');
                gifBtn?.setAttribute('aria-expanded', 'false');
            }
        }
    });

    document.getElementById('detailCommentForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const content = (textarea?.value || '').trim();
        const gifUrl = movieDetailState.selectedGifUrl || '';
        const isSpoiler = Boolean(document.getElementById('detailCmtSpoiler')?.checked);
        const btn = document.getElementById('btnDetailCmtSend');
        if (!content && !gifUrl) {
            showToast('Vui lòng nhập nội dung bình luận hoặc chọn 1 ảnh GIF', 'error');
            return;
        }

        if (btn) btn.disabled = true;
        try {
            await apiRequest(`/movies/${movieId}/comments`, 'POST', {
                content,
                is_spoiler: isSpoiler,
                gif_url: gifUrl || null,
            });
            if (textarea) textarea.value = '';
            if (counter) counter.textContent = '0 / 1000';
            setSelectedGif('');
            const sp = document.getElementById('detailCmtSpoiler');
            if (sp) sp.checked = false;
            showToast('Đăng bình luận thành công!');
            await loadDetailComments(movieId);
        } catch (err) {
            showToast(err.message, 'error');
        } finally {
            if (btn) btn.disabled = false;
        }
    });
}

async function loadDetailComments(movieId) {
    const listEl = document.getElementById('detailCommentsList');
    const countEl = document.getElementById('detailCommentCount');
    if (!listEl) return;

    try {
        const res = await apiRequest(
            `/movies/${movieId}/comments?sort=${encodeURIComponent(movieDetailState.commentSort)}&limit=50`,
            'GET',
            null,
            false,
            { redirectOn401: false }
        );
        const items = res.data?.items || [];
        const total = res.data?.pagination?.total_items ?? items.length;
        if (countEl) countEl.textContent = `(${total})`;

        if (items.length === 0) {
            listEl.innerHTML = `<div class="scr04-empty-box">Chưa có bình luận nào. Hãy là người đầu tiên!</div>`;
            return;
        }

        listEl.innerHTML = items
            .map((c) => {
                const avatar = escapeHtml(resolveAvatarUrl(c.avatar_url));
                const isSpoiler = Boolean(c.is_spoiler);
                const textHtml = c.content ? `<p class="scr04-cmt-text">${escapeHtml(c.content)}</p>` : '';
                const gifHtml = c.gif_url
                    ? `<div class="scr04-cmt-gif-wrap"><img src="${escapeHtml(c.gif_url)}" alt="GIF bình luận" class="scr04-cmt-gif" loading="lazy"></div>`
                    : '';
                const innerBody = `${textHtml}${gifHtml}`;
                const contentHtml = isSpoiler
                    ? `<div class="scr04-spoiler-wrap" data-reveal-spoiler="1">
                           <div class="scr04-spoiler-badge">⚠ Tiết lộ nội dung — Bấm để xem</div>
                           <div class="scr04-spoiler-target is-blurred">${innerBody}</div>
                       </div>`
                    : innerBody;

                return `
                    <div class="scr04-cmt-item">
                        <img src="${avatar}" alt="${escapeHtml(c.username)}" class="scr04-cmt-avatar" onerror="this.src='${DEFAULT_AVATAR_SVG}'">
                        <div class="scr04-cmt-body">
                            <div class="scr04-cmt-meta">
                                <span class="scr04-cmt-author">${escapeHtml(c.username)}</span>
                                <span class="scr04-cmt-time">${escapeHtml(c.created_at || '')}</span>
                            </div>
                            ${contentHtml}
                        </div>
                    </div>
                `;
            })
            .join('');

        listEl.querySelectorAll('[data-reveal-spoiler]').forEach((el) => {
            el.addEventListener('click', () => {
                el.querySelector('.scr04-spoiler-target')?.classList.remove('is-blurred');
                el.querySelector('.scr04-spoiler-badge')?.classList.add('d-none');
            });
        });
    } catch {
        listEl.innerHTML = `<div class="scr04-empty-box">Không thể tải bình luận lúc này.</div>`;
    }
}

function bindTabs() {
    document.querySelectorAll('.scr04-tab-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            const tab = btn.getAttribute('data-tab');
            if (!tab) return;
            movieDetailState.activeTab = tab;
            document.querySelectorAll('.scr04-tab-btn').forEach((b) => {
                b.classList.toggle('is-active', b.getAttribute('data-tab') === tab);
            });
            document.querySelectorAll('.scr04-tab-panel').forEach((p) => {
                p.classList.toggle('is-active', p.getAttribute('data-panel') === tab);
            });
        });
    });
}

async function initMovieDetailPage() {
    renderNavbar({ activePage: 'movie', showSearch: true });
    renderFooter();

    const params = new URLSearchParams(window.location.search);
    const slug = (params.get('slug') || '').trim();
    if (!slug) {
        showDetailError('Thiếu thông tin đường dẫn phim (slug).');
        return;
    }

    try {
        const res = await apiRequest(`/movies/${encodeURIComponent(slug)}`, 'GET', null, false, {
            redirectOn401: false,
        });
        const movie = res.data;
        movieDetailState.movie = movie;
        movieDetailState.isFavorite = Boolean(movie.is_favorite);

        document.title = `${movie.title} — Film Online`;

        const posterUrl = resolveDetailImg(
            movie.poster_url || movie.backdrop_url,
            'https://placehold.co/500x750/16161e/808080?text=Poster'
        );
        const backdropUrl = resolveDetailImg(
            movie.backdrop_url || movie.poster_url,
            'https://placehold.co/1280x720/0f111a/808080?text=Backdrop'
        );

        const posterEl = document.getElementById('detailPoster');
        if (posterEl) {
            posterEl.src = posterUrl;
            posterEl.alt = movie.title;
        }
        const bgMain = document.getElementById('heroBackdropMain');
        const bgBlur = document.getElementById('heroBackdropBlur');
        if (bgMain) bgMain.style.backgroundImage = `url('${backdropUrl}')`;
        if (bgBlur) bgBlur.style.backgroundImage = `url('${backdropUrl}')`;

        document.getElementById('detailTitle').textContent = movie.title;
        const origEl = document.getElementById('detailOriginalTitle');
        if (origEl) {
            origEl.textContent = movie.original_title || '';
            origEl.classList.toggle('d-none', !movie.original_title);
        }

        renderBadges(movie);
        renderMetaGrid(movie);

        // Nút Xem Ngay (tự nối ?ep=&t= nếu người dùng đang xem dở)
        const watchBtn = document.getElementById('btnWatchNow');
        const watchTxt = document.getElementById('btnWatchNowText');
        if (watchBtn) {
            const prog = movie.watch_progress;
            if (prog && Number(prog.progress_seconds) > 0) {
                watchBtn.href = `watch.html?slug=${encodeURIComponent(movie.slug)}&ep=${encodeURIComponent(prog.episode_number)}&t=${encodeURIComponent(prog.progress_seconds)}`;
                if (watchTxt) {
                    watchTxt.textContent =
                        movie.type === 'series' ? `Xem Tiếp Tập ${prog.episode_number}` : 'Xem Tiếp';
                }
            } else {
                const firstEp = movie.episodes?.[0]?.episode_number || 1;
                watchBtn.href = `watch.html?slug=${encodeURIComponent(movie.slug)}&ep=${firstEp}`;
                if (watchTxt) watchTxt.textContent = 'Xem Ngay';
            }
        }

        updateDetailFavoriteUI();
        renderVersionsOrEpisodesTab(movie);
        renderGalleryTab(movie);
        renderActorsTab(movie);
        renderRelatedTab(movie);
        bindTabs();

        document.getElementById('btnOpenTrailer')?.addEventListener('click', openTrailerModal);
        document.getElementById('btnDetailFav')?.addEventListener('click', handleToggleFavoriteDetail);
        document.getElementById('btnDetailShare')?.addEventListener('click', async () => {
            try {
                await navigator.clipboard.writeText(window.location.href);
                showToast('Đã sao chép liên kết phim vào bộ nhớ tạm!');
            } catch {
                showToast('Không thể sao chép liên kết lúc này', 'error');
            }
        });
        document.getElementById('btnScrollComments')?.addEventListener('click', () => {
            document.getElementById('commentsSection')?.scrollIntoView({ behavior: 'smooth' });
            setTimeout(() => document.getElementById('detailCmtInput')?.focus(), 400);
        });

        // Xóa src iframe khi đóng modal trailer để tắt âm thanh ngay
        document.getElementById('trailerModal')?.addEventListener('hidden.bs.modal', () => {
            const iframe = document.getElementById('trailerIframe');
            if (iframe) iframe.src = '';
        });

        // Bình luận + Bộ lọc Mới nhất / Nổi bật
        document.querySelectorAll('.scr04-sort-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                const s = btn.getAttribute('data-sort') || 'latest';
                if (movieDetailState.commentSort === s) return;
                movieDetailState.commentSort = s;
                document.querySelectorAll('.scr04-sort-btn').forEach((b) => {
                    b.classList.toggle('is-active', b.getAttribute('data-sort') === s);
                });
                loadDetailComments(movie.id);
            });
        });

        renderDetailCommentForm(movie.id);
        await loadDetailComments(movie.id);

        document.getElementById('movieLoading')?.classList.add('d-none');
        document.getElementById('movieContent')?.classList.remove('d-none');

        // Đo chiều cao thật SAU khi bỏ d-none để hiện chính xác nút "Xem thêm ▾"
        bindSynopsisToggle('detailDescDesktop', 'btnToggleDescDesktop', movie.description);
        bindSynopsisToggle('detailDescMobile', 'btnToggleDescMobile', movie.description);

        let resizeTimer = null;
        window.addEventListener('resize', () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => {
                const dText = document.getElementById('detailDescDesktop');
                const dBtn = document.getElementById('btnToggleDescDesktop');
                if (dText && dBtn && dText.classList.contains('is-clamped')) {
                    dBtn.classList.toggle('d-none', dText.scrollHeight <= dText.clientHeight + 2);
                }
                const mText = document.getElementById('detailDescMobile');
                const mBtn = document.getElementById('btnToggleDescMobile');
                if (mText && mBtn && mText.classList.contains('is-clamped')) {
                    mBtn.classList.toggle('d-none', mText.scrollHeight <= mText.clientHeight + 2);
                }
            }, 150);
        });

        if (window.location.hash === '#commentsSection') {
            setTimeout(() => {
                document.getElementById('commentsSection')?.scrollIntoView({ behavior: 'smooth' });
            }, 250);
        }
    } catch (err) {
        showDetailError(err.message || 'Không thể tải thông tin bộ phim này.');
    }
}

document.addEventListener('DOMContentLoaded', initMovieDetailPage);
