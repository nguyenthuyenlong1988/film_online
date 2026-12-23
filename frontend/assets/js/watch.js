// ============================================================================
// FILM ONLINE — Watch Page Logic (SCR-05) — Chuẩn UI Tophim.rest
// ============================================================================

const watchState = {
    movie: null,
    currentEpisode: null,
    usingBackupServer: false,
    isFavorite: false,
    initialUrlTime: 0,
    commentSort: 'latest',
    selectedGifUrl: '',
    epChunkIndex: 0,
    autoNext: localStorage.getItem('film_online_auto_next') !== '0',
    ambientGlow: localStorage.getItem('film_online_ambient_glow') === '1',
};

const WATCH_QUICK_GIFS = [
    { label: 'Vỗ tay', url: 'https://media.giphy.com/media/l3q2XhfQ8oCkm1Ts4/giphy.gif' },
    { label: 'Đỉnh quá', url: 'https://media.giphy.com/media/111ebonMs90YLu/giphy.gif' },
    { label: 'Bất ngờ', url: 'https://media.giphy.com/media/5VKbvrjxpVJCM/giphy.gif' },
    { label: 'Cười xỉu', url: 'https://media.giphy.com/media/10JhviFuU2gWD6/giphy.gif' },
    { label: 'Xúc động', url: 'https://media.giphy.com/media/OPU6wzx8JrHna/giphy.gif' },
    { label: 'Ăn bắp', url: 'https://media.giphy.com/media/pUeXcg80cO8I8/giphy.gif' },
];

function resolveWatchImg(url, fallback) {
    if (typeof normalizeImageUrl === 'function') {
        const normalized = normalizeImageUrl(url || '');
        if (normalized) return normalized;
    }
    return url || fallback;
}

function buildDrivePreviewUrl(gdriveId) {
    return `https://drive.google.com/file/d/${encodeURIComponent(gdriveId)}/preview`;
}

function mapWatchStatusLabel(status) {
    if (status === 'upcoming') return 'Sắp chiếu';
    if (status === 'ongoing') return 'Đang phát';
    return 'Hoàn thành';
}

function mapWatchLangLabel(lang) {
    if (lang === 'thuyetminh') return 'Thuyết Minh';
    if (lang === 'longtieng') return 'Lồng Tiếng';
    if (lang === 'bilingual') return 'Song Ngữ';
    return 'Phụ Đề';
}

function showWatchError(message) {
    document.getElementById('watchLoading')?.classList.add('d-none');
    document.getElementById('watchContent')?.classList.add('d-none');
    const errBox = document.getElementById('watchError');
    const errMsg = document.getElementById('watchErrorMessage');
    if (errMsg) errMsg.textContent = message;
    errBox?.classList.remove('d-none');
}

function showResumeBanner(episodeNumber, seconds) {
    const banner = document.getElementById('resumeBanner');
    const text = document.getElementById('resumeBannerText');
    if (!banner || !text) return;

    if (seconds > 0) {
        const epText = watchState.movie?.type === 'single' ? '' : `Tập ${episodeNumber} `;
        text.textContent = `💡 Lần trước bạn đang xem dở ${epText}ở mốc ${formatTime(seconds)}. Hãy tua trình phát đến mốc này để xem tiếp!`;
        banner.classList.remove('d-none');
    } else {
        banner.classList.add('d-none');
    }
}

function updateFavoriteButtonUI() {
    const btn = document.getElementById('btnFavorite');
    const svg = document.getElementById('tbFavSvg');
    const label = document.getElementById('tbFavLabel');
    if (!btn) return;

    btn.classList.toggle('is-active', watchState.isFavorite);
    if (svg) {
        svg.setAttribute('fill', watchState.isFavorite ? '#F5C518' : 'none');
        svg.setAttribute('stroke', watchState.isFavorite ? '#F5C518' : 'currentColor');
    }
    if (label) {
        label.textContent = watchState.isFavorite ? 'Đã thích' : 'Yêu thích';
    }
}

function updateAutoNextUI() {
    const lbl = document.getElementById('autoNextLabel');
    const pill = document.getElementById('autoNextPill');
    if (lbl) lbl.classList.toggle('is-gold', watchState.autoNext);
    if (pill) {
        pill.textContent = watchState.autoNext ? 'ON' : 'OFF';
        pill.classList.toggle('is-on', watchState.autoNext);
    }
}

function updateAmbientGlowUI() {
    const outer = document.getElementById('playerOuter');
    const pill = document.getElementById('ambientPill');
    const btn = document.getElementById('btnAmbientToggle');
    document.body.classList.toggle('scr05-ambient-active', watchState.ambientGlow);
    outer?.classList.toggle('has-ambient', watchState.ambientGlow);
    btn?.classList.toggle('is-active', watchState.ambientGlow);
    if (pill) {
        pill.textContent = watchState.ambientGlow ? 'BẬT' : 'CÀI ĐẶT';
        pill.classList.toggle('is-on', watchState.ambientGlow);
    }
}

function updateServerDropdownUI() {
    const sel = document.getElementById('serverSelect');
    const ep = watchState.currentEpisode;
    if (!sel || !ep) return;

    const opts = [`<option value="main">Máy chủ 1 (Chính)</option>`];
    if (ep.backup_gdrive_id) {
        opts.push(`<option value="backup">Máy chủ 2 (Dự phòng)</option>`);
    }
    sel.innerHTML = opts.join('');
    sel.value = watchState.usingBackupServer && ep.backup_gdrive_id ? 'backup' : 'main';
}

