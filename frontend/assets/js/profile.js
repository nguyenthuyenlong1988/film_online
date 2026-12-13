// ============================================================================
// FILM ONLINE — User Profile Page Logic (profile.html)
// ============================================================================

const MAX_AVATAR_SIZE = 2 * 1024 * 1024; // 2MB
const ALLOWED_AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

let selectedAvatarFile = null;
let previewObjectUrl = null;

function showInlineAlert(elId, message, type = 'danger') {
    const el = document.getElementById(elId);
    if (!el) return;
    el.className = `alert alert-${type} small py-2 mt-3 mb-0`;
    el.textContent = message;
    el.classList.remove('d-none');
}

function hideInlineAlert(elId) {
    const el = document.getElementById(elId);
    if (el) el.classList.add('d-none');
}

/**
 * Kích hoạt tab theo hash trên URL (#info, #password, #favorites, #history)
 */
function activateTabFromHash() {
    const hash = (window.location.hash || '#info').replace('#', '').toLowerCase();
    const btn = document.querySelector(`#profileTabs button[data-hash="${hash}"]`);
    if (btn && window.bootstrap) {
        new bootstrap.Tab(btn).show();
    }
}

/**
 * TAB 1: Tải thông tin Profile & xử lý Preview / Upload Avatar
 */
async function loadUserProfile() {
    const previewImg = document.getElementById('profileAvatarPreview');
    if (previewImg) {
        previewImg.onerror = () => {
            previewImg.src = DEFAULT_AVATAR_SVG;
        };
    }

    try {
        const res = await apiRequest('/user/profile', 'GET');
        const user = res.data;
        if (!user) return;

        document.getElementById('profileUsername').value = user.username || '';
        document.getElementById('profileEmail').value = user.email || '';
        const roleGroup = document.getElementById('profileRoleGroup');
        if (roleGroup) {
            const isAdmin = user.role === 'admin';
            roleGroup.classList.toggle('d-none', !isAdmin);
            if (isAdmin) {
                document.getElementById('profileRole').value = 'Quản trị viên (Admin)';
            }
        }
        document.getElementById('profileCreatedAt').value = user.created_at || '';

        if (previewImg) {
            previewImg.src = resolveAvatarUrl(user.avatar_url);
        }

        // Đồng bộ lại thông tin mới nhất vào localStorage & Navbar
        refreshNavbarUser({
            username: user.username,
            email: user.email,
            avatar_url: user.avatar_url,
            role: user.role,
        });
    } catch (error) {
        showToast(error.message || 'Không thể tải thông tin hồ sơ', 'error');
    }
}

