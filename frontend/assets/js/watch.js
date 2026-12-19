// ============================================================================
// FILM ONLINE — Watch Page Logic (watch.html)
// ============================================================================

const watchState = {
    movie: null,
    currentEpisode: null,
    usingBackupServer: false,
    isFavorite: false,
    initialUrlTime: 0,
};

function buildDrivePreviewUrl(gdriveId) {
    return `https://drive.google.com/file/d/${encodeURIComponent(gdriveId)}/preview`;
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
        text.textContent = `💡 Lần trước bạn đang xem dở Tập ${episodeNumber} ở mốc ${formatTime(seconds)}. Hãy tua trình phát đến mốc này để xem tiếp!`;
        banner.classList.remove('d-none');
    } else {
        banner.classList.add('d-none');
    }
}

function updateFavoriteButtonUI() {
    const btn = document.getElementById('btnFavorite');
    if (!btn) return;

    if (watchState.isFavorite) {
        btn.classList.remove('btn-outline-netflix');
        btn.classList.add('btn-netflix');
        btn.textContent = '❤️ Đã yêu thích';
    } else {
        btn.classList.remove('btn-netflix');
        btn.classList.add('btn-outline-netflix');
        btn.textContent = '🤍 Yêu thích';
    }
}

function updateServerSwitchButton() {
    const btn = document.getElementById('btnSwitchServer');
    if (!btn || !watchState.currentEpisode) return;

    if (watchState.currentEpisode.backup_gdrive_id) {
        btn.classList.remove('d-none');
        btn.textContent = watchState.usingBackupServer
            ? '🔄 Dùng server chính'
            : '🔄 Đổi server dự phòng';
    } else {
        btn.classList.add('d-none');
    }
}

/**
 * Chọn tập phim & đổi src Iframe không reload trang
 */
function selectEpisode(episode, options = {}) {
    const { saveHistory = false, resumeSeconds = 0 } = options;
    if (!episode) return;

    const durationSeconds = Number(episode.duration_seconds) > 0
        ? Number(episode.duration_seconds)
        : (Number(options.durationSeconds) > 0 ? Number(options.durationSeconds) : 0);

    watchState.currentEpisode = episode;
    watchState.usingBackupServer = false;

    const iframe = document.getElementById('videoPlayerFrame');
    if (iframe) {
        iframe.src = buildDrivePreviewUrl(episode.gdrive_id);
    }

    const externalDriveBtn = document.getElementById('btnOpenDriveExternal');
    if (externalDriveBtn && episode.gdrive_id) {
        externalDriveBtn.href = `https://drive.google.com/file/d/${encodeURIComponent(episode.gdrive_id)}/view`;
        externalDriveBtn.classList.remove('d-none');
    }

    const epLabel = document.getElementById('currentEpisodeLabel');
    if (epLabel) {
        epLabel.textContent = `🎬 ${episode.title || 'Tập ' + episode.episode_number}`;
    }

    // Cập nhật trạng thái active trên danh sách nút tập
    document.querySelectorAll('#episodesList button[data-episode-id]').forEach((btn) => {
        const isCurrent = Number(btn.getAttribute('data-episode-id')) === Number(episode.id);
        btn.classList.toggle('active', isCurrent);
    });

    updateServerSwitchButton();

    // Cập nhật URL không reload
    const newParams = new URLSearchParams();
    newParams.set('slug', watchState.movie.slug);
    newParams.set('ep', String(episode.episode_number));
    if (resumeSeconds > 0) {
        newParams.set('t', String(resumeSeconds));
    }
    window.history.replaceState({}, '', `watch.html?${newParams.toString()}`);

    // Cập nhật ô nhập mốc thời gian, hiển thị thời lượng thật từ Google Drive & banner nhắc
    const progressInput = document.getElementById('progressTimeInput');
    const durationInfo = document.getElementById('episodeDurationInfo');
    if (progressInput) {
        progressInput.value = resumeSeconds > 0 ? formatTime(resumeSeconds) : '';
    }
    if (durationInfo) {
        durationInfo.textContent =
            durationSeconds > 0
                ? `⏱ Tổng thời lượng tập: ${formatTime(durationSeconds)}`
                : '⏱ Tổng thời lượng tập: Đang cập nhật';
    }

    showResumeBanner(episode.episode_number, resumeSeconds);

    // Ghi nhận lịch sử khi user chủ động bấm chuyển tập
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

function renderEpisodes(episodes) {
    const container = document.getElementById('episodesList');
    if (!container) return;

    if (!Array.isArray(episodes) || episodes.length === 0) {
        container.innerHTML = '<p class="text-secondary small mb-0">Phim chưa có tập nào.</p>';
        return;
    }

    container.innerHTML = episodes
        .map(
            (ep) => `
                <button
                    type="button"
                    class="btn btn-episode"
                    data-episode-id="${ep.id}"
                    title="${escapeHtml(ep.title)}"
                >
                    Tập ${ep.episode_number}
                </button>
            `
        )
        .join('');

    container.querySelectorAll('button[data-episode-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const epId = Number(btn.getAttribute('data-episode-id'));
            const target = episodes.find((e) => Number(e.id) === epId);
            if (target) {
                selectEpisode(target, { saveHistory: true, resumeSeconds: 0 });
                showToast(`Đang phát Tập ${target.episode_number}`);
            }
        });
    });
}