function applyCurrentPlayerSource() {
    const ep = watchState.currentEpisode;
    const iframe = document.getElementById('videoPlayerFrame');
    const extBtn = document.getElementById('btnOpenDriveExternal');
    if (!ep) return;

    const targetId = watchState.usingBackupServer && ep.backup_gdrive_id ? ep.backup_gdrive_id : ep.gdrive_id;
    if (iframe && targetId) {
        iframe.src = buildDrivePreviewUrl(targetId);
    }
    if (extBtn && targetId) {
        extBtn.href = `https://drive.google.com/file/d/${encodeURIComponent(targetId)}/view`;
        extBtn.classList.remove('d-none');
    }
    updateServerDropdownUI();
    renderMainEpisodesOrVersions();
}

function selectEpisode(episode, options = {}) {
    const { saveHistory = false, resumeSeconds = 0, useBackup = false } = options;
    if (!episode) return;

    const durationSeconds =
        Number(episode.duration_seconds) > 0
            ? Number(episode.duration_seconds)
            : Number(options.durationSeconds) > 0
              ? Number(options.durationSeconds)
              : 0;

    watchState.currentEpisode = episode;
    watchState.usingBackupServer = Boolean(useBackup && episode.backup_gdrive_id);

    const topTitle = document.getElementById('playerTopTitle');
    if (topTitle && watchState.movie) {
        const epLabel =
            watchState.movie.type === 'single'
                ? episode.title || 'Tập Full'
                : `Tập ${episode.episode_number}`;
        topTitle.textContent = `${watchState.movie.title} - ${epLabel}`;
    }

    applyCurrentPlayerSource();
    renderDrawerEpisodes();

    // Cập nhật URL không reload
    const newParams = new URLSearchParams();
    newParams.set('slug', watchState.movie.slug);
    newParams.set('ep', String(episode.episode_number));
    if (resumeSeconds > 0) newParams.set('t', String(resumeSeconds));
    if (watchState.usingBackupServer) newParams.set('server', 'backup');
    window.history.replaceState({}, '', `watch.html?${newParams.toString()}`);

    const progressInput = document.getElementById('progressTimeInput');
    const durationInfo = document.getElementById('episodeDurationInfo');
    if (progressInput) progressInput.value = resumeSeconds > 0 ? formatTime(resumeSeconds) : '';
    if (durationInfo) {
        durationInfo.textContent =
            durationSeconds > 0
                ? `⏱ Thời lượng: ${formatTime(durationSeconds)}`
                : '⏱ Thời lượng: Đang cập nhật';
    }

    showResumeBanner(episode.episode_number, resumeSeconds);

    if (saveHistory && isLoggedIn()) {
        apiRequest(
            '/user/history',
            'POST',
            {
                movie_id: watchState.movie.id,
                episode_id: episode.id,
                progress_seconds: resumeSeconds,
                duration_seconds: durationSeconds,
            },
            false,
            { redirectOn401: false }
        ).catch(() => {});
    }
}

/**
 * Render Drawer trượt ngang Danh sách tập (350px, #1a1b20)
 */
function renderDrawerEpisodes() {
    const list = document.getElementById('drawerEpisodesList');
    const titleEl = document.getElementById('drawerMovieTitle');
    const movie = watchState.movie;
    if (!list || !movie) return;

    if (titleEl) titleEl.textContent = movie.title;
    const episodes = Array.isArray(movie.episodes) ? movie.episodes : [];
    const thumb = escapeHtml(
        resolveWatchImg(
            movie.backdrop_url || movie.poster_url,
            'https://placehold.co/200x112/1a1b20/808080?text=EP'
        )
    );

    if (episodes.length === 0) {
        list.innerHTML = `<div class="p-4 text-center text-secondary small">Chưa có tập phim nào.</div>`;
        return;
    }

    list.innerHTML = episodes
        .map((ep) => {
            const isActive = watchState.currentEpisode && Number(ep.id) === Number(watchState.currentEpisode.id);
            const label = movie.type === 'single' ? ep.title || 'Tập Full' : `Tập ${ep.episode_number}`;
            const durText = ep.duration_seconds > 0 ? formatTime(ep.duration_seconds) : '';
            return `
                <button type="button" class="scr05-drawer-item ${isActive ? 'is-active' : ''}" data-drawer-ep-id="${ep.id}">
                    <div class="scr05-drawer-thumb">
                        <img src="${thumb}" alt="${escapeHtml(label)}" loading="lazy">
                    </div>
                    <div class="scr05-drawer-meta">
                        <div class="scr05-drawer-ep-name">${escapeHtml(label)}</div>
                        ${durText ? `<div class="scr05-drawer-ep-dur">${durText}</div>` : ''}
                    </div>
                </button>
            `;
        })
        .join('');

    list.querySelectorAll('[data-drawer-ep-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const id = Number(btn.getAttribute('data-drawer-ep-id'));
            const target = episodes.find((e) => Number(e.id) === id);
            if (target) {
                selectEpisode(target, { saveHistory: true, resumeSeconds: 0 });
                closeEpisodeDrawer();
                showToast(`Đang phát ${movie.type === 'single' ? target.title : 'Tập ' + target.episode_number}`);
            }
        });
    });
}

function openEpisodeDrawer() {
    const bd = document.getElementById('episodeDrawerBackdrop');
    if (!bd) return;
    bd.classList.remove('d-none');
    requestAnimationFrame(() => bd.classList.add('is-open'));
}

function closeEpisodeDrawer() {
    const bd = document.getElementById('episodeDrawerBackdrop');
    if (!bd) return;
    bd.classList.remove('is-open');
    setTimeout(() => bd.classList.add('d-none'), 260);
}

/**
 * Render khu vực "Các bản chiếu" (Phim lẻ) hoặc "Danh sách tập phim" (Phim bộ, chia cụm 30)
 */