function initAvatarUpload() {
    const fileInput = document.getElementById('avatarFileInput');
    const previewImg = document.getElementById('profileAvatarPreview');
    const uploadBtn = document.getElementById('btnUploadAvatar');
    const form = document.getElementById('avatarUploadForm');

    fileInput?.addEventListener('change', () => {
        hideInlineAlert('avatarAlert');
        const file = fileInput.files?.[0] || null;

        if (!file) {
            selectedAvatarFile = null;
            if (uploadBtn) uploadBtn.disabled = true;
            return;
        }

        if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
            showInlineAlert('avatarAlert', 'Chỉ chấp nhận định dạng ảnh JPG, PNG hoặc WEBP.');
            fileInput.value = '';
            selectedAvatarFile = null;
            if (uploadBtn) uploadBtn.disabled = true;
            return;
        }

        if (file.size > MAX_AVATAR_SIZE) {
            showInlineAlert('avatarAlert', 'Dung lượng ảnh vượt quá 2MB. Vui lòng chọn ảnh nhỏ hơn.');
            fileInput.value = '';
            selectedAvatarFile = null;
            if (uploadBtn) uploadBtn.disabled = true;
            return;
        }

        selectedAvatarFile = file;
        if (previewObjectUrl) {
            URL.revokeObjectURL(previewObjectUrl);
        }
        previewObjectUrl = URL.createObjectURL(file);
        if (previewImg) {
            previewImg.src = previewObjectUrl;
        }
        if (uploadBtn) uploadBtn.disabled = false;
    });

    form?.addEventListener('submit', async (e) => {
        e.preventDefault();
        hideInlineAlert('avatarAlert');

        if (!selectedAvatarFile) {
            showInlineAlert('avatarAlert', 'Vui lòng chọn file ảnh trước khi cập nhật.');
            return;
        }

        const formData = new FormData();
        formData.append('avatar', selectedAvatarFile);

        uploadBtn.disabled = true;
        uploadBtn.textContent = 'Đang tải lên...';

        try {
            const res = await apiRequest('/user/avatar', 'POST', formData, true);
            const newAvatarUrl = res.data?.avatar_url;

            if (newAvatarUrl) {
                if (previewImg) {
                    previewImg.src = resolveAvatarUrl(newAvatarUrl);
                }
                refreshNavbarUser({ avatar_url: newAvatarUrl });
            }

            selectedAvatarFile = null;
            if (fileInput) fileInput.value = '';
            showInlineAlert('avatarAlert', 'Cập nhật ảnh đại diện thành công!', 'success');
            showToast('Đã cập nhật ảnh đại diện mới!');
        } catch (error) {
            showInlineAlert('avatarAlert', error.message || 'Tải lên ảnh đại diện thất bại.');
            uploadBtn.disabled = false;
        } finally {
            uploadBtn.textContent = 'Cập nhật Avatar';
        }
    });
}

/**
 * Cập nhật Tên đăng nhập & Email (PUT /api/user/profile)
 */
function initProfileInfoForm() {
    const form = document.getElementById('profileInfoForm');
    const btn = document.getElementById('btnSaveProfileInfo');

    form?.addEventListener('submit', async (e) => {
        e.preventDefault();
        hideInlineAlert('profileInfoAlert');

        const username = document.getElementById('profileUsername').value.trim();
        const email = document.getElementById('profileEmail').value.trim();

        if (!username || !email) {
            showInlineAlert('profileInfoAlert', 'Vui lòng nhập đầy đủ tên đăng nhập và email.');
            return;
        }

        btn.disabled = true;
        btn.textContent = 'Đang lưu...';

        try {
            const res = await apiRequest('/user/profile', 'PUT', { username, email });
            const updated = res.data;
            if (updated) {
                document.getElementById('profileUsername').value = updated.username || username;
                document.getElementById('profileEmail').value = updated.email || email;
                refreshNavbarUser({
                    username: updated.username,
                    email: updated.email,
                });
            }
            showInlineAlert('profileInfoAlert', 'Cập nhật thông tin tài khoản thành công!', 'success');
            showToast('Đã cập nhật thông tin tài khoản!');
        } catch (error) {
            showInlineAlert('profileInfoAlert', error.message || 'Không thể cập nhật thông tin tài khoản.');
        } finally {
            btn.disabled = false;
            btn.textContent = '💾 Lưu thay đổi';
        }
    });
}

/**
 * TAB 2: Đổi mật khẩu (PUT /api/user/change-password)
 */