/**
 * Tăng lượt xem (+1) khi mở trang xem phim
 */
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
        // Không làm gián đoạn trải nghiệm xem phim nếu lỗi tăng view
    }
}

/**
 * Xử lý nút Yêu thích (POST / DELETE)
 */
async function handleToggleFavorite() {
    if (!isLoggedIn()) {
        showToast('Vui lòng đăng nhập để thêm phim vào danh sách yêu thích', 'error');
        setTimeout(() => {
            window.location.href = `login.html?redirect=${encodeURIComponent(window.location.href)}`;
        }, 700);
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
    } catch (error) {
        showToast(error.message, 'error');
    } finally {
        if (btn) btn.disabled = false;
    }
}

/**
 * Xử lý lưu mốc thời gian xem dở (POST /api/user/history)
 */
async function handleSaveProgress(e) {
    e.preventDefault();

    if (!isLoggedIn()) {
        showToast('Vui lòng đăng nhập để lưu tiến độ xem phim', 'error');
        setTimeout(() => {
            window.location.href = `login.html?redirect=${encodeURIComponent(window.location.href)}`;
        }, 700);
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
        showToast(`Đã lưu mốc xem dở ${formatTime(progressSeconds)} (Tập ${watchState.currentEpisode.episode_number})`);
    } catch (error) {
        showToast(error.message, 'error');
    } finally {
        if (btn) btn.disabled = false;
    }
}

/**
 * Nạp & hiển thị danh sách bình luận
 */
async function loadComments(movieId) {
    const listEl = document.getElementById('commentsList');
    const countEl = document.getElementById('commentCount');
    if (!listEl) return;

    try {
        const res = await apiRequest(`/movies/${movieId}/comments?limit=50`, 'GET', null, false, {
            redirectOn401: false,
        });
        const items = res.data?.items || [];
        const total = res.data?.pagination?.total_items ?? items.length;

        if (countEl) countEl.textContent = `(${total})`;

        if (items.length === 0) {
            listEl.innerHTML = '<p class="text-secondary small mb-0">Chưa có bình luận nào. Hãy là người đầu tiên chia sẻ cảm nhận!</p>';
            return;
        }

        listEl.innerHTML = items.map(renderCommentCard).join('');
    } catch {
        listEl.innerHTML = '<p class="text-secondary small mb-0">Không thể tải bình luận lúc này.</p>';
    }
}

function renderCommentCard(comment) {
    const avatar = escapeHtml(resolveAvatarUrl(comment.avatar_url));
    return `
        <div class="comment-item d-flex gap-3">
            <img
                src="${avatar}"
                alt="${escapeHtml(comment.username)}"
                class="comment-avatar"
                onerror="this.src='${DEFAULT_AVATAR_SVG}'"
            >
            <div class="flex-grow-1">
                <div class="d-flex justify-content-between align-items-center mb-1">
                    <span class="fw-semibold text-white small">${escapeHtml(comment.username)}</span>
                    <span class="text-secondary" style="font-size: 0.75rem;">${escapeHtml(comment.created_at || '')}</span>
                </div>
                <p class="mb-0 small text-light" style="white-space: pre-line;">${escapeHtml(comment.content)}</p>
            </div>
        </div>
    `;
}

function renderCommentForm(movieId) {
    const container = document.getElementById('commentFormContainer');
    if (!container) return;

    if (!isLoggedIn()) {
        container.innerHTML = `
            <div class="alert alert-dark border-secondary border-opacity-25 d-flex justify-content-between align-items-center mb-0">
                <span class="small text-secondary">Vui lòng đăng nhập để gửi bình luận về bộ phim này.</span>
                <a href="login.html?redirect=${encodeURIComponent(window.location.href)}" class="btn btn-sm btn-netflix">
                    Đăng nhập
                </a>
            </div>
        `;
        return;
    }

    container.innerHTML = `
        <form id="commentForm" class="d-flex flex-column gap-2">
            <textarea
                id="commentContentInput"
                class="form-control form-control-dark"
                rows="3"
                maxlength="2000"
                placeholder="Viết bình luận của bạn về bộ phim..."
                required
            ></textarea>
            <div class="d-flex justify-content-end">
                <button type="submit" class="btn btn-netflix btn-sm px-4" id="btnSubmitComment">
                    Gửi bình luận
                </button>
            </div>
        </form>
    `;

    document.getElementById('commentForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const textarea = document.getElementById('commentContentInput');
        const btn = document.getElementById('btnSubmitComment');
        const content = (textarea?.value || '').trim();
        if (!content) return;

        if (btn) btn.disabled = true;
        try {
            await apiRequest(`/movies/${movieId}/comments`, 'POST', { content });
            if (textarea) textarea.value = '';
            showToast('Đăng bình luận thành công!');
            await loadComments(movieId);
        } catch (error) {
            showToast(error.message, 'error');
        } finally {
            if (btn) btn.disabled = false;
        }
    });
}