function renderMainEpisodesOrVersions() {
    const heading = document.getElementById('episodesHeading');
    const chunkBar = document.getElementById('episodesChunkBar');
    const list = document.getElementById('episodesList');
    const movie = watchState.movie;
    if (!list || !movie) return;

    const episodes = Array.isArray(movie.episodes) ? movie.episodes : [];
    const bgUrl = escapeHtml(
        resolveWatchImg(
            movie.backdrop_url || movie.poster_url,
            'https://placehold.co/640x360/1f2233/808080?text=Film'
        )
    );

    if (episodes.length === 0) {
        if (chunkBar) chunkBar.classList.add('d-none');
        list.innerHTML = `<div class="scr04-empty-box">Phim chưa có tập nào.</div>`;
        return;
    }

    if (movie.type === 'single') {
        if (heading) heading.textContent = 'Các bản chiếu';
        if (chunkBar) chunkBar.classList.add('d-none');
        const ep = episodes[0];
        const cards = [
            {
                key: 'main',
                kind: mapWatchLangLabel(movie.language_type),
                sub: ep.title || 'Full HD',
                isCurrent: !watchState.usingBackupServer,
                isTm: movie.language_type === 'thuyetminh',
            },
        ];
        if (ep.backup_gdrive_id) {
            cards.push({
                key: 'backup',
                kind: 'Server Dự Phòng',
                sub: `${ep.title || 'Full HD'} (Backup)`,
                isCurrent: watchState.usingBackupServer,
                isTm: false,
            });
        }

        list.className = 'scr04-versions-grid';
        list.innerHTML = cards
            .map(
                (c) => `
                    <article class="scr04-version-card ${c.isTm ? 'is-tm' : ''} ${c.isCurrent ? 'scr05-version-active' : ''}">
                        <div class="scr04-version-bg" style="background-image: url('${bgUrl}');"></div>
                        <div class="scr04-version-grad"></div>
                        <div class="scr04-version-content">
                            <div class="scr04-version-kind">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><line x1="6" y1="15" x2="10" y2="15"/><line x1="14" y1="15" x2="18" y2="15"/></svg>
                                <span>${escapeHtml(c.kind)}</span>
                            </div>
                            <div class="scr04-version-title">${escapeHtml(movie.title)}</div>
                            <div class="scr04-version-sub">${escapeHtml(c.sub)}</div>
                            <button type="button" class="scr04-version-cta ${c.isCurrent ? 'is-playing' : ''}" data-pick-server="${c.key}">
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M6 4.75L19.25 12L6 19.25V4.75Z"></path></svg>
                                ${c.isCurrent ? 'Đang phát' : 'Xem bản này'}
                            </button>
                        </div>
                    </article>
                `
            )
            .join('');

        list.querySelectorAll('[data-pick-server]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const srv = btn.getAttribute('data-pick-server');
                watchState.usingBackupServer = srv === 'backup' && Boolean(ep.backup_gdrive_id);
                applyCurrentPlayerSource();
                showToast(watchState.usingBackupServer ? 'Đã chuyển sang Máy chủ Dự phòng' : 'Đã chuyển sang Máy chủ Chính');
            });
        });
        return;
    }

    // Phim bộ: chia cụm 30 tập
    if (heading) heading.textContent = `Danh sách tập phim (${episodes.length})`;
    const chunkSize = 30;
    const totalChunks = Math.ceil(episodes.length / chunkSize);

    // Tự chọn đúng cụm chứa tập đang phát khi khởi tạo lần đầu
    if (watchState.currentEpisode) {
        const curIdx = episodes.findIndex((e) => Number(e.id) === Number(watchState.currentEpisode.id));
        if (curIdx >= 0 && optionsShouldSyncChunk()) {
            watchState.epChunkIndex = Math.floor(curIdx / chunkSize);
        }
    }

    if (chunkBar) {
        if (totalChunks > 1) {
            chunkBar.classList.remove('d-none');
            chunkBar.innerHTML = Array.from({ length: totalChunks })
                .map((_, idx) => {
                    const s = episodes[idx * chunkSize]?.episode_number || idx * chunkSize + 1;
                    const e =
                        episodes[Math.min((idx + 1) * chunkSize - 1, episodes.length - 1)]?.episode_number ||
                        Math.min((idx + 1) * chunkSize, episodes.length);
                    return `<button type="button" class="scr04-ep-chunk-btn ${idx === watchState.epChunkIndex ? 'is-active' : ''}" data-wchunk="${idx}">Tập ${s}–${e}</button>`;
                })
                .join('');
            chunkBar.querySelectorAll('[data-wchunk]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    watchState.epChunkIndex = Number(btn.getAttribute('data-wchunk')) || 0;
                    _manualChunkPick = true;
                    renderMainEpisodesOrVersions();
                });
            });
        } else {
            chunkBar.classList.add('d-none');
        }
    }

    const start = watchState.epChunkIndex * chunkSize;
    const slice = episodes.slice(start, start + chunkSize);

    list.className = 'scr04-episodes-grid';
    list.innerHTML = slice
        .map((ep) => {
            const isCurrent = watchState.currentEpisode && Number(ep.id) === Number(watchState.currentEpisode.id);
            return `
                <button
                    type="button"
                    class="scr04-ep-pill ${isCurrent ? 'is-watching' : ''}"
                    data-episode-id="${ep.id}"
                    title="${escapeHtml(ep.title || 'Tập ' + ep.episode_number)}"
                >
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" class="me-1 opacity-75"><path d="M6 4.75L19.25 12L6 19.25V4.75Z"></path></svg>
                    Tập ${ep.episode_number}
                </button>
            `;
        })
        .join('');

    list.querySelectorAll('[data-episode-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const id = Number(btn.getAttribute('data-episode-id'));
            const target = episodes.find((e) => Number(e.id) === id);
            if (target) {
                _manualChunkPick = false;
                selectEpisode(target, { saveHistory: true, resumeSeconds: 0 });
                showToast(`Đang phát Tập ${target.episode_number}`);
            }
        });
    });
}