function initChangePasswordForm() {
    const form = document.getElementById('changePasswordForm');
    const btn = document.getElementById('btnChangePassword');

    form?.addEventListener('submit', async (e) => {
        e.preventDefault();
        hideInlineAlert('passwordAlert');

        const currentPassword = document.getElementById('currentPassword').value;
        const newPassword = document.getElementById('newPassword').value;
        const confirmNewPassword = document.getElementById('confirmNewPassword').value;

        if (!currentPassword || !newPassword || !confirmNewPassword) {
            showInlineAlert('passwordAlert', 'Vui lòng điền đầy đủ cả 3 ô mật khẩu.');
            return;
        }

        if (newPassword.length < 6) {
            showInlineAlert('passwordAlert', 'Mật khẩu mới phải có ít nhất 6 ký tự.');
            return;
        }

        if (newPassword !== confirmNewPassword) {
            showInlineAlert('passwordAlert', 'Mật khẩu mới nhập lại không khớp.');
            return;
        }

        btn.disabled = true;
        btn.textContent = 'Đang cập nhật...';

        try {
            await apiRequest('/user/change-password', 'PUT', {
                current_password: currentPassword,
                new_password: newPassword,
            });

            form.reset();
            showInlineAlert('passwordAlert', 'Đổi mật khẩu thành công!', 'success');
            showToast('Đổi mật khẩu thành công!');
        } catch (error) {
            showInlineAlert('passwordAlert', error.message || 'Đổi mật khẩu thất bại.');
        } finally {
            btn.disabled = false;
            btn.textContent = 'Lưu mật khẩu mới';
        }
    });
}

/**
 * TAB 3: Phim yêu thích (GET & DELETE /api/user/favorites)
 */
function updateFavoritesBadge(count) {
    const badge = document.getElementById('favoritesBadge');
    if (badge) badge.textContent = String(count);
}

const PROFILE_PAGE_SIZE = 24;
let favoritesAllItems = [];
let favoritesCurrentPage = 1;

function renderEmptyFavorites(grid) {
    grid.innerHTML = `
        <div style="grid-column: 1 / -1;">
            <div class="surface-card p-5 text-center text-secondary">
                <p class="mb-2 fs-5 text-white">Bạn chưa có bộ phim yêu thích nào</p>
                <p class="small mb-3">Hãy bấm ❤️ Yêu thích ở trang xem phim để lưu lại những bộ phim hay nhất.</p>
                <a href="index.html" class="btn btn-netflix btn-sm">Khám phá phim ngay</a>
            </div>
        </div>
    `;
    const paginationEl = document.getElementById('favoritesPagination');
    if (paginationEl) paginationEl.innerHTML = '';
}

function renderFavoritesPagination() {
    const container = document.getElementById('favoritesPagination');
    if (!container) return;

    const totalPages = Math.ceil(favoritesAllItems.length / PROFILE_PAGE_SIZE);
    if (totalPages <= 1) {
        container.innerHTML = '';
        return;
    }

    container.innerHTML = `
        <button
            type="button"
            class="catalog-page-circle"
            id="btnFavPagePrev"
            ${favoritesCurrentPage <= 1 ? 'disabled' : ''}
            aria-label="Trang trước"
        >&lsaquo;</button>
        <div class="catalog-page-pill">
            <span>Trang</span>
            <input
                type="number"
                min="1"
                max="${totalPages}"
                value="${favoritesCurrentPage}"
                id="favPageInput"
                class="catalog-page-input"
                aria-label="Nhập số trang yêu thích"
            >
            <span>/ ${totalPages}</span>
        </div>
        <button
            type="button"
            class="catalog-page-circle"
            id="btnFavPageNext"
            ${favoritesCurrentPage >= totalPages ? 'disabled' : ''}
            aria-label="Trang sau"
        >&rsaquo;</button>
    `;

    const goToPage = (targetPage) => {
        const clamped = Math.max(1, Math.min(totalPages, Number(targetPage) || 1));
        if (clamped === favoritesCurrentPage) return;
        favoritesCurrentPage = clamped;
        renderFavoritesPage();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    document.getElementById('btnFavPagePrev')?.addEventListener('click', () => goToPage(favoritesCurrentPage - 1));
    document.getElementById('btnFavPageNext')?.addEventListener('click', () => goToPage(favoritesCurrentPage + 1));

    const pageInput = document.getElementById('favPageInput');
    pageInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            goToPage(pageInput.value);
        }
    });
    pageInput?.addEventListener('change', () => goToPage(pageInput.value));
}