async function initWatchPage() {
    renderNavbar({ activePage: 'watch', showSearch: true });
    renderFooter();

    const params = new URLSearchParams(window.location.search);
    const slug = (params.get('slug') || '').trim();
    const epParam = params.get('ep');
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

        document.title = `${movie.title} — Film Online`;
        document.getElementById('movieTitle').textContent = movie.title;
        document.getElementById('movieCategory').textContent = `📁 ${movie.category_name || ''}`;
        document.getElementById('movieCountry').textContent = movie.country
            ? `🌍 ${movie.country}`
            : '';
        document.getElementById('movieYear').textContent = movie.release_year
            ? `📅 ${movie.release_year}`
            : '';
        document.getElementById('movieViews').textContent = `👁 ${Number(movie.views || 0).toLocaleString('vi-VN')} lượt xem`;
        document.getElementById('movieDescription').textContent =
            movie.description || 'Chưa có mô tả cho bộ phim này.';

        updateFavoriteButtonUI();

        const episodesSection = document.getElementById('episodesSection');
        if (episodesSection) {
            episodesSection.classList.toggle('d-none', movie.type === 'single');
        }

        renderEpisodes(movie.episodes || []);

        // Xác định tập phim mặc định mở khi vào trang
        const episodes = movie.episodes || [];
        let initialEpisode = episodes[0] || null;
        let initialTime = watchState.initialUrlTime;
        let initialDuration = movie.watch_progress?.duration_seconds || 2400;

        if (epParam) {
            const matchedByEp = episodes.find((e) => Number(e.episode_number) === Number(epParam));
            if (matchedByEp) {
                initialEpisode = matchedByEp;
                if (
                    initialTime === 0 &&
                    movie.watch_progress &&
                    Number(movie.watch_progress.episode_id) === Number(matchedByEp.id)
                ) {
                    initialTime = Number(movie.watch_progress.progress_seconds || 0);
                }
            }
        } else if (movie.watch_progress) {
            const matchedByHistory = episodes.find(
                (e) => Number(e.id) === Number(movie.watch_progress.episode_id)
            );
            if (matchedByHistory) {
                initialEpisode = matchedByHistory;
                initialTime = Number(movie.watch_progress.progress_seconds || 0);
            }
        }

        if (initialEpisode) {
            selectEpisode(initialEpisode, {
                saveHistory: true,
                resumeSeconds: initialTime,
                durationSeconds: initialDuration,
            });
        }

        // Gắn sự kiện tương tác
        document.getElementById('btnFavorite')?.addEventListener('click', handleToggleFavorite);
        document.getElementById('saveProgressForm')?.addEventListener('submit', handleSaveProgress);
        document.getElementById('btnDismissResume')?.addEventListener('click', () => {
            document.getElementById('resumeBanner')?.classList.add('d-none');
        });
        // Phóng toàn màn hình khung player (hỗ trợ tự xoay ngang trên di động)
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
                    // Fallback cho iOS Safari không hỗ trợ requestFullscreen trên div
                    const driveLink = document.getElementById('btnOpenDriveExternal')?.href;
                    if (driveLink && driveLink !== '#') {
                        window.open(driveLink, '_blank', 'noopener');
                    }
                    return;
                }
                if (screen.orientation && screen.orientation.lock) {
                    screen.orientation.lock('landscape').catch(() => {});
                }
            } catch {
                showToast('Hãy xoay ngang điện thoại hoặc bấm "Mở trên Drive" để xem toàn màn hình', 'error');
            }
        });

        document.getElementById('btnSwitchServer')?.addEventListener('click', () => {
            if (!watchState.currentEpisode?.backup_gdrive_id) return;
            watchState.usingBackupServer = !watchState.usingBackupServer;
            const targetId = watchState.usingBackupServer
                ? watchState.currentEpisode.backup_gdrive_id
                : watchState.currentEpisode.gdrive_id;
            const iframe = document.getElementById('videoPlayerFrame');
            if (iframe) iframe.src = buildDrivePreviewUrl(targetId);
            const externalDriveBtn = document.getElementById('btnOpenDriveExternal');
            if (externalDriveBtn) {
                externalDriveBtn.href = `https://drive.google.com/file/d/${encodeURIComponent(targetId)}/view`;
            }
            updateServerSwitchButton();
            showToast(
                watchState.usingBackupServer
                    ? 'Đã chuyển sang server dự phòng'
                    : 'Đã chuyển về server chính'
            );
        });

        renderCommentForm(movie.id);
        loadComments(movie.id);
        incrementMovieView(movie.id);

        document.getElementById('watchLoading')?.classList.add('d-none');
        document.getElementById('watchContent')?.classList.remove('d-none');
    } catch (error) {
        showWatchError(error.message || 'Không tìm thấy bộ phim yêu cầu.');
    }
}

document.addEventListener('DOMContentLoaded', initWatchPage);