let _manualChunkPick = false;
function optionsShouldSyncChunk() {
    return !_manualChunkPick;
}

function renderMiniMovieInfo(movie) {
    const posterUrl = resolveWatchImg(
        movie.poster_url || movie.backdrop_url,
        'https://placehold.co/300x450/16161e/808080?text=Poster'
    );
    const detailUrl = `movie.html?slug=${encodeURIComponent(movie.slug)}`;

    document.getElementById('miniPosterLink').href = detailUrl;
    const posterImg = document.getElementById('miniPosterImg');
    if (posterImg) {
        posterImg.src = posterUrl;
        posterImg.alt = movie.title;
    }

    document.getElementById('movieTitle').textContent = movie.title;
    const origEl = document.getElementById('movieOrigTitle');
    if (origEl) {
        origEl.textContent = movie.original_title || '';
        origEl.classList.toggle('d-none', !movie.original_title);
    }

    const firstTitle = String(movie.episodes?.[0]?.title || '').toLowerCase();
    const qTag = firstTitle.includes('4k') ? '4K' : 'FHD';
    const epBadge =
        movie.type === 'series'
            ? `Tập ${movie.episodes?.length || 0}`
            : 'Full';

    const badgesEl = document.getElementById('miniBadges');
    if (badgesEl) {
        badgesEl.innerHTML = `
            ${movie.imdb_rating ? `<span class="scr04-badge-imdb"><span class="imdb-lbl">IMDb</span><span class="imdb-val">${Number(movie.imdb_rating).toFixed(1)}</span></span>` : ''}
            <span class="scr04-badge-fhd">${qTag}</span>
            ${movie.release_year ? `<span class="scr04-badge-glass">${movie.release_year}</span>` : ''}
            <span class="scr04-badge-ep">${escapeHtml(epBadge)}</span>
        `;
    }

    const tagsEl = document.getElementById('miniTags');
    if (tagsEl) {
        const tags = [];
        if (movie.category_name) {
            tags.push(`<a href="index.html?category=${encodeURIComponent(movie.category_slug || '')}" class="scr05-tag-pill">${escapeHtml(movie.category_name)}</a>`);
        }
        if (movie.country) {
            tags.push(`<a href="index.html?country=${encodeURIComponent(movie.country)}" class="scr05-tag-pill">${escapeHtml(movie.country)}</a>`);
        }
        tagsEl.innerHTML = tags.join('');
    }

    const statusEl = document.getElementById('miniStatusPill');
    if (statusEl) {
        statusEl.innerHTML = `<span class="scr05-status-pill"><span class="scr05-status-dot"></span> ${escapeHtml(mapWatchStatusLabel(movie.status))}</span>`;
    }

    const descEl = document.getElementById('movieDescription');
    const moreBtn = document.getElementById('btnToggleMiniDesc');
    if (descEl) {
        descEl.textContent = movie.description || 'Chưa có mô tả cho bộ phim này.';
        descEl.classList.add('is-clamped');
    }

    const backLink = document.getElementById('btnBackToMovieDetail');
    if (backLink) backLink.href = detailUrl;

    // Đo chiều cao sau khi render hiển thị
    if (descEl && moreBtn) {
        requestAnimationFrame(() => {
            if (descEl.scrollHeight > descEl.clientHeight + 2) {
                moreBtn.classList.remove('d-none');
                moreBtn.onclick = () => {
                    const clamped = descEl.classList.toggle('is-clamped');
                    moreBtn.textContent = clamped ? 'Xem thêm' : 'Thu gọn';
                };
            } else {
                moreBtn.classList.add('d-none');
            }
        });
    }
}

function renderSidebar(movie) {
    const actorsBox = document.getElementById('watchActorsGrid');
    const relatedBox = document.getElementById('watchRelatedList');

    if (actorsBox) {
        const actors = Array.isArray(movie.actors) ? movie.actors : [];
        if (actors.length === 0) {
            actorsBox.innerHTML = `<p class="small text-secondary mb-0">Đang cập nhật diễn viên...</p>`;
        } else {
            actorsBox.innerHTML = actors
                .map((a) => {
                    const initial = escapeHtml((a.name || 'A').trim().charAt(0).toUpperCase());
                    const av = a.avatar_url
                        ? `<img src="${escapeHtml(resolveWatchImg(a.avatar_url, ''))}" alt="${escapeHtml(a.name)}" class="scr05-side-actor-img" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='inline';"><span class="scr05-side-actor-fb" style="display:none;">${initial}</span>`
                        : `<span class="scr05-side-actor-fb">${initial}</span>`;
                    return `
                        <a href="index.html?actor=${encodeURIComponent(a.slug)}" class="scr05-side-actor-item">
                            <div class="scr05-side-actor-av">${av}</div>
                            <span class="scr05-side-actor-name">${escapeHtml(a.name)}</span>
                        </a>
                    `;
                })
                .join('');
        }
    }

    if (relatedBox) {
        const related = Array.isArray(movie.related_movies) ? movie.related_movies.slice(0, 10) : [];
        if (related.length === 0) {
            relatedBox.innerHTML = `<p class="small text-secondary mb-0">Chưa có phim đề xuất.</p>`;
        } else {
            relatedBox.innerHTML = related
                .map((m) => {
                    const poster = escapeHtml(
                        resolveWatchImg(
                            m.poster_url || m.backdrop_url,
                            'https://placehold.co/128x192/1a1a24/808080?text=Film'
                        )
                    );
                    const typeLbl = m.type === 'series' ? 'Phim bộ' : 'Phim lẻ';
                    const epLbl =
                        m.type === 'series'
                            ? m.status === 'completed'
                                ? `Hoàn tất (${m.latest_episode || 1})`
                                : `Tập ${m.latest_episode || 1}`
                            : 'Full';
                    return `
                        <a href="movie.html?slug=${encodeURIComponent(m.slug)}" class="scr05-rec-card">
                            <div class="scr05-rec-poster">
                                <img src="${poster}" alt="${escapeHtml(m.title)}" loading="lazy">
                            </div>
                            <div class="scr05-rec-body">
                                <h4 class="scr05-rec-title">${escapeHtml(m.title)}</h4>
                                <p class="scr05-rec-sub">${escapeHtml(m.original_title || '')}</p>
                                <div class="scr05-rec-meta">
                                    <span>${typeLbl}</span>
                                    <span class="scr05-rec-dot"></span>
                                    <span>${escapeHtml(epLbl)}</span>
                                </div>
                            </div>
                        </a>
                    `;
                })
                .join('');
        }
    }
}