function renderFavoritesPage() {
    const grid = document.getElementById('favoritesGrid');
    if (!grid) return;

    updateFavoritesBadge(favoritesAllItems.length);

    if (favoritesAllItems.length === 0) {
        renderEmptyFavorites(grid);
        return;
    }

    const totalPages = Math.ceil(favoritesAllItems.length / PROFILE_PAGE_SIZE);
    if (favoritesCurrentPage > totalPages) {
        favoritesCurrentPage = totalPages;
    }

    const start = (favoritesCurrentPage - 1) * PROFILE_PAGE_SIZE;
    const pageItems = favoritesAllItems.slice(start, start + PROFILE_PAGE_SIZE);

    grid.innerHTML = pageItems
        .map((movie) => {
            const poster = escapeHtml(
                movie.poster_url || 'https://placehold.co/300x450/1f1f1f/808080?text=No+Poster'
            );
            const watchUrl = `watch.html?slug=${encodeURIComponent(movie.slug)}`;
            const isSeries = movie.type === 'series';
            const typeLabel = isSeries ? 'Phim bộ' : 'Phim lẻ';
            const badgeClass = isSeries ? 'badge-type-series' : 'badge-type-single';
            const subText = [movie.release_year, `👁 ${Number(movie.views || 0).toLocaleString('vi-VN')}`]
                .filter(Boolean)
                .join(' • ');

            return `
                <div class="catalog-poster-card" data-favorite-movie-id="${movie.movie_id}">
                    <div class="catalog-poster-thumb">
                        <a href="${watchUrl}" class="d-block w-100 h-100">
                            <img src="${poster}" alt="${escapeHtml(movie.title)}" loading="lazy">
                        </a>
                        <button
                            type="button"
                            class="card-corner-remove btn-remove-favorite"
                            data-movie-id="${movie.movie_id}"
                            title="Bỏ yêu thích"
                            aria-label="Bỏ yêu thích"
                        >
                            &times;
                        </button>
                        <div class="catalog-badge-bottom">
                            <span class="catalog-pill-dark">FHD</span>
                            <span class="catalog-pill-green ${badgeClass}">${typeLabel}</span>
                        </div>
                    </div>
                    <a href="${watchUrl}" class="catalog-card-title" title="${escapeHtml(movie.title)}">
                        ${escapeHtml(movie.title)}
                    </a>
                    <div class="catalog-card-sub">${subText}</div>
                </div>
            `;
        })
        .join('');

    grid.querySelectorAll('.btn-remove-favorite').forEach((btn) => {
        btn.addEventListener('click', async (e) => {
            e.preventDefault();
            e.stopPropagation();
            const movieId = btn.getAttribute('data-movie-id');
            if (!movieId) return;

            btn.disabled = true;
            try {
                await apiRequest(`/user/favorites/${movieId}`, 'DELETE');
                favoritesAllItems = favoritesAllItems.filter(
                    (it) => String(it.movie_id) !== String(movieId)
                );
                renderFavoritesPage();
                showToast('Đã xóa phim khỏi danh sách yêu thích');
            } catch (error) {
                showToast(error.message || 'Không thể bỏ thích phim', 'error');
                btn.disabled = false;
            }
        });
    });

    renderFavoritesPagination();
}

async function loadFavorites() {
    const grid = document.getElementById('favoritesGrid');
    if (!grid) return;

    try {
        const res = await apiRequest('/user/favorites', 'GET');
        favoritesAllItems = Array.isArray(res.data) ? res.data : [];
        favoritesCurrentPage = 1;
        renderFavoritesPage();
    } catch (error) {
        grid.innerHTML = `
            <div style="grid-column: 1 / -1;">
                <div class="alert alert-danger bg-dark text-danger border-danger">
                    ${escapeHtml(error.message)}
                </div>
            </div>
        `;
    }
}

/**
 * TAB 4: Lịch sử đã xem (GET & DELETE /api/user/history)
 */