async function incrementMovieView(movieId) {
    try {
        const res = await apiRequest(`/movies/${movieId}/view`, 'POST', {}, false, {
            redirectOn401: false,
        });
        const newViews = res.data?.views;
        const viewsEl = document.getElementById('movieViews');
        if (viewsEl && typeof newViews === 'number') {
            viewsEl.textContent = `👁 ${newViews.toLocaleString('vi-VN')} lượt xem`;
        }
    } catch {
        // Không chặn trải nghiệm xem phim nếu lỗi tăng view
    }
}

async function handleToggleFavorite() {
    if (!isLoggedIn()) {
        showToast('Vui lòng đăng nhập để thêm phim vào yêu thích', 'error');
        setTimeout(() => {
            window.location.href = `login.html?redirect=${encodeURIComponent(window.location.href)}`;
        }, 650);
        return;
    }

    const movieId = watchState.movie.id;
    const btn = document.getElementById('btnFavorite');
    if (btn) btn.disabled = true;
    try {
        if (watchState.isFavorite) {
            await apiRequest(`/user/favorites/${movieId}`, 'DELETE');
            watchState.isFavorite = false;
            showToast('Đã bỏ phim khỏi danh sách yêu thích');
        } else {
            await apiRequest(`/user/favorites/${movieId}`, 'POST');
            watchState.isFavorite = true;
            showToast('Đã thêm phim vào danh sách yêu thích');
        }
        updateFavoriteButtonUI();
    } catch (err) {
        showToast(err.message, 'error');
    } finally {
        if (btn) btn.disabled = false;
    }
}

async function handleSaveProgress(e) {
    e.preventDefault();
    if (!isLoggedIn()) {
        showToast('Vui lòng đăng nhập để lưu tiến độ xem phim', 'error');
        setTimeout(() => {
            window.location.href = `login.html?redirect=${encodeURIComponent(window.location.href)}`;
        }, 650);
        return;
    }
    if (!watchState.movie || !watchState.currentEpisode) return;

    const progressRaw = document.getElementById('progressTimeInput')?.value || '';
    const progressSeconds = parseTimeToSeconds(progressRaw);
    const durationSeconds = Number(watchState.currentEpisode.duration_seconds) > 0
        ? Number(watchState.currentEpisode.duration_seconds)
        : 0;

    if (progressSeconds === null || progressSeconds < 0) {
        showToast('Vui lòng nhập mốc thời gian hợp lệ (VD: 20:50 hoặc 1:05:10)', 'error');
        return;
    }

    const btn = document.getElementById('btnSaveProgress');
    if (btn) btn.disabled = true;
    try {
        await apiRequest('/user/history', 'POST', {
            movie_id: watchState.movie.id,
            episode_id: watchState.currentEpisode.id,
            progress_seconds: progressSeconds,
            duration_seconds: durationSeconds,
        });
        showResumeBanner(watchState.currentEpisode.episode_number, progressSeconds);
        showToast(`Đã lưu mốc xem dở ${formatTime(progressSeconds)}`);
    } catch (err) {
        showToast(err.message, 'error');
    } finally {
        if (btn) btn.disabled = false;
    }
}

// ============================================================================
// BÌNH LUẬN CHUẨN TOPHIM SCR-04/SCR-05 (Tiết lộ + ? + GIF + Mới nhất/Nổi bật)
// ============================================================================
async function loadComments(movieId) {
    const listEl = document.getElementById('commentsList');
    const countEl = document.getElementById('commentCount');
    if (!listEl) return;

    try {
        const res = await apiRequest(
            `/movies/${movieId}/comments?sort=${encodeURIComponent(watchState.commentSort)}&limit=50`,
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
                const inner = `${textHtml}${gifHtml}`;
                const bodyHtml = isSpoiler
                    ? `<div class="scr04-spoiler-wrap" data-reveal-spoiler="1">
                           <div class="scr04-spoiler-badge">⚠ Tiết lộ nội dung — Bấm để xem</div>
                           <div class="scr04-spoiler-target is-blurred">${inner}</div>
                       </div>`
                    : inner;

                return `
                    <div class="scr04-cmt-item">
                        <img src="${avatar}" alt="${escapeHtml(c.username)}" class="scr04-cmt-avatar" onerror="this.src='${DEFAULT_AVATAR_SVG}'">
                        <div class="scr04-cmt-body">
                            <div class="scr04-cmt-meta">
                                <span class="scr04-cmt-author">${escapeHtml(c.username)}</span>
                                <span class="scr04-cmt-time">${escapeHtml(c.created_at || '')}</span>
                            </div>
                            ${bodyHtml}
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

function renderCommentForm(movieId) {
    const container = document.getElementById('commentFormContainer');
    if (!container) return;

    if (!isLoggedIn()) {
        container.innerHTML = `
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
    container.innerHTML = `
        <form id="commentForm" class="scr04-cmt-card">
            <div class="scr04-cmt-user-row">
                <img src="${avatar}" alt="Avatar" class="scr04-cmt-user-avatar" onerror="this.src='${DEFAULT_AVATAR_SVG}'">
                <span class="scr04-cmt-user-name">${escapeHtml(user.username || 'Thành viên')}</span>
            </div>
            <div class="scr04-cmt-box">
                <textarea id="commentContentInput" maxlength="1000" rows="4" placeholder="Viết bình luận"></textarea>
                <div id="watchGifPreview" class="scr04-gif-preview d-none">
                    <img id="watchGifPreviewImg" src="" alt="GIF đã chọn">
                    <button type="button" id="btnWatchRmGif" class="scr04-gif-rm-btn" aria-label="Bỏ GIF">&times;</button>
                </div>
            </div>
            <div class="scr04-cmt-toolbar position-relative">
                <div class="scr04-cmt-toolbar-left">
                    <label class="scr04-spoiler-switch">
                        <input type="checkbox" id="watchCmtSpoiler">
                        <span class="scr04-switch-slider"></span>
                        <span class="scr04-switch-label">Tiết lộ</span>
                    </label>
                    <button type="button" class="scr04-spoiler-help" data-tooltip="Bật nếu bình luận có tiết lộ cốt truyện (Spoiler). Nội dung sẽ tự động làm mờ.">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
                    </button>
                    <button type="button" class="scr04-gif-btn" id="btnWatchGifToggle" aria-expanded="false">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="3" width="18" height="18" rx="3"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>
                        <span>GIF</span>
                    </button>

                    <div id="watchGifPicker" class="scr04-gif-picker d-none">
                        <div class="scr04-gif-picker-head">
                            <span>Chọn GIF biểu cảm</span>
                            <button type="button" id="btnWatchGifClose" class="scr04-gif-close">&times;</button>
                        </div>
                        <div class="scr04-gif-grid">
                            ${WATCH_QUICK_GIFS.map((g) => `<button type="button" class="scr04-gif-item" data-wgif="${escapeHtml(g.url)}" title="${escapeHtml(g.label)}"><img src="${escapeHtml(g.url)}" alt="${escapeHtml(g.label)}" loading="lazy"></button>`).join('')}
                        </div>
                        <div class="scr04-gif-custom">
                            <input type="url" id="watchGifCustomInput" placeholder="Hoặc dán link ảnh GIF (https://...)">
                            <button type="button" id="btnWatchGifApply">Chèn</button>
                        </div>
                    </div>
                </div>
                <div class="scr04-cmt-toolbar-right">
                    <span id="watchCmtCounter" class="scr04-cmt-counter">0 / 1000</span>
                    <button type="submit" class="scr04-cmt-send-btn" id="btnSubmitComment">
                        Gửi
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>
                    </button>
                </div>
            </div>
        </form>
    `;

    const textarea = document.getElementById('commentContentInput');
    const counter = document.getElementById('watchCmtCounter');
    const picker = document.getElementById('watchGifPicker');
    const toggleBtn = document.getElementById('btnWatchGifToggle');
    const prevBox = document.getElementById('watchGifPreview');
    const prevImg = document.getElementById('watchGifPreviewImg');

    const setGif = (url) => {
        watchState.selectedGifUrl = url;
        if (url && prevBox && prevImg) {
            prevImg.src = url;
            prevBox.classList.remove('d-none');
        } else if (prevBox && prevImg) {
            prevImg.src = '';
            prevBox.classList.add('d-none');
        }
        picker?.classList.add('d-none');
        toggleBtn?.setAttribute('aria-expanded', 'false');
    };

    textarea?.addEventListener('input', () => {
        if (counter) counter.textContent = `${textarea.value.length} / 1000`;
    });
    toggleBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        const hidden = picker?.classList.toggle('d-none');
        toggleBtn.setAttribute('aria-expanded', String(!hidden));
    });
    document.getElementById('btnWatchGifClose')?.addEventListener('click', () => {
        picker?.classList.add('d-none');
        toggleBtn?.setAttribute('aria-expanded', 'false');
    });
    document.getElementById('btnWatchRmGif')?.addEventListener('click', () => setGif(''));
    picker?.querySelectorAll('[data-wgif]').forEach((b) => {
        b.addEventListener('click', () => setGif(b.getAttribute('data-wgif') || ''));
    });
    document.getElementById('btnWatchGifApply')?.addEventListener('click', () => {
        const val = (document.getElementById('watchGifCustomInput')?.value || '').trim();
        if (!/^https?:\/\//i.test(val)) {
            showToast('Link GIF phải bắt đầu bằng http:// hoặc https://', 'error');
            return;
        }
        setGif(val);
        document.getElementById('watchGifCustomInput').value = '';
    });
    document.addEventListener('click', (e) => {
        if (picker && !picker.classList.contains('d-none') && !e.target.closest('#watchGifPicker') && !e.target.closest('#btnWatchGifToggle')) {
            picker.classList.add('d-none');
            toggleBtn?.setAttribute('aria-expanded', 'false');
        }
    });

    document.getElementById('commentForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const content = (textarea?.value || '').trim();
        const gifUrl = watchState.selectedGifUrl || '';
        const isSpoiler = Boolean(document.getElementById('watchCmtSpoiler')?.checked);
        const btn = document.getElementById('btnSubmitComment');
        if (!content && !gifUrl) {
            showToast('Vui lòng nhập bình luận hoặc chọn 1 ảnh GIF', 'error');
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
            setGif('');
            const sp = document.getElementById('watchCmtSpoiler');
            if (sp) sp.checked = false;
            showToast('Đăng bình luận thành công!');
            await loadComments(movieId);
        } catch (err) {
            showToast(err.message, 'error');
        } finally {
            if (btn) btn.disabled = false;
        }
    });
}