function updateHistoryBadge(count) {
    const badge = document.getElementById('historyBadge');
    if (badge) badge.textContent = String(count);
}

const HISTORY_PAGE_SIZE = 24;
let historyAllItems = [];
let historyCurrentPage = 1;

function renderEmptyHistory(grid) {
    grid.innerHTML = `
        <div style="grid-column: 1 / -1;">
            <div class="surface-card p-5 text-center text-secondary">
                <p class="mb-2 fs-5 text-white">Lịch sử xem của bạn đang trống</p>
                <p class="small mb-3">Các bộ phim bạn xem và lưu tiến độ sẽ hiển thị tại đây.</p>
                <a href="index.html" class="btn btn-netflix btn-sm">Xem phim ngay</a>
            </div>
        </div>
    `;
    const paginationEl = document.getElementById('historyPagination');
    if (paginationEl) paginationEl.innerHTML = '';
}

function renderHistoryPagination() {
    const container = document.getElementById('historyPagination');
    if (!container) return;

    const totalPages = Math.ceil(historyAllItems.length / HISTORY_PAGE_SIZE);
    if (totalPages <= 1) {
        container.innerHTML = '';
        return;
    }

    container.innerHTML = `
        <button
            type="button"
            class="catalog-page-circle"
            id="btnHistoryPagePrev"
            ${historyCurrentPage <= 1 ? 'disabled' : ''}
            aria-label="Trang trước"
        >&lsaquo;</button>
        <div class="catalog-page-pill">
            <span>Trang</span>
            <input
                type="number"
                min="1"
                max="${totalPages}"
                value="${historyCurrentPage}"
                id="historyPageInput"
                class="catalog-page-input"
                aria-label="Nhập số trang lịch sử"
            >
            <span>/ ${totalPages}</span>
        </div>
        <button
            type="button"
            class="catalog-page-circle"
            id="btnHistoryPageNext"
            ${historyCurrentPage >= totalPages ? 'disabled' : ''}
            aria-label="Trang sau"
        >&rsaquo;</button>
    `;

    const goToPage = (targetPage) => {
        const clamped = Math.max(1, Math.min(totalPages, Number(targetPage) || 1));
        if (clamped === historyCurrentPage) return;
        historyCurrentPage = clamped;
        renderHistoryPage();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    document.getElementById('btnHistoryPagePrev')?.addEventListener('click', () => goToPage(historyCurrentPage - 1));
    document.getElementById('btnHistoryPageNext')?.addEventListener('click', () => goToPage(historyCurrentPage + 1));

    const pageInput = document.getElementById('historyPageInput');
    pageInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            goToPage(pageInput.value);
        }
    });
    pageInput?.addEventListener('change', () => goToPage(pageInput.value));
}

function renderHistoryPage() {
    const grid = document.getElementById('historyGrid');
    if (!grid) return;

    updateHistoryBadge(historyAllItems.length);

    if (historyAllItems.length === 0) {
        renderEmptyHistory(grid);
        return;
    }

    const totalPages = Math.ceil(historyAllItems.length / HISTORY_PAGE_SIZE);
    if (historyCurrentPage > totalPages) {
        historyCurrentPage = totalPages;
    }

    const start = (historyCurrentPage - 1) * HISTORY_PAGE_SIZE;
    const pageItems = historyAllItems.slice(start, start + HISTORY_PAGE_SIZE);

    grid.innerHTML = pageItems
        .map((item) => {
            const percent =
                item.duration_seconds > 0
                    ? Math.min(100, Math.round((item.progress_seconds / item.duration_seconds) * 100))
                    : 0;
            const poster = escapeHtml(
                item.poster_url || 'https://placehold.co/300x450/1f1f1f/808080?text=No+Poster'
            );
            const watchUrl = `watch.html?slug=${encodeURIComponent(item.slug)}&ep=${encodeURIComponent(
                item.episode_number
            )}&t=${encodeURIComponent(item.progress_seconds)}`;

            const isSeries = item.type === 'series';
            const typeLabel = isSeries ? 'Phim bộ' : 'Phim lẻ';
            const badgeClass = isSeries ? 'badge-type-series' : 'badge-type-single';
            const timeText = `${formatTime(item.progress_seconds)} / ${formatTime(item.duration_seconds)}`;
            const subText = isSeries
                ? `Tập ${escapeHtml(item.episode_number)} • ${timeText}`
                : timeText;

            return `
                <div class="catalog-poster-card" data-history-movie-id="${item.movie_id}">
                    <div class="catalog-poster-thumb">
                        <a href="${watchUrl}" class="d-block w-100 h-100">
                            <img src="${poster}" alt="${escapeHtml(item.title)}" loading="lazy">
                        </a>
                        <button
                            type="button"
                            class="card-corner-remove btn-remove-history"
                            data-movie-id="${item.movie_id}"
                            title="Xóa khỏi lịch sử"
                            aria-label="Xóa khỏi lịch sử"
                        >
                            &times;
                        </button>
                        <div class="catalog-badge-bottom">
                            <span class="catalog-pill-dark">FHD</span>
                            <span class="catalog-pill-green ${badgeClass}">${typeLabel}</span>
                        </div>
                    </div>
                    <div class="shelf-progress-mini" title="Đã xem ${percent}%">
                        <div class="shelf-progress-mini-fill" style="width: ${percent}%"></div>
                    </div>
                    <a href="${watchUrl}" class="catalog-card-title" title="${escapeHtml(item.title)}">
                        ${escapeHtml(item.title)}
                    </a>
                    <div class="catalog-card-sub" title="${escapeHtml(subText)}">
                        ${subText}
                    </div>
                </div>
            `;
        })
        .join('');

    grid.querySelectorAll('.btn-remove-history').forEach((btn) => {
        btn.addEventListener('click', async (e) => {
            e.preventDefault();
            e.stopPropagation();
            const movieId = btn.getAttribute('data-movie-id');
            if (!movieId) return;

            btn.disabled = true;
            try {
                await apiRequest(`/user/history/${movieId}`, 'DELETE');
                historyAllItems = historyAllItems.filter(
                    (it) => String(it.movie_id) !== String(movieId)
                );
                renderHistoryPage();
                showToast('Đã xóa phim khỏi lịch sử xem');
            } catch (error) {
                showToast(error.message || 'Không thể xóa khỏi lịch sử', 'error');
                btn.disabled = false;
            }
        });
    });

    renderHistoryPagination();
}

async function loadWatchHistory() {
    const grid = document.getElementById('historyGrid');
    if (!grid) return;

    try {
        const res = await apiRequest('/user/history', 'GET');
        historyAllItems = Array.isArray(res.data) ? res.data : [];
        historyCurrentPage = 1;
        renderHistoryPage();
    } catch (error) {
        grid.innerHTML = `
            <div style="grid-column: 1 / -1;">
                <div class="alert alert-danger bg-dark text-danger border-danger">
                    ${escapeHtml(error.message)}
                </div>
            </div>
        `;
    }
}

function initProfilePage() {
    if (!requireAuth()) return;

    renderNavbar({ activePage: 'profile', showSearch: true });
    renderFooter();
    activateTabFromHash();

    // Cập nhật hash trên URL khi chuyển tab
    document.querySelectorAll('#profileTabs button[data-hash]').forEach((btn) => {
        btn.addEventListener('shown.bs.tab', () => {
            const hash = btn.getAttribute('data-hash');
            if (hash) {
                window.history.replaceState({}, '', `#${hash}`);
            }
        });
    });

    window.addEventListener('hashchange', activateTabFromHash);

    initAvatarUpload();
    initProfileInfoForm();
    initChangePasswordForm();
    loadUserProfile();
    loadFavorites();
    loadWatchHistory();
}

document.addEventListener('DOMContentLoaded', initProfilePage);