function showWatchHelpModal(title, html) {
    document.getElementById('watchHelpModalTitle').textContent = title;
    document.getElementById('watchHelpModalBody').innerHTML = html;
    bootstrap.Modal.getOrCreateInstance(document.getElementById('watchHelpModal')).show();
}

async function initWatchPage() {
    renderNavbar({ activePage: 'watch', showSearch: true });
    renderFooter();

    const params = new URLSearchParams(window.location.search);
    const slug = (params.get('slug') || '').trim();
    const epParam = params.get('ep');
    const serverParam = (params.get('server') || '').trim();
    const tParam = parseInt(params.get('t') || '0', 10) || 0;
    watchState.initialUrlTime = Math.max(0, tParam);

    if (!slug) {
        showWatchError('Thiếu đường dẫn phim (slug). Vui lòng chọn một bộ phim từ trang chủ.');
        return;
    }

    try {
        const res = await apiRequest(`/movies/${encodeURIComponent(slug)}`, 'GET', null, false, {
            redirectOn401: false,
        });
        const movie = res.data;
        watchState.movie = movie;
        watchState.isFavorite = Boolean(movie.is_favorite);

        document.title = `Xem phim ${movie.title} — Film Online`;
        document.getElementById('movieViews').textContent = `👁 ${Number(movie.views || 0).toLocaleString('vi-VN')} lượt xem`;

        // Đặt màu nền Ambient Glow theo backdrop phim
        const glowEl = document.getElementById('ambientGlowBg');
        const bgUrl = resolveWatchImg(movie.backdrop_url || movie.poster_url, '');
        if (glowEl && bgUrl) {
            glowEl.style.backgroundImage = `url('${bgUrl.replace(/'/g, "\\'")}')`;
        }

        updateFavoriteButtonUI();
        updateAutoNextUI();
        updateAmbientGlowUI();

        // Xác định tập phim mặc định mở khi vào trang
        const episodes = movie.episodes || [];
        let initialEpisode = episodes[0] || null;
        let initialTime = watchState.initialUrlTime;
        let initialDuration = movie.watch_progress?.duration_seconds || 0;

        if (epParam) {
            const matched = episodes.find((e) => Number(e.episode_number) === Number(epParam));
            if (matched) {
                initialEpisode = matched;
                if (
                    initialTime === 0 &&
                    movie.watch_progress &&
                    Number(movie.watch_progress.episode_id) === Number(matched.id)
                ) {
                    initialTime = Number(movie.watch_progress.progress_seconds || 0);
                }
            }
        } else if (movie.watch_progress) {
            const matched = episodes.find((e) => Number(e.id) === Number(movie.watch_progress.episode_id));
            if (matched) {
                initialEpisode = matched;
                initialTime = Number(movie.watch_progress.progress_seconds || 0);
            }
        }

        document.getElementById('watchLoading')?.classList.add('d-none');
        document.getElementById('watchContent')?.classList.remove('d-none');

        renderMiniMovieInfo(movie);
        renderSidebar(movie);

        if (initialEpisode) {
            selectEpisode(initialEpisode, {
                saveHistory: true,
                resumeSeconds: initialTime,
                durationSeconds: initialDuration,
                useBackup: serverParam === 'backup',
            });
        } else {
            renderMainEpisodesOrVersions();
            renderDrawerEpisodes();
        }

        // Gắn sự kiện Drawer
        document.getElementById('btnOpenEpisodeDrawer')?.addEventListener('click', openEpisodeDrawer);
        document.getElementById('btnCloseEpisodeDrawer')?.addEventListener('click', closeEpisodeDrawer);
        document.getElementById('episodeDrawerBackdrop')?.addEventListener('click', (e) => {
            if (e.target === e.currentTarget) closeEpisodeDrawer();
        });

        // Gắn sự kiện Server dropdown & nút đổi server inline
        document.getElementById('serverSelect')?.addEventListener('change', (e) => {
            watchState.usingBackupServer = e.target.value === 'backup';
            applyCurrentPlayerSource();
            showToast(watchState.usingBackupServer ? 'Đã chuyển sang Máy chủ Dự phòng' : 'Đã chuyển sang Máy chủ Chính');
        });
        document.getElementById('btnSwitchServerInline')?.addEventListener('click', () => {
            const ep = watchState.currentEpisode;
            if (!ep?.backup_gdrive_id) {
                document.getElementById('episodesSection')?.scrollIntoView({ behavior: 'smooth' });
                showToast('Phim này chỉ có 1 máy chủ chính — bạn có thể bấm "Mở Drive" trên thanh công cụ.');
                return;
            }
            watchState.usingBackupServer = !watchState.usingBackupServer;
            applyCurrentPlayerSource();
            showToast(watchState.usingBackupServer ? 'Đã chuyển sang Máy chủ Dự phòng' : 'Đã chuyển sang Máy chủ Chính');
        });

        // Toolbar buttons
        document.getElementById('btnFavorite')?.addEventListener('click', handleToggleFavorite);
        document.getElementById('btnCopyShare')?.addEventListener('click', async () => {
            try {
                await navigator.clipboard.writeText(window.location.href);
                showToast('Đã sao chép liên kết tập phim hiện tại!');
            } catch {
                showToast('Không thể sao chép liên kết', 'error');
            }
        });
        document.getElementById('btnAutoNext')?.addEventListener('click', () => {
            watchState.autoNext = !watchState.autoNext;
            localStorage.setItem('film_online_auto_next', watchState.autoNext ? '1' : '0');
            updateAutoNextUI();
        });
        document.getElementById('btnAmbientToggle')?.addEventListener('click', () => {
            watchState.ambientGlow = !watchState.ambientGlow;
            localStorage.setItem('film_online_ambient_glow', watchState.ambientGlow ? '1' : '0');
            updateAmbientGlowUI();
            showToast(watchState.ambientGlow ? 'Đã bật Ánh sáng xung quanh' : 'Đã tắt Ánh sáng xung quanh');
        });
        document.getElementById('btnPlayerFullscreen')?.addEventListener('click', async () => {
            const container = document.getElementById('playerContainer');
            if (!container) return;
            try {
                if (document.fullscreenElement) {
                    await document.exitFullscreen();
                    return;
                }
                if (container.requestFullscreen) {
                    await container.requestFullscreen();
                } else if (container.webkitRequestFullscreen) {
                    container.webkitRequestFullscreen();
                } else {
                    const driveLink = document.getElementById('btnOpenDriveExternal')?.href;
                    if (driveLink && driveLink !== '#') window.open(driveLink, '_blank', 'noopener');
                    return;
                }
                if (screen.orientation && screen.orientation.lock) {
                    screen.orientation.lock('landscape').catch(() => {});
                }
            } catch {
                showToast('Hãy xoay ngang điện thoại hoặc bấm "Mở Drive" để xem toàn màn hình', 'error');
            }
        });
        document.getElementById('btnReportIssue')?.addEventListener('click', () => {
            if (!watchState.currentEpisode) return;
            const epLbl =
                movie.type === 'single'
                    ? `${movie.title} — ${watchState.currentEpisode.title || 'Full'}`
                    : `${movie.title} — Tập ${watchState.currentEpisode.episode_number}`;
            const labelEl = document.getElementById('reportEpisodeLabel');
            if (labelEl) labelEl.textContent = `🎬 ${epLbl}`;
            const noteEl = document.getElementById('reportNoteInput');
            if (noteEl) noteEl.value = '';
            bootstrap.Modal.getOrCreateInstance(document.getElementById('reportIssueModal')).show();
        });

        document.getElementById('reportIssueForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!watchState.currentEpisode) return;
            const reason = document.getElementById('reportReasonSelect')?.value || '';
            const note = (document.getElementById('reportNoteInput')?.value || '').trim();
            const btn = document.getElementById('btnSubmitReport');
            if (btn) {
                btn.disabled = true;
                btn.textContent = 'Đang gửi...';
            }
            try {
                await apiRequest(
                    `/episodes/${watchState.currentEpisode.id}/report`,
                    'POST',
                    { reason, note: note || null },
                    false,
                    { redirectOn401: false }
                );
                bootstrap.Modal.getInstance(document.getElementById('reportIssueModal'))?.hide();
                showToast('Đã gửi báo lỗi tới quản trị viên. Cảm ơn bạn!');
            } catch (err) {
                showToast(err.message || 'Không thể gửi báo lỗi lúc này', 'error');
            } finally {
                if (btn) {
                    btn.disabled = false;
                    btn.textContent = 'Gửi báo lỗi';
                }
            }
        });
        document.getElementById('btnHelpGuide')?.addEventListener('click', () => {
            showWatchHelpModal(
                'Hướng dẫn thao tác nhanh',
                `<ul class="ps-3 mb-0 d-flex flex-column gap-2 text-light">
                    <li><strong>Danh sách tập:</strong> Bấm nút ở góc trên phải khung video để mở ngăn kéo chọn tập nhanh.</li>
                    <li><strong>Lưu tiến độ:</strong> Nhập mốc đang xem (VD: <code>25:30</code>) rồi bấm <strong>Lưu tiến độ</strong> để lần sau mở lại đúng chỗ trên mục <em>Xem Tiếp</em>.</li>
                    <li><strong>Chỉnh độ phân giải / tốc độ trên di động:</strong> Bấm nút <strong>Mở Drive</strong> trên thanh công cụ để mở đầy đủ giao diện gốc Google Drive.</li>
                    <li><strong>Ánh sáng xung quanh:</strong> Bật để tạo hiệu ứng phát sáng dịu quanh khung phim giống rạp chiếu.</li>
                 </ul>`
            );
        });

        document.getElementById('saveProgressForm')?.addEventListener('submit', handleSaveProgress);
        document.getElementById('btnDismissResume')?.addEventListener('click', () => {
            document.getElementById('resumeBanner')?.classList.add('d-none');
        });

        // Sort bình luận
        document.querySelectorAll('.scr04-sort-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                const s = btn.getAttribute('data-sort') || 'latest';
                if (watchState.commentSort === s) return;
                watchState.commentSort = s;
                document.querySelectorAll('.scr04-sort-btn').forEach((b) => {
                    b.classList.toggle('is-active', b.getAttribute('data-sort') === s);
                });
                loadComments(movie.id);
            });
        });

        renderCommentForm(movie.id);
        await loadComments(movie.id);
        incrementMovieView(movie.id);

        if (window.location.hash === '#commentsSection') {
            setTimeout(() => {
                document.getElementById('commentsSection')?.scrollIntoView({ behavior: 'smooth' });
            }, 250);
        }
    } catch (err) {
        showWatchError(err.message || 'Không thể tải thông tin bộ phim.');
    }
}

document.addEventListener('DOMContentLoaded', initWatchPage);
