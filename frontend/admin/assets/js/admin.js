// ============================================================================
// FILM ONLINE — Admin Panel Core Logic (admin/index.html)
// ============================================================================

const adminState = {
    currentUser: null,
    activeSection: 'movies',
    categories: [],
    countries: [],
    movies: {
        items: [],
        search: '',
        category: '',
        country: '',
        type: '',
        status: '',
        language: '',
        featured: false,
        page: 1,
        limit: 15,
        totalPages: 0,
        totalItems: 0,
    },
    topics: {
        items: [],
        loaded: false,
    },
    actors: {
        items: [],
        search: '',
        loaded: false,
    },
    users: {
        items: [],
        search: '',
        role: '',
        page: 1,
        limit: 15,
        totalPages: 0,
        totalItems: 0,
        loaded: false,
    },
    taxonomies: {
        categories: [],
        countries: [],
        loaded: false,
    },
    comments: {
        items: [],
        search: '',
        page: 1,
        limit: 15,
        totalPages: 0,
        totalItems: 0,
        loaded: false,
    },
    reports: {
        items: [],
        status: 'all',
        pendingCount: 0,
        loaded: false,
    },
};

let adminSearchTimer = null;
let adminUserSearchTimer = null;
let adminCommentSearchTimer = null;
let movieFormModalInstance = null;
let deleteMovieModalInstance = null;
let episodesModalInstance = null;
let pendingDeleteMovieId = null;
let activeEpisodesMovie = null;
let categorySearchableSelect = null;
let countrySearchableSelect = null;

/**
 * Chuẩn hóa chuỗi tiếng Việt không dấu để tìm kiếm nhanh trong pulldown
 */
function normalizeSearchText(str) {
    return String(str || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .trim();
}

/**
 * Tạo component Pulldown có ô tìm kiếm (Dark Mode)
 */
function createSearchableSelect({ wrapId, hiddenInputId, placeholder }) {
    const wrap = document.getElementById(wrapId);
    const hiddenInput = document.getElementById(hiddenInputId);
    if (!wrap || !hiddenInput) {
        return { setOptions: () => {}, setValue: () => {}, close: () => {} };
    }

    const trigger = wrap.querySelector('.admin-ss-trigger');
    const menu = wrap.querySelector('.admin-ss-menu');
    const searchInput = wrap.querySelector('.admin-ss-search');
    const listEl = wrap.querySelector('.admin-ss-list');

    let options = [];
    let currentValue = '';

    const updateTriggerLabel = () => {
        const matched = options.find((o) => String(o.value) === String(currentValue));
        if (matched) {
            trigger.textContent = matched.label;
            trigger.classList.remove('text-secondary');
        } else if (currentValue) {
            trigger.textContent = String(currentValue);
            trigger.classList.remove('text-secondary');
        } else {
            trigger.textContent = placeholder;
            trigger.classList.add('text-secondary');
        }
    };

    const renderList = (keyword = '') => {
        const normKey = normalizeSearchText(keyword);
        const filtered = normKey
            ? options.filter((o) => normalizeSearchText(o.label).includes(normKey))
            : options;

        if (filtered.length === 0) {
            listEl.innerHTML = '<div class="admin-ss-empty">Không tìm thấy kết quả phù hợp</div>';
            return;
        }

        listEl.innerHTML = filtered
            .map((opt) => {
                const isActive = String(opt.value) === String(currentValue);
                return `
                    <button
                        type="button"
                        class="admin-ss-option ${isActive ? 'active' : ''}"
                        data-value="${escapeHtml(opt.value)}"
                    >
                        <span>${escapeHtml(opt.label)}</span>
                        ${isActive ? '<span>✓</span>' : ''}
                    </button>
                `;
            })
            .join('');

        listEl.querySelectorAll('.admin-ss-option').forEach((btn) => {
            btn.addEventListener('click', () => {
                const val = btn.getAttribute('data-value') || '';
                api.setValue(val);
                api.close();
            });
        });
    };

    const open = () => {
        // Đóng các pulldown khác đang mở
        document.querySelectorAll('.admin-ss-menu').forEach((m) => {
            if (m !== menu) m.classList.add('d-none');
        });
        menu.classList.remove('d-none');
        if (searchInput) {
            searchInput.value = '';
            renderList('');
            setTimeout(() => searchInput.focus(), 10);
        } else {
            renderList('');
        }
    };

    const close = () => {
        menu.classList.add('d-none');
    };

    trigger.addEventListener('click', (e) => {
        e.stopPropagation();
        if (menu.classList.contains('d-none')) {
            open();
        } else {
            close();
        }
    });

    menu.addEventListener('click', (e) => e.stopPropagation());

    searchInput?.addEventListener('input', () => {
        renderList(searchInput.value);
    });

    searchInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            close();
            trigger.focus();
        }
    });

    document.addEventListener('click', close);

    const api = {
        setOptions(newOptions) {
            options = Array.isArray(newOptions) ? newOptions : [];
            updateTriggerLabel();
        },
        setValue(val) {
            currentValue = val !== null && val !== undefined ? String(val) : '';
            hiddenInput.value = currentValue;
            updateTriggerLabel();
        },
        close,
    };

    updateTriggerLabel();
    return api;
}

/**
 * Wrapper gọi API dành riêng cho thư mục /frontend/admin/
 * Xử lý đúng đường dẫn tương đối ../login.html (401) và ../index.html (403)
 */
async function adminApiRequest(endpoint, method = 'GET', body = null, isFormData = false) {
    try {
        return await apiRequest(endpoint, method, body, isFormData, { redirectOn401: false });
    } catch (error) {
        if (error.status === 401) {
            clearAuthSession();
            const redirect = encodeURIComponent(window.location.href);
            window.location.href = `../login.html?redirect=${redirect}`;
        } else if (error.status === 403) {
            showToast('Bạn không có quyền quản trị để thực hiện thao tác này', 'error');
            setTimeout(() => {
                window.location.href = '../index.html';
            }, 900);
        }
        throw error;
    }
}

/**
 * Kiểm tra quyền Admin 2 lớp (kiểm tra token + xác nhận role === 'admin' qua GET /api/user/profile)
 */
async function verifyAdminAccess() {
    if (!isLoggedIn()) {
        const redirect = encodeURIComponent(window.location.href);
        window.location.href = `../login.html?redirect=${redirect}`;
        return false;
    }

    try {
        const res = await adminApiRequest('/user/profile', 'GET');
        const user = res.data;

        if (!user || user.role !== 'admin') {
            showToast('Tài khoản của bạn không có quyền truy cập trang Quản trị Admin', 'error');
            setTimeout(() => {
                window.location.href = '../index.html';
            }, 900);
            return false;
        }

        adminState.currentUser = user;
        localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(user));

        const usernameEl = document.getElementById('adminUsername');
        const avatarEl = document.getElementById('adminAvatar');
        if (usernameEl) usernameEl.textContent = user.username || 'Admin';
        if (avatarEl) {
            avatarEl.src = resolveAvatarUrl(user.avatar_url);
            avatarEl.onerror = () => {
                avatarEl.src = DEFAULT_AVATAR_SVG;
            };
        }

        document.getElementById('adminLoadingScreen')?.classList.add('d-none');
        document.getElementById('adminShell')?.classList.remove('d-none');
        return true;
    } catch {
        return false;
    }
}

/**
 * Nạp 4 thẻ thống kê Dashboard
 */
async function loadDashboardStats() {
    const elTotal = document.getElementById('statTotalMovies');
    const elSeries = document.getElementById('statSeriesMovies');
    const elSingle = document.getElementById('statSingleMovies');
    const elUsers = document.getElementById('statTotalUsers');

    try {
        const [allRes, seriesRes, singleRes, usersRes] = await Promise.all([
            adminApiRequest('/movies?page=1&limit=1', 'GET'),
            adminApiRequest('/movies?type=series&page=1&limit=1', 'GET'),
            adminApiRequest('/movies?type=single&page=1&limit=1', 'GET'),
            adminApiRequest('/admin/users?page=1&limit=1', 'GET'),
        ]);

        const totalMovies = allRes.data?.pagination?.total_items ?? 0;
        const seriesMovies = seriesRes.data?.pagination?.total_items ?? 0;
        const singleMovies = singleRes.data?.pagination?.total_items ?? 0;
        const totalUsers = usersRes.data?.pagination?.total_items ?? 0;

        if (elTotal) elTotal.textContent = Number(totalMovies).toLocaleString('vi-VN');
        if (elSeries) elSeries.textContent = Number(seriesMovies).toLocaleString('vi-VN');
        if (elSingle) elSingle.textContent = Number(singleMovies).toLocaleString('vi-VN');
        if (elUsers) elUsers.textContent = Number(totalUsers).toLocaleString('vi-VN');
    } catch {
        // Giữ nguyên dấu — nếu lỗi mạng
    }
}

/**
 * Nạp danh sách Thể loại & Quốc gia vào bộ lọc
 */
async function loadAdminFilters() {
    const catSelect = document.getElementById('adminFilterCategory');
    const countrySelect = document.getElementById('adminFilterCountry');

    try {
        const [catRes, countryRes] = await Promise.all([
            adminApiRequest('/categories', 'GET'),
            adminApiRequest('/countries', 'GET'),
        ]);

        adminState.categories = Array.isArray(catRes.data) ? catRes.data : [];
        adminState.countries = Array.isArray(countryRes.data) ? countryRes.data : [];

        if (catSelect) {
            catSelect.innerHTML = [
                '<option value="">Tất cả thể loại</option>',
                ...adminState.categories.map(
                    (c) => `<option value="${escapeHtml(c.slug)}">${escapeHtml(c.name)}</option>`
                ),
            ].join('');
        }

        if (countrySelect) {
            countrySelect.innerHTML = [
                '<option value="">Tất cả quốc gia</option>',
                ...adminState.countries.map(
                    (country) => `<option value="${escapeHtml(country)}">${escapeHtml(country)}</option>`
                ),
            ].join('');
        }

        // Đồng bộ danh mục vào Pulldown tìm kiếm trong Modal Thêm/Sửa phim
        categorySearchableSelect?.setOptions(
            adminState.categories.map((c) => ({ value: String(c.id), label: c.name }))
        );
        countrySearchableSelect?.setOptions(
            adminState.countries.map((c) => ({ value: c, label: c }))
        );
    } catch {
        // Bỏ qua nếu lỗi tải danh mục lọc
    }
}

/**
 * Nạp bảng danh sách phim + phân trang dạng pill
 */
async function loadAdminMovies() {
    const tbody = document.getElementById('adminMoviesTableBody');
    const countText = document.getElementById('adminMoviesCountText');
    if (!tbody) return;

    tbody.innerHTML = `
        <tr>
            <td colspan="9" class="text-center py-5 text-secondary">
                <div class="spinner-border spinner-border-sm text-danger me-2"></div>
                Đang tải danh sách phim...
            </td>
        </tr>
    `;

    const m = adminState.movies;
    const params = new URLSearchParams();
    params.set('page', String(m.page));
    params.set('limit', String(m.limit));
    if (m.search) params.set('search', m.search);
    if (m.category) params.set('category', m.category);
    if (m.country) params.set('country', m.country);
    if (m.type) params.set('type', m.type);
    if (m.status) params.set('status', m.status);
    if (m.language) params.set('language', m.language);
    if (m.featured) params.set('featured', '1');

    try {
        const res = await adminApiRequest(`/movies?${params.toString()}`, 'GET');
        const items = res.data?.items || [];
        const pagination = res.data?.pagination || { page: 1, total_items: 0, total_pages: 0 };

        m.items = items;
        m.totalItems = pagination.total_items;
        m.totalPages = pagination.total_pages;

        if (countText) {
            countText.textContent = `Tổng cộng ${Number(m.totalItems).toLocaleString('vi-VN')} bộ phim`;
        }

        if (items.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="9" class="text-center py-5 text-secondary">
                        Không tìm thấy bộ phim nào phù hợp với bộ lọc hiện tại.
                    </td>
                </tr>
            `;
            renderAdminMoviesPagination();
            return;
        }

        const langLabels = {
            vietsub: 'PĐ.',
            thuyetminh: 'TM.',
            longtieng: 'LT.',
            bilingual: 'Song Ngữ',
        };
        const statusLabels = {
            upcoming: 'Sắp chiếu',
            ongoing: 'Đang phát',
            completed: 'Hoàn tất',
        };

        tbody.innerHTML = items
            .map((movie) => {
                const poster = escapeHtml(
                    movie.poster_url || 'https://placehold.co/120x180/1f1f1f/808080?text=No+Img'
                );
                const isSeries = movie.type === 'series';
                const badgeClass = isSeries ? 'badge-type-series' : 'badge-type-single';
                const typeLabel = isSeries ? 'Phim bộ' : 'Phim lẻ';
                const isFeat = Number(movie.is_featured || 0) === 1;
                const langBadge = langLabels[movie.language_type] || 'PĐ.';
                const statusBadge = statusLabels[movie.status] || 'Hoàn tất';

                return `
                    <tr data-movie-id="${movie.id}">
                        <td class="text-center">
                            <button
                                type="button"
                                class="btn-hero-star ${isFeat ? 'is-active' : ''}"
                                data-movie-id="${movie.id}"
                                data-featured="${isFeat ? '1' : '0'}"
                                title="${isFeat ? 'Đang ghim trên Hero Slider (bấm để bỏ)' : 'Bấm để ghim lên Hero Slider'}"
                            >&#9733;</button>
                        </td>
                        <td>
                            <img src="${poster}" alt="${escapeHtml(movie.title)}" class="admin-movie-thumb" loading="lazy">
                        </td>
                        <td>
                            <div class="fw-semibold text-white">${escapeHtml(movie.title)}</div>
                            ${
                                movie.original_title && movie.original_title !== movie.title
                                    ? `<div class="small text-warning" style="font-size:0.74rem;">${escapeHtml(movie.original_title)}</div>`
                                    : ''
                            }
                            <div class="admin-slug-text">${escapeHtml(movie.slug)}</div>
                        </td>
                        <td>${escapeHtml(movie.category_name || '—')}</td>
                        <td>${escapeHtml(movie.country || '—')}</td>
                        <td>
                            <div class="d-flex flex-wrap gap-1">
                                <span class="catalog-pill-green ${badgeClass}">${typeLabel}</span>
                                <span class="badge bg-secondary bg-opacity-50" style="font-size:0.68rem;">${langBadge}</span>
                                <span class="badge ${movie.status === 'upcoming' ? 'text-bg-light' : 'bg-dark border border-secondary border-opacity-50'}" style="font-size:0.68rem;">${statusBadge}</span>
                            </div>
                        </td>
                        <td>${movie.release_year || '—'}</td>
                        <td>${Number(movie.views || 0).toLocaleString('vi-VN')}</td>
                        <td class="text-end text-nowrap">
                            <button
                                type="button"
                                class="btn btn-sm btn-dark-subtle me-1 btn-manage-episodes"
                                data-movie-id="${movie.id}"
                                data-movie-slug="${escapeHtml(movie.slug)}"
                                title="Quản lý tập phim"
                            >
                                🎞️ Tập
                            </button>
                            <button
                                type="button"
                                class="btn btn-sm btn-outline-warning me-1 btn-edit-movie"
                                data-movie-id="${movie.id}"
                                title="Sửa phim"
                            >
                                ✏️ Sửa
                            </button>
                            <button
                                type="button"
                                class="btn btn-sm btn-outline-danger btn-delete-movie"
                                data-movie-id="${movie.id}"
                                data-movie-title="${escapeHtml(movie.title)}"
                                title="Xóa phim"
                            >
                                🗑️ Xóa
                            </button>
                        </td>
                    </tr>
                `;
            })
            .join('');

        // Bấm ngôi sao ★ để ghim/bỏ ghim Hero Slider 1 chạm
        tbody.querySelectorAll('.btn-hero-star').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const mid = btn.getAttribute('data-movie-id');
                const nextVal = btn.getAttribute('data-featured') === '1' ? 0 : 1;
                try {
                    await adminApiRequest(`/admin/movies/${mid}/featured`, 'PUT', { is_featured: nextVal });
                    btn.setAttribute('data-featured', String(nextVal));
                    btn.classList.toggle('is-active', nextVal === 1);
                    showToast(nextVal === 1 ? 'Đã ghim phim lên Hero Slider!' : 'Đã bỏ ghim phim khỏi Hero Slider');
                } catch (err) {
                    showToast(err.message || 'Không thể cập nhật trạng thái Hero', 'error');
                }
            });
        });

        bindMovieRowActions();
        renderAdminMoviesPagination();
    } catch (error) {
        tbody.innerHTML = `
            <tr>
                <td colspan="9" class="text-center py-4 text-danger">
                    ${escapeHtml(error.message || 'Không thể tải danh sách phim')}
                </td>
            </tr>
        `;
    }
}

function renderAdminMoviesPagination() {
    const container = document.getElementById('adminMoviesPagination');
    if (!container) return;

    const { page, totalPages } = adminState.movies;
    if (totalPages <= 1) {
        container.innerHTML = '';
        return;
    }

    container.innerHTML = `
        <button
            type="button"
            class="catalog-page-circle"
            id="btnAdminPagePrev"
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
                id="adminPageInput"
                class="catalog-page-input"
                aria-label="Nhập số trang"
            >
            <span>/ ${totalPages}</span>
        </div>
        <button
            type="button"
            class="catalog-page-circle"
            id="btnAdminPageNext"
            ${page >= totalPages ? 'disabled' : ''}
            aria-label="Trang sau"
        >&rsaquo;</button>
    `;

    const goToPage = (target) => {
        const clamped = Math.max(1, Math.min(totalPages, Number(target) || 1));
        if (clamped === adminState.movies.page) return;
        adminState.movies.page = clamped;
        loadAdminMovies();
    };

    document.getElementById('btnAdminPagePrev')?.addEventListener('click', () => goToPage(page - 1));
    document.getElementById('btnAdminPageNext')?.addEventListener('click', () => goToPage(page + 1));

    const input = document.getElementById('adminPageInput');
    input?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            goToPage(input.value);
        }
    });
    input?.addEventListener('change', () => goToPage(input.value));
}

/**
 * Hiển thị xem trước ảnh Poster / Backdrop trong Modal Phim
 */
function updateImagePreview(boxId, url) {
    const box = document.getElementById(boxId);
    if (!box) return;

    const width = boxId === 'movieBackdropPreviewBox' ? 1600 : 1000;
    const resolvedUrl = normalizeImageUrl(url, width);
    if (!resolvedUrl) {
        box.innerHTML = '<span>Chưa có ảnh</span>';
        return;
    }

    const img = document.createElement('img');
    img.referrerPolicy = 'no-referrer';
    img.src = resolvedUrl;
    img.alt = 'Preview';
    img.onerror = () => {
        box.innerHTML = '<span class="text-danger px-2 text-center">Link ảnh lỗi (hãy bật chia sẻ công khai nếu là ảnh Drive)</span>';
    };
    box.innerHTML = '';
    box.appendChild(img);
}

function showMovieFormError(message) {
    const el = document.getElementById('movieFormAlert');
    if (!el) return;
    el.textContent = message;
    el.classList.remove('d-none');
}

function hideMovieFormError() {
    document.getElementById('movieFormAlert')?.classList.add('d-none');
}

let currentActorRolesMap = {};

function renderActorRolesInputs() {
    const wrap = document.getElementById('movieFormActorRolesWrap');
    const box = document.getElementById('movieFormActorRolesBox');
    if (!wrap || !box) return;

    const selectedIds = Array.from(document.querySelectorAll('#movieFormActorsBox .admin-pick-chip.is-selected'))
        .map((el) => Number(el.getAttribute('data-pick-actor')))
        .filter((n) => n > 0);

    if (selectedIds.length === 0) {
        wrap.classList.add('d-none');
        box.innerHTML = '';
        return;
    }

    const actorMap = new Map(adminState.actors.items.map((a) => [Number(a.id), a.name]));
    box.innerHTML = selectedIds
        .map((aid) => {
            const name = actorMap.get(aid) || `#${aid}`;
            const role = currentActorRolesMap[String(aid)] || '';
            return `
                <div class="col-12 col-md-6">
                    <div class="input-group input-group-sm">
                        <span class="input-group-text bg-dark text-light border-secondary border-opacity-50" style="min-width: 130px;">${escapeHtml(name)}</span>
                        <input
                            type="text"
                            class="form-control form-control-dark actor-role-input"
                            data-role-actor-id="${aid}"
                            value="${escapeHtml(role)}"
                            maxlength="150"
                            placeholder="Tên nhân vật / vai diễn..."
                        >
                    </div>
                </div>
            `;
        })
        .join('');

    box.querySelectorAll('.actor-role-input').forEach((inp) => {
        inp.addEventListener('input', () => {
            const aid = inp.getAttribute('data-role-actor-id');
            if (aid) currentActorRolesMap[aid] = inp.value;
        });
    });
    wrap.classList.remove('d-none');
}

function renderMovieRelationChips(selectedTopicIds = [], selectedActorIds = [], selectedActorRoles = {}) {
    currentActorRolesMap = {};
    if (selectedActorRoles && typeof selectedActorRoles === 'object') {
        Object.entries(selectedActorRoles).forEach(([k, v]) => {
            currentActorRolesMap[String(k)] = String(v || '');
        });
    }

    const tBox = document.getElementById('movieFormTopicsBox');
    const aBox = document.getElementById('movieFormActorsBox');
    const tSet = new Set(selectedTopicIds.map(Number));
    const aSet = new Set(selectedActorIds.map(Number));

    if (tBox) {
        if (adminState.topics.items.length === 0) {
            tBox.innerHTML = '<span class="small text-secondary">Chưa có chủ đề nào</span>';
        } else {
            tBox.innerHTML = adminState.topics.items
                .map((t) => {
                    const active = tSet.has(Number(t.id));
                    return `<button type="button" class="admin-pick-chip ${active ? 'is-selected' : ''}" data-pick-topic="${t.id}">${escapeHtml(t.name)}</button>`;
                })
                .join('');
            tBox.querySelectorAll('.admin-pick-chip').forEach((chip) => {
                chip.addEventListener('click', () => chip.classList.toggle('is-selected'));
            });
        }
    }

    if (aBox) {
        if (adminState.actors.items.length === 0) {
            aBox.innerHTML = '<span class="small text-secondary">Chưa có diễn viên nào</span>';
        } else {
            aBox.innerHTML = adminState.actors.items
                .map((a) => {
                    const active = aSet.has(Number(a.id));
                    return `<button type="button" class="admin-pick-chip ${active ? 'is-selected' : ''}" data-pick-actor="${a.id}">${escapeHtml(a.name)}</button>`;
                })
                .join('');
            aBox.querySelectorAll('.admin-pick-chip').forEach((chip) => {
                chip.addEventListener('click', () => {
                    chip.classList.toggle('is-selected');
                    renderActorRolesInputs();
                });
            });
        }
    }

    renderActorRolesInputs();
}

async function ensureTopicsAndActorsLoaded() {
    const tasks = [];
    if (!adminState.topics.loaded) tasks.push(loadAdminTopics());
    if (!adminState.actors.loaded) tasks.push(loadAdminActors());
    if (tasks.length > 0) await Promise.all(tasks);
}

async function openCreateMovieModal() {
    hideMovieFormError();
    document.getElementById('movieForm')?.reset();
    document.getElementById('movieFormId').value = '';
    document.getElementById('movieFormModalLabel').textContent = 'Thêm phim mới';
    document.getElementById('btnSaveMovie').textContent = 'Thêm phim';
    document.getElementById('movieFormYear').value = String(new Date().getFullYear());
    document.getElementById('movieFormOriginalTitle').value = '';
    document.getElementById('movieFormStatus').value = 'completed';
    document.getElementById('movieFormLanguage').value = 'vietsub';
    document.getElementById('movieFormImdb').value = '';
    document.getElementById('movieFormTmdb').value = '';
    document.getElementById('movieFormFeatured').checked = false;
    document.getElementById('movieFormDirector').value = '';
    document.getElementById('movieFormTrailer').value = '';
    categorySearchableSelect?.setValue('');
    countrySearchableSelect?.setValue('Mỹ');
    categorySearchableSelect?.close();
    countrySearchableSelect?.close();
    updateImagePreview('moviePosterPreviewBox', '');
    updateImagePreview('movieBackdropPreviewBox', '');

    await ensureTopicsAndActorsLoaded();
    renderMovieRelationChips([], [], {});

    if (!movieFormModalInstance && window.bootstrap) {
        movieFormModalInstance = new bootstrap.Modal(document.getElementById('movieFormModal'));
    }
    movieFormModalInstance?.show();
}

async function openEditMovieModal(movieId) {
    let movie = adminState.movies.items.find((m) => Number(m.id) === Number(movieId));
    if (!movie) {
        showToast('Không tìm thấy dữ liệu phim để chỉnh sửa', 'error');
        return;
    }

    await ensureTopicsAndActorsLoaded();

    let topicIds = [];
    let actorIds = [];
    let actorRoles = {};
    try {
        const detailRes = await adminApiRequest(`/admin/movies/${movieId}`, 'GET');
        if (detailRes.data) {
            movie = { ...movie, ...detailRes.data };
            topicIds = Array.isArray(detailRes.data.topic_ids) ? detailRes.data.topic_ids : [];
            actorIds = Array.isArray(detailRes.data.actor_ids) ? detailRes.data.actor_ids : [];
            actorRoles = detailRes.data.actor_roles && typeof detailRes.data.actor_roles === 'object' ? detailRes.data.actor_roles : {};
        }
    } catch {
        // Fallback dùng dữ liệu từ bảng
    }

    hideMovieFormError();
    document.getElementById('movieFormId').value = String(movie.id);
    document.getElementById('movieFormModalLabel').textContent = `Chỉnh sửa: ${movie.title}`;
    document.getElementById('btnSaveMovie').textContent = 'Lưu thay đổi';

    document.getElementById('movieFormTitle').value = movie.title || '';
    document.getElementById('movieFormOriginalTitle').value = movie.original_title || '';
    document.getElementById('movieFormSlug').value = movie.slug || '';
    categorySearchableSelect?.setValue(movie.category_id ? String(movie.category_id) : '');
    countrySearchableSelect?.setValue(movie.country || '');
    categorySearchableSelect?.close();
    countrySearchableSelect?.close();
    document.getElementById('movieFormType').value = movie.type || 'single';
    document.getElementById('movieFormYear').value = movie.release_year || '';
    document.getElementById('movieFormStatus').value = movie.status || 'completed';
    document.getElementById('movieFormLanguage').value = movie.language_type || 'vietsub';
    document.getElementById('movieFormImdb').value = movie.imdb_rating != null ? String(movie.imdb_rating) : '';
    document.getElementById('movieFormTmdb').value = movie.tmdb_rating != null ? String(movie.tmdb_rating) : '';
    document.getElementById('movieFormFeatured').checked = Number(movie.is_featured || 0) === 1;
    document.getElementById('movieFormDirector').value = movie.director || '';
    document.getElementById('movieFormTrailer').value = movie.trailer_url || '';
    document.getElementById('movieFormPoster').value = movie.poster_url || '';
    document.getElementById('movieFormBackdrop').value = movie.backdrop_url || '';
    document.getElementById('movieFormDescription').value = movie.description || '';

    updateImagePreview('moviePosterPreviewBox', movie.poster_url);
    updateImagePreview('movieBackdropPreviewBox', movie.backdrop_url);
    renderMovieRelationChips(topicIds, actorIds, actorRoles);

    if (!movieFormModalInstance && window.bootstrap) {
        movieFormModalInstance = new bootstrap.Modal(document.getElementById('movieFormModal'));
    }
    movieFormModalInstance?.show();
}

async function handleMovieFormSubmit(e) {
    e.preventDefault();
    hideMovieFormError();

    const id = document.getElementById('movieFormId').value.trim();
    const title = document.getElementById('movieFormTitle').value.trim();
    const originalTitle = document.getElementById('movieFormOriginalTitle').value.trim();
    const slug = document.getElementById('movieFormSlug').value.trim();
    const categoryId = Number(document.getElementById('movieFormCategory').value);
    const country = document.getElementById('movieFormCountry').value.trim();
    const type = document.getElementById('movieFormType').value;
    const status = document.getElementById('movieFormStatus').value;
    const languageType = document.getElementById('movieFormLanguage').value;
    const yearRaw = document.getElementById('movieFormYear').value.trim();
    const imdbRaw = document.getElementById('movieFormImdb').value.trim();
    const tmdbRaw = document.getElementById('movieFormTmdb').value.trim();
    const isFeatured = document.getElementById('movieFormFeatured').checked ? 1 : 0;
    const director = document.getElementById('movieFormDirector').value.trim();
    const trailerUrl = document.getElementById('movieFormTrailer').value.trim();
    const posterUrl = document.getElementById('movieFormPoster').value.trim();
    const backdropUrl = document.getElementById('movieFormBackdrop').value.trim();
    const description = document.getElementById('movieFormDescription').value.trim();

    const topicIds = Array.from(document.querySelectorAll('#movieFormTopicsBox .admin-pick-chip.is-selected'))
        .map((el) => Number(el.getAttribute('data-pick-topic')))
        .filter((n) => n > 0);
    const actorIds = Array.from(document.querySelectorAll('#movieFormActorsBox .admin-pick-chip.is-selected'))
        .map((el) => Number(el.getAttribute('data-pick-actor')))
        .filter((n) => n > 0);
    const actorRoles = {};
    actorIds.forEach((aid) => {
        const val = (currentActorRolesMap[String(aid)] || '').trim();
        if (val) actorRoles[String(aid)] = val;
    });

    if (!title || !categoryId || !country) {
        showMovieFormError('Vui lòng nhập Tên phim, chọn Thể loại và Quốc gia.');
        return;
    }

    const payload = {
        category_id: categoryId,
        title,
        original_title: originalTitle || null,
        description: description || null,
        poster_url: posterUrl || null,
        backdrop_url: backdropUrl || null,
        trailer_url: trailerUrl || null,
        country: country || 'Mỹ',
        director: director || null,
        release_year: yearRaw ? Number(yearRaw) : null,
        type,
        status,
        language_type: languageType,
        imdb_rating: imdbRaw !== '' ? Number(imdbRaw) : null,
        tmdb_rating: tmdbRaw !== '' ? Number(tmdbRaw) : null,
        is_featured: isFeatured,
        topic_ids: topicIds,
        actor_ids: actorIds,
        actor_roles: actorRoles,
    };

    if (slug) {
        payload.slug = slug;
    }

    const btn = document.getElementById('btnSaveMovie');
    const originalText = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Đang lưu...';

    try {
        if (id) {
            await adminApiRequest(`/admin/movies/${id}`, 'PUT', payload);
            showToast('Cập nhật thông tin phim thành công!');
        } else {
            await adminApiRequest('/admin/movies', 'POST', payload);
            showToast('Thêm phim mới thành công!');
            adminState.movies.page = 1;
        }

        movieFormModalInstance?.hide();
        await Promise.all([loadAdminMovies(), loadDashboardStats(), loadAdminFilters()]);
    } catch (error) {
        showMovieFormError(error.message || 'Không thể lưu thông tin phim');
    } finally {
        btn.disabled = false;
        btn.textContent = originalText;
    }
}

function openDeleteMovieModal(movieId, movieTitle) {
    pendingDeleteMovieId = movieId;
    const nameEl = document.getElementById('deleteMovieName');
    if (nameEl) nameEl.textContent = movieTitle || `#${movieId}`;

    if (!deleteMovieModalInstance && window.bootstrap) {
        deleteMovieModalInstance = new bootstrap.Modal(document.getElementById('deleteMovieModal'));
    }
    deleteMovieModalInstance?.show();
}

async function confirmDeleteMovie() {
    if (!pendingDeleteMovieId) return;

    const btn = document.getElementById('btnConfirmDeleteMovie');
    btn.disabled = true;
    btn.textContent = 'Đang xóa...';

    try {
        await adminApiRequest(`/admin/movies/${pendingDeleteMovieId}`, 'DELETE');
        deleteMovieModalInstance?.hide();
        showToast('Đã xóa bộ phim thành công!');

        // Nếu xóa item cuối cùng của trang hiện tại (> 1), lùi về trang trước
        if (adminState.movies.items.length <= 1 && adminState.movies.page > 1) {
            adminState.movies.page--;
        }

        await Promise.all([loadAdminMovies(), loadDashboardStats()]);
    } catch (error) {
        showToast(error.message || 'Xóa phim thất bại', 'error');
    } finally {
        pendingDeleteMovieId = null;
        btn.disabled = false;
        btn.textContent = 'Xóa vĩnh viễn';
    }
}

// ============================================================================
// QUẢN LÝ TẬP PHIM (CRUD EPISODES)
// ============================================================================

function showEpisodeFormError(message) {
    const el = document.getElementById('episodeFormAlert');
    if (!el) return;
    el.textContent = message;
    el.classList.remove('d-none');
}

function hideEpisodeFormError() {
    document.getElementById('episodeFormAlert')?.classList.add('d-none');
}

function resetEpisodeForm() {
    hideEpisodeFormError();
    document.getElementById('episodeForm')?.reset();
    document.getElementById('episodeFormId').value = '';
    document.getElementById('episodeFormHeading').textContent = '+ Thêm tập phim mới';
    document.getElementById('btnSaveEpisode').textContent = '💾 Lưu tập phim';
    document.getElementById('btnCancelEditEpisode')?.classList.add('d-none');

    // Tự gợi ý số tập tiếp theo & tên tập
    const episodes = activeEpisodesMovie?.episodes || [];
    const maxEpNum = episodes.reduce((max, ep) => Math.max(max, Number(ep.episode_number || 0)), 0);
    const nextNum = maxEpNum + 1;

    document.getElementById('episodeFormNumber').value = String(nextNum);
    document.getElementById('episodeFormTitle').value =
        activeEpisodesMovie?.type === 'single' && nextNum === 1
            ? 'Full HD Vietsub'
            : `Tập ${nextNum}`;
}

function fillEpisodeFormForEdit(ep) {
    hideEpisodeFormError();
    document.getElementById('episodeFormId').value = String(ep.id);
    document.getElementById('episodeFormNumber').value = String(ep.episode_number);
    document.getElementById('episodeFormTitle').value = ep.title || '';
    document.getElementById('episodeFormDrive').value = ep.gdrive_id || '';
    document.getElementById('episodeFormBackupDrive').value = ep.backup_gdrive_id || '';

    document.getElementById('episodeFormHeading').textContent = `✏️ Chỉnh sửa Tập ${ep.episode_number}`;
    document.getElementById('btnSaveEpisode').textContent = 'Lưu thay đổi tập';
    document.getElementById('btnCancelEditEpisode')?.classList.remove('d-none');
    document.getElementById('episodeFormDrive')?.focus();
}

function renderEpisodesTable() {
    const tbody = document.getElementById('episodesTableBody');
    if (!tbody || !activeEpisodesMovie) return;

    const episodes = activeEpisodesMovie.episodes || [];
    if (episodes.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" class="text-center py-4 text-secondary">
                    Bộ phim này chưa có tập nào. Hãy dán link Google Drive vào form phía trên để thêm tập đầu tiên!
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = episodes
        .map((ep) => {
            const watchPreviewUrl = `../watch.html?slug=${encodeURIComponent(
                activeEpisodesMovie.slug
            )}&ep=${encodeURIComponent(ep.episode_number)}`;
            const durationText =
                Number(ep.duration_seconds) > 0
                    ? formatTime(ep.duration_seconds)
                    : '<span class="text-muted">Chưa có</span>';
            const backupHtml = ep.backup_gdrive_id
                ? `<div class="admin-slug-text text-info">Dự phòng: ${escapeHtml(ep.backup_gdrive_id)}</div>`
                : '';

            return `
                <tr>
                    <td class="fw-bold text-warning">Tập ${ep.episode_number}</td>
                    <td>${escapeHtml(ep.title)}</td>
                    <td>
                        <div class="admin-slug-text text-light">${escapeHtml(ep.gdrive_id)}</div>
                        ${backupHtml}
                    </td>
                    <td class="text-nowrap">${durationText}</td>
                    <td class="text-end text-nowrap">
                        <a
                            href="${watchPreviewUrl}"
                            target="_blank"
                            rel="noopener"
                            class="btn btn-sm btn-dark-subtle me-1"
                            title="Mở xem thử trong tab mới"
                        >
                            ▶ Thử
                        </a>
                        <button
                            type="button"
                            class="btn btn-sm btn-outline-warning me-1 btn-edit-episode"
                            data-episode-id="${ep.id}"
                            title="Sửa tập phim"
                        >
                            ✏️
                        </button>
                        <button
                            type="button"
                            class="btn btn-sm btn-outline-danger btn-delete-episode"
                            data-episode-id="${ep.id}"
                            data-episode-number="${ep.episode_number}"
                            title="Xóa tập phim"
                        >
                            🗑️
                        </button>
                    </td>
                </tr>
            `;
        })
        .join('');

    tbody.querySelectorAll('.btn-edit-episode').forEach((btn) => {
        btn.addEventListener('click', () => {
            const epId = Number(btn.getAttribute('data-episode-id'));
            const ep = episodes.find((item) => Number(item.id) === epId);
            if (ep) fillEpisodeFormForEdit(ep);
        });
    });

    tbody.querySelectorAll('.btn-delete-episode').forEach((btn) => {
        btn.addEventListener('click', async () => {
            const epId = btn.getAttribute('data-episode-id');
            const epNum = btn.getAttribute('data-episode-number');
            if (!epId) return;

            if (!window.confirm(`Bạn có chắc chắn muốn xóa Tập ${epNum} khỏi phim "${activeEpisodesMovie.title}"?`)) {
                return;
            }

            btn.disabled = true;
            try {
                await adminApiRequest(`/admin/episodes/${epId}`, 'DELETE');
                showToast(`Đã xóa Tập ${epNum}`);
                await refreshActiveMovieEpisodes();
            } catch (error) {
                showToast(error.message || 'Xóa tập phim thất bại', 'error');
                btn.disabled = false;
            }
        });
    });
}

async function refreshActiveMovieEpisodes() {
    if (!activeEpisodesMovie?.slug) return;

    const tbody = document.getElementById('episodesTableBody');
    if (tbody) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" class="text-center py-4 text-secondary">
                    <div class="spinner-border spinner-border-sm text-danger me-2"></div>
                    Đang tải danh sách tập...
                </td>
            </tr>
        `;
    }

    try {
        const res = await adminApiRequest(
            `/movies/${encodeURIComponent(activeEpisodesMovie.slug)}`,
            'GET'
        );
        activeEpisodesMovie = res.data;
        renderEpisodesTable();
        resetEpisodeForm();
    } catch (error) {
        if (tbody) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="5" class="text-center py-4 text-danger">${escapeHtml(error.message)}</td>
                </tr>
            `;
        }
    }
}

async function openEpisodesModal(movieSlug) {
    activeEpisodesMovie = { slug: movieSlug, episodes: [] };

    const movieFromList = adminState.movies.items.find((m) => m.slug === movieSlug);
    const titleEl = document.getElementById('episodesModalLabel');
    const badgeEl = document.getElementById('episodesModalTypeBadge');

    if (titleEl) {
        titleEl.textContent = `🎞️ Tập phim — ${movieFromList?.title || movieSlug}`;
    }
    if (badgeEl && movieFromList) {
        const isSeries = movieFromList.type === 'series';
        badgeEl.className = `catalog-pill-green ${isSeries ? 'badge-type-series' : 'badge-type-single'}`;
        badgeEl.textContent = isSeries ? 'Phim bộ' : 'Phim lẻ';
    }

    if (!episodesModalInstance && window.bootstrap) {
        episodesModalInstance = new bootstrap.Modal(document.getElementById('episodesModal'));
    }
    episodesModalInstance?.show();

    await refreshActiveMovieEpisodes();
}

async function handleEpisodeFormSubmit(e) {
    e.preventDefault();
    hideEpisodeFormError();

    if (!activeEpisodesMovie?.id) {
        showEpisodeFormError('Không xác định được bộ phim hiện tại.');
        return;
    }

    const epId = document.getElementById('episodeFormId').value.trim();
    const episodeNumber = Number(document.getElementById('episodeFormNumber').value);
    const title = document.getElementById('episodeFormTitle').value.trim();
    const gdriveInput = document.getElementById('episodeFormDrive').value.trim();
    const backupInput = document.getElementById('episodeFormBackupDrive').value.trim();

    if (!episodeNumber || episodeNumber < 1 || !title || !gdriveInput) {
        showEpisodeFormError('Vui lòng nhập đầy đủ Số tập, Tên tập và Link/ID Google Drive.');
        return;
    }

    const btn = document.getElementById('btnSaveEpisode');
    const originalText = btn.textContent;
    btn.disabled = true;
    btn.textContent = '⏳ Đang tách ID & lấy thời lượng Drive...';

    try {
        if (epId) {
            await adminApiRequest(`/admin/episodes/${epId}`, 'PUT', {
                episode_number: episodeNumber,
                title,
                gdrive_url_or_id: gdriveInput,
                backup_gdrive_url_or_id: backupInput || null,
            });
            showToast(`Đã cập nhật Tập ${episodeNumber} thành công!`);
        } else {
            await adminApiRequest('/admin/episodes', 'POST', {
                movie_id: activeEpisodesMovie.id,
                episode_number: episodeNumber,
                title,
                gdrive_url_or_id: gdriveInput,
                backup_gdrive_url_or_id: backupInput || null,
            });
            showToast(`Đã thêm Tập ${episodeNumber} thành công!`);
        }

        await refreshActiveMovieEpisodes();
    } catch (error) {
        showEpisodeFormError(error.message || 'Không thể lưu tập phim');
    } finally {
        btn.disabled = false;
        btn.textContent = originalText;
    }
}

/**
 * Gắn sự kiện cho các nút hành động trên từng dòng phim
 */
function bindMovieRowActions() {
    document.querySelectorAll('.btn-edit-movie').forEach((btn) => {
        btn.addEventListener('click', () => {
            const movieId = btn.getAttribute('data-movie-id');
            if (movieId) openEditMovieModal(movieId);
        });
    });

    document.querySelectorAll('.btn-delete-movie').forEach((btn) => {
        btn.addEventListener('click', () => {
            const movieId = btn.getAttribute('data-movie-id');
            const movieTitle = btn.getAttribute('data-movie-title') || '';
            if (movieId) openDeleteMovieModal(movieId, movieTitle);
        });
    });

    document.querySelectorAll('.btn-manage-episodes').forEach((btn) => {
        btn.addEventListener('click', () => {
            const slug = btn.getAttribute('data-movie-slug');
            if (slug) openEpisodesModal(slug);
        });
    });
}

// ============================================================================
// QUẢN LÝ NGƯỜI DÙNG (USER MANAGEMENT)
// ============================================================================

async function loadAdminUsers() {
    const tbody = document.getElementById('adminUsersTableBody');
    const countText = document.getElementById('adminUsersCountText');
    if (!tbody) return;

    tbody.innerHTML = `
        <tr>
            <td colspan="5" class="text-center py-5 text-secondary">
                <div class="spinner-border spinner-border-sm text-danger me-2"></div>
                Đang tải danh sách người dùng...
            </td>
        </tr>
    `;

    const u = adminState.users;
    const params = new URLSearchParams();
    params.set('page', String(u.page));
    params.set('limit', String(u.limit));
    if (u.search) params.set('search', u.search);
    if (u.role) params.set('role', u.role);

    try {
        const res = await adminApiRequest(`/admin/users?${params.toString()}`, 'GET');
        const items = res.data?.items || [];
        const pagination = res.data?.pagination || { page: 1, total_items: 0, total_pages: 0 };

        u.items = items;
        u.totalItems = pagination.total_items;
        u.totalPages = pagination.total_pages;
        u.loaded = true;

        if (countText) {
            countText.textContent = `Tổng cộng ${Number(u.totalItems).toLocaleString('vi-VN')} tài khoản`;
        }

        if (items.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="5" class="text-center py-5 text-secondary">
                        Không tìm thấy tài khoản nào phù hợp.
                    </td>
                </tr>
            `;
            renderAdminUsersPagination();
            return;
        }

        const myId = Number(adminState.currentUser?.id || 0);

        tbody.innerHTML = items
            .map((user) => {
                const isSelf = Number(user.id) === myId;
                const isAdmin = user.role === 'admin';
                const avatar = escapeHtml(resolveAvatarUrl(user.avatar_url));
                const roleBadge = isAdmin
                    ? '<span class="badge bg-danger">Admin</span>'
                    : '<span class="badge bg-secondary">User</span>';
                const nextRole = isAdmin ? 'user' : 'admin';
                const toggleLabel = isAdmin ? '⬇ Hạ về User' : '⬆ Nâng Admin';

                return `
                    <tr>
                        <td>
                            <div class="d-flex align-items-center gap-2">
                                <img
                                    src="${avatar}"
                                    alt="${escapeHtml(user.username)}"
                                    class="comment-avatar"
                                    style="width: 34px; height: 34px;"
                                    onerror="this.src='${DEFAULT_AVATAR_SVG}'"
                                >
                                <div>
                                    <span class="fw-semibold text-white">${escapeHtml(user.username)}</span>
                                    ${isSelf ? '<span class="badge bg-warning text-dark ms-1">Bạn</span>' : ''}
                                </div>
                            </div>
                        </td>
                        <td class="text-secondary">${escapeHtml(user.email)}</td>
                        <td>${roleBadge}</td>
                        <td class="text-secondary small">${escapeHtml(user.created_at || '—')}</td>
                        <td class="text-end text-nowrap">
                            <button
                                type="button"
                                class="btn btn-sm btn-outline-warning me-1 btn-toggle-user-role"
                                data-user-id="${user.id}"
                                data-username="${escapeHtml(user.username)}"
                                data-next-role="${nextRole}"
                                ${isSelf ? 'disabled title="Không thể tự đổi quyền chính mình"' : ''}
                            >
                                ${toggleLabel}
                            </button>
                            <button
                                type="button"
                                class="btn btn-sm btn-outline-danger btn-delete-user"
                                data-user-id="${user.id}"
                                data-username="${escapeHtml(user.username)}"
                                ${isSelf ? 'disabled title="Không thể tự xóa chính mình"' : ''}
                            >
                                🗑️ Xóa
                            </button>
                        </td>
                    </tr>
                `;
            })
            .join('');

        tbody.querySelectorAll('.btn-toggle-user-role').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const userId = btn.getAttribute('data-user-id');
                const username = btn.getAttribute('data-username');
                const nextRole = btn.getAttribute('data-next-role');
                if (!userId || !nextRole) return;

                const actionText = nextRole === 'admin' ? 'nâng lên Admin' : 'hạ xuống User';
                if (!window.confirm(`Bạn có chắc chắn muốn ${actionText} cho tài khoản "${username}"?`)) {
                    return;
                }

                btn.disabled = true;
                try {
                    await adminApiRequest(`/admin/users/${userId}/role`, 'PUT', { role: nextRole });
                    showToast(`Đã cập nhật vai trò của "${username}" thành ${nextRole.toUpperCase()}`);
                    await loadAdminUsers();
                } catch (error) {
                    showToast(error.message || 'Không thể cập nhật vai trò', 'error');
                    btn.disabled = false;
                }
            });
        });

        tbody.querySelectorAll('.btn-delete-user').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const userId = btn.getAttribute('data-user-id');
                const username = btn.getAttribute('data-username');
                if (!userId) return;

                if (
                    !window.confirm(
                        `Xóa vĩnh viễn tài khoản "${username}"? (Toàn bộ bình luận, yêu thích và lịch sử xem của tài khoản này cũng sẽ bị xóa.)`
                    )
                ) {
                    return;
                }

                btn.disabled = true;
                try {
                    await adminApiRequest(`/admin/users/${userId}`, 'DELETE');
                    showToast(`Đã xóa tài khoản "${username}"`);
                    if (adminState.users.items.length <= 1 && adminState.users.page > 1) {
                        adminState.users.page--;
                    }
                    await Promise.all([loadAdminUsers(), loadDashboardStats()]);
                } catch (error) {
                    showToast(error.message || 'Xóa tài khoản thất bại', 'error');
                    btn.disabled = false;
                }
            });
        });

        renderAdminUsersPagination();
    } catch (error) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" class="text-center py-4 text-danger">${escapeHtml(error.message)}</td>
            </tr>
        `;
    }
}

function renderAdminUsersPagination() {
    const container = document.getElementById('adminUsersPagination');
    if (!container) return;

    const { page, totalPages } = adminState.users;
    if (totalPages <= 1) {
        container.innerHTML = '';
        return;
    }

    container.innerHTML = `
        <button
            type="button"
            class="catalog-page-circle"
            id="btnAdminUsersPrev"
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
                id="adminUsersPageInput"
                class="catalog-page-input"
                aria-label="Nhập số trang người dùng"
            >
            <span>/ ${totalPages}</span>
        </div>
        <button
            type="button"
            class="catalog-page-circle"
            id="btnAdminUsersNext"
            ${page >= totalPages ? 'disabled' : ''}
            aria-label="Trang sau"
        >&rsaquo;</button>
    `;

    const goToPage = (target) => {
        const clamped = Math.max(1, Math.min(totalPages, Number(target) || 1));
        if (clamped === adminState.users.page) return;
        adminState.users.page = clamped;
        loadAdminUsers();
    };

    document.getElementById('btnAdminUsersPrev')?.addEventListener('click', () => goToPage(page - 1));
    document.getElementById('btnAdminUsersNext')?.addEventListener('click', () => goToPage(page + 1));

    const input = document.getElementById('adminUsersPageInput');
    input?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            goToPage(input.value);
        }
    });
    input?.addEventListener('change', () => goToPage(input.value));
}

// ============================================================================
// QUẢN LÝ THỂ LOẠI & QUỐC GIA (CATEGORIES & COUNTRIES)
// ============================================================================

function resetCategoryForm() {
    document.getElementById('catFormAlert')?.classList.add('d-none');
    document.getElementById('categoryForm')?.reset();
    document.getElementById('catFormId').value = '';
    document.getElementById('catFormHeading').textContent = '+ Thêm thể loại mới';
    document.getElementById('btnSaveCategory').textContent = 'Lưu thể loại';
    document.getElementById('btnCancelEditCategory')?.classList.add('d-none');
}

function resetCountryForm() {
    document.getElementById('countryFormAlert')?.classList.add('d-none');
    document.getElementById('countryForm')?.reset();
    document.getElementById('countryFormId').value = '';
    document.getElementById('countryFormHeading').textContent = '+ Thêm quốc gia mới';
    document.getElementById('btnSaveCountry').textContent = 'Lưu quốc gia';
    document.getElementById('btnCancelEditCountry')?.classList.add('d-none');
}

async function loadAdminTaxonomies() {
    const catBody = document.getElementById('adminCategoriesTableBody');
    const countryBody = document.getElementById('adminCountriesTableBody');

    try {
        const [catRes, countryRes] = await Promise.all([
            adminApiRequest('/admin/categories', 'GET'),
            adminApiRequest('/admin/countries', 'GET'),
        ]);

        adminState.taxonomies.categories = Array.isArray(catRes.data) ? catRes.data : [];
        adminState.taxonomies.countries = Array.isArray(countryRes.data) ? countryRes.data : [];
        adminState.taxonomies.loaded = true;

        renderCategoriesTable();
        renderCountriesTable();
    } catch (error) {
        const errRow = `<tr><td colspan="5" class="text-center py-4 text-danger">${escapeHtml(error.message)}</td></tr>`;
        if (catBody) catBody.innerHTML = errRow;
        if (countryBody) countryBody.innerHTML = errRow;
    }
}

function renderCategoriesTable() {
    const tbody = document.getElementById('adminCategoriesTableBody');
    if (!tbody) return;

    const list = adminState.taxonomies.categories;
    if (list.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4 text-secondary">Chưa có thể loại nào.</td></tr>';
        return;
    }

    tbody.innerHTML = list
        .map(
            (cat) => `
                <tr>
                    <td class="text-secondary">#${cat.id}</td>
                    <td class="fw-semibold text-white">${escapeHtml(cat.name)}</td>
                    <td class="admin-slug-text">${escapeHtml(cat.slug)}</td>
                    <td><span class="badge bg-secondary">${cat.movie_count} phim</span></td>
                    <td class="text-end text-nowrap">
                        <button type="button" class="btn btn-sm btn-outline-warning me-1 btn-edit-cat" data-id="${cat.id}">
                            ✏️ Sửa
                        </button>
                        <button type="button" class="btn btn-sm btn-outline-danger btn-delete-cat" data-id="${cat.id}" data-name="${escapeHtml(cat.name)}">
                            🗑️ Xóa
                        </button>
                    </td>
                </tr>
            `
        )
        .join('');

    tbody.querySelectorAll('.btn-edit-cat').forEach((btn) => {
        btn.addEventListener('click', () => {
            const cat = list.find((c) => Number(c.id) === Number(btn.getAttribute('data-id')));
            if (!cat) return;
            document.getElementById('catFormAlert')?.classList.add('d-none');
            document.getElementById('catFormId').value = String(cat.id);
            document.getElementById('catFormName').value = cat.name;
            document.getElementById('catFormSlug').value = cat.slug;
            document.getElementById('catFormHeading').textContent = `✏️ Sửa thể loại: ${cat.name}`;
            document.getElementById('btnSaveCategory').textContent = 'Cập nhật';
            document.getElementById('btnCancelEditCategory')?.classList.remove('d-none');
            document.getElementById('catFormName')?.focus();
        });
    });

    tbody.querySelectorAll('.btn-delete-cat').forEach((btn) => {
        btn.addEventListener('click', async () => {
            const id = btn.getAttribute('data-id');
            const name = btn.getAttribute('data-name');
            if (!id || !window.confirm(`Bạn có chắc chắn muốn xóa thể loại "${name}"?`)) return;

            btn.disabled = true;
            try {
                await adminApiRequest(`/admin/categories/${id}`, 'DELETE');
                showToast(`Đã xóa thể loại "${name}"`);
                await Promise.all([loadAdminTaxonomies(), loadAdminFilters()]);
            } catch (error) {
                showToast(error.message || 'Không thể xóa thể loại', 'error');
                btn.disabled = false;
            }
        });
    });
}

function renderCountriesTable() {
    const tbody = document.getElementById('adminCountriesTableBody');
    if (!tbody) return;

    const list = adminState.taxonomies.countries;
    if (list.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4 text-secondary">Chưa có quốc gia nào.</td></tr>';
        return;
    }

    tbody.innerHTML = list
        .map(
            (co) => `
                <tr>
                    <td class="text-secondary">#${co.id}</td>
                    <td class="fw-semibold text-white">${escapeHtml(co.name)}</td>
                    <td class="admin-slug-text">${escapeHtml(co.slug)}</td>
                    <td><span class="badge bg-secondary">${co.movie_count} phim</span></td>
                    <td class="text-end text-nowrap">
                        <button type="button" class="btn btn-sm btn-outline-warning me-1 btn-edit-country" data-id="${co.id}">
                            ✏️ Sửa
                        </button>
                        <button type="button" class="btn btn-sm btn-outline-danger btn-delete-country" data-id="${co.id}" data-name="${escapeHtml(co.name)}">
                            🗑️ Xóa
                        </button>
                    </td>
                </tr>
            `
        )
        .join('');

    tbody.querySelectorAll('.btn-edit-country').forEach((btn) => {
        btn.addEventListener('click', () => {
            const co = list.find((c) => Number(c.id) === Number(btn.getAttribute('data-id')));
            if (!co) return;
            document.getElementById('countryFormAlert')?.classList.add('d-none');
            document.getElementById('countryFormId').value = String(co.id);
            document.getElementById('countryFormName').value = co.name;
            document.getElementById('countryFormSlug').value = co.slug;
            document.getElementById('countryFormHeading').textContent = `✏️ Sửa quốc gia: ${co.name}`;
            document.getElementById('btnSaveCountry').textContent = 'Cập nhật';
            document.getElementById('btnCancelEditCountry')?.classList.remove('d-none');
            document.getElementById('countryFormName')?.focus();
        });
    });

    tbody.querySelectorAll('.btn-delete-country').forEach((btn) => {
        btn.addEventListener('click', async () => {
            const id = btn.getAttribute('data-id');
            const name = btn.getAttribute('data-name');
            if (!id || !window.confirm(`Bạn có chắc chắn muốn xóa quốc gia "${name}"?`)) return;

            btn.disabled = true;
            try {
                await adminApiRequest(`/admin/countries/${id}`, 'DELETE');
                showToast(`Đã xóa quốc gia "${name}"`);
                await Promise.all([loadAdminTaxonomies(), loadAdminFilters()]);
            } catch (error) {
                showToast(error.message || 'Không thể xóa quốc gia', 'error');
                btn.disabled = false;
            }
        });
    });
}

async function handleCategoryFormSubmit(e) {
    e.preventDefault();
    const alertEl = document.getElementById('catFormAlert');
    alertEl?.classList.add('d-none');

    const id = document.getElementById('catFormId').value.trim();
    const name = document.getElementById('catFormName').value.trim();
    const slug = document.getElementById('catFormSlug').value.trim();

    if (!name) {
        if (alertEl) {
            alertEl.textContent = 'Vui lòng nhập tên thể loại.';
            alertEl.classList.remove('d-none');
        }
        return;
    }

    const btn = document.getElementById('btnSaveCategory');
    btn.disabled = true;
    try {
        const payload = slug ? { name, slug } : { name };
        if (id) {
            await adminApiRequest(`/admin/categories/${id}`, 'PUT', payload);
            showToast('Cập nhật thể loại thành công!');
        } else {
            await adminApiRequest('/admin/categories', 'POST', payload);
            showToast('Thêm thể loại mới thành công!');
        }
        resetCategoryForm();
        await Promise.all([loadAdminTaxonomies(), loadAdminFilters(), loadAdminMovies()]);
    } catch (error) {
        if (alertEl) {
            alertEl.textContent = error.message || 'Không thể lưu thể loại';
            alertEl.classList.remove('d-none');
        }
    } finally {
        btn.disabled = false;
    }
}

async function handleCountryFormSubmit(e) {
    e.preventDefault();
    const alertEl = document.getElementById('countryFormAlert');
    alertEl?.classList.add('d-none');

    const id = document.getElementById('countryFormId').value.trim();
    const name = document.getElementById('countryFormName').value.trim();
    const slug = document.getElementById('countryFormSlug').value.trim();

    if (!name) {
        if (alertEl) {
            alertEl.textContent = 'Vui lòng nhập tên quốc gia.';
            alertEl.classList.remove('d-none');
        }
        return;
    }

    const btn = document.getElementById('btnSaveCountry');
    btn.disabled = true;
    try {
        const payload = slug ? { name, slug } : { name };
        if (id) {
            await adminApiRequest(`/admin/countries/${id}`, 'PUT', payload);
            showToast('Cập nhật quốc gia & đồng bộ phim thành công!');
        } else {
            await adminApiRequest('/admin/countries', 'POST', payload);
            showToast('Thêm quốc gia mới thành công!');
        }
        resetCountryForm();
        await Promise.all([loadAdminTaxonomies(), loadAdminFilters(), loadAdminMovies()]);
    } catch (error) {
        if (alertEl) {
            alertEl.textContent = error.message || 'Không thể lưu quốc gia';
            alertEl.classList.remove('d-none');
        }
    } finally {
        btn.disabled = false;
    }
}

// ============================================================================
// KIỂM DUYỆT BÌNH LUẬN (COMMENT MODERATION)
// ============================================================================

async function loadAdminComments() {
    const tbody = document.getElementById('adminCommentsTableBody');
    const countText = document.getElementById('adminCommentsCountText');
    if (!tbody) return;

    tbody.innerHTML = `
        <tr>
            <td colspan="5" class="text-center py-5 text-secondary">
                <div class="spinner-border spinner-border-sm text-danger me-2"></div>
                Đang tải danh sách bình luận...
            </td>
        </tr>
    `;

    const c = adminState.comments;
    const params = new URLSearchParams();
    params.set('page', String(c.page));
    params.set('limit', String(c.limit));
    if (c.search) params.set('search', c.search);

    try {
        const res = await adminApiRequest(`/admin/comments?${params.toString()}`, 'GET');
        const items = res.data?.items || [];
        const pagination = res.data?.pagination || { page: 1, total_items: 0, total_pages: 0 };

        c.items = items;
        c.totalItems = pagination.total_items;
        c.totalPages = pagination.total_pages;
        c.loaded = true;

        if (countText) {
            countText.textContent = `Tổng cộng ${Number(c.totalItems).toLocaleString('vi-VN')} bình luận`;
        }

        if (items.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="5" class="text-center py-5 text-secondary">
                        Chưa có bình luận nào phù hợp.
                    </td>
                </tr>
            `;
            renderAdminCommentsPagination();
            return;
        }

        tbody.innerHTML = items
            .map((item) => {
                const avatar = escapeHtml(resolveAvatarUrl(item.avatar_url));
                const detailUrl = `../movie.html?slug=${encodeURIComponent(item.movie_slug)}`;
                const spoilerBadge = Number(item.is_spoiler) === 1
                    ? `<span class="badge bg-warning text-dark me-1" style="font-size: 0.68rem;">⚠ Spoiler</span>`
                    : '';
                const gifBadge = item.gif_url
                    ? `<div class="mt-1"><a href="${escapeHtml(item.gif_url)}" target="_blank" rel="noopener" class="d-inline-block"><img src="${escapeHtml(item.gif_url)}" alt="GIF" style="max-width: 110px; max-height: 70px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.14);" loading="lazy"></a><span class="badge bg-info text-dark ms-1 align-top" style="font-size: 0.65rem;">GIF</span></div>`
                    : '';

                return `
                    <tr>
                        <td>
                            <div class="d-flex align-items-center gap-2">
                                <img
                                    src="${avatar}"
                                    alt="${escapeHtml(item.username)}"
                                    class="comment-avatar"
                                    style="width: 32px; height: 32px;"
                                    onerror="this.src='${DEFAULT_AVATAR_SVG}'"
                                >
                                <span class="fw-semibold text-white small">${escapeHtml(item.username)}</span>
                            </div>
                        </td>
                        <td>
                            <a href="${detailUrl}" target="_blank" rel="noopener" class="text-warning text-decoration-none small fw-medium">
                                ${escapeHtml(item.movie_title)} ↗
                            </a>
                        </td>
                        <td class="small text-light" style="max-width: 420px; white-space: pre-line;">
                            ${spoilerBadge}${escapeHtml(item.content || '')}${gifBadge}
                        </td>
                        <td class="small text-secondary text-nowrap">${escapeHtml(item.created_at || '—')}</td>
                        <td class="text-end text-nowrap">
                            <button
                                type="button"
                                class="btn btn-sm btn-outline-danger btn-delete-comment"
                                data-comment-id="${item.id}"
                                data-username="${escapeHtml(item.username)}"
                            >
                                🗑️ Xóa
                            </button>
                        </td>
                    </tr>
                `;
            })
            .join('');

        tbody.querySelectorAll('.btn-delete-comment').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const id = btn.getAttribute('data-comment-id');
                const username = btn.getAttribute('data-username');
                if (!id || !window.confirm(`Xóa bình luận của "${username}"?`)) return;

                btn.disabled = true;
                try {
                    await adminApiRequest(`/admin/comments/${id}`, 'DELETE');
                    showToast('Đã xóa bình luận thành công!');
                    if (adminState.comments.items.length <= 1 && adminState.comments.page > 1) {
                        adminState.comments.page--;
                    }
                    await loadAdminComments();
                } catch (error) {
                    showToast(error.message || 'Xóa bình luận thất bại', 'error');
                    btn.disabled = false;
                }
            });
        });

        renderAdminCommentsPagination();
    } catch (error) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" class="text-center py-4 text-danger">${escapeHtml(error.message)}</td>
            </tr>
        `;
    }
}

function renderAdminCommentsPagination() {
    const container = document.getElementById('adminCommentsPagination');
    if (!container) return;

    const { page, totalPages } = adminState.comments;
    if (totalPages <= 1) {
        container.innerHTML = '';
        return;
    }

    container.innerHTML = `
        <button
            type="button"
            class="catalog-page-circle"
            id="btnAdminCommentsPrev"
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
                id="adminCommentsPageInput"
                class="catalog-page-input"
                aria-label="Nhập số trang bình luận"
            >
            <span>/ ${totalPages}</span>
        </div>
        <button
            type="button"
            class="catalog-page-circle"
            id="btnAdminCommentsNext"
            ${page >= totalPages ? 'disabled' : ''}
            aria-label="Trang sau"
        >&rsaquo;</button>
    `;

    const goToPage = (target) => {
        const clamped = Math.max(1, Math.min(totalPages, Number(target) || 1));
        if (clamped === adminState.comments.page) return;
        adminState.comments.page = clamped;
        loadAdminComments();
    };

    document.getElementById('btnAdminCommentsPrev')?.addEventListener('click', () => goToPage(page - 1));
    document.getElementById('btnAdminCommentsNext')?.addEventListener('click', () => goToPage(page + 1));

    const input = document.getElementById('adminCommentsPageInput');
    input?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            goToPage(input.value);
        }
    });
    input?.addEventListener('change', () => goToPage(input.value));
}

/**
 * Điều hướng chuyển mục trên Sidebar
 */
function switchAdminSection(sectionName) {
    adminState.activeSection = sectionName;

    const titleMap = {
        movies: 'Quản lý phim',
        taxonomies: 'Thể loại & Quốc gia',
        topics: 'Quản lý Chủ đề',
        actors: 'Quản lý Diễn viên',
        users: 'Quản lý người dùng',
        comments: 'Kiểm duyệt bình luận',
        reports: 'Hộp thư báo lỗi phát phim',
    };

    const topbarTitle = document.getElementById('adminTopbarTitle');
    if (topbarTitle) {
        topbarTitle.textContent = titleMap[sectionName] || 'Quản trị Admin';
    }

    document.querySelectorAll('.admin-nav-btn[data-admin-section]').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-admin-section') === sectionName);
    });

    document.querySelectorAll('.admin-section').forEach((sec) => {
        sec.classList.toggle('d-none', sec.id !== `section-${sectionName}`);
    });

    if (sectionName === 'users' && !adminState.users.loaded) {
        loadAdminUsers();
    }
    if (sectionName === 'taxonomies' && !adminState.taxonomies.loaded) {
        loadAdminTaxonomies();
    }
    if (sectionName === 'topics' && !adminState.topics.loaded) {
        loadAdminTopics();
    }
    if (sectionName === 'actors' && !adminState.actors.loaded) {
        loadAdminActors();
    }
    if (sectionName === 'comments' && !adminState.comments.loaded) {
        loadAdminComments();
    }
    if (sectionName === 'reports') {
        loadAdminReports();
    }

    closeMobileSidebar();
}

function openMobileSidebar() {
    document.getElementById('adminSidebar')?.classList.add('open');
    document.getElementById('adminSidebarBackdrop')?.classList.add('show');
}

function closeMobileSidebar() {
    document.getElementById('adminSidebar')?.classList.remove('open');
    document.getElementById('adminSidebarBackdrop')?.classList.remove('show');
}

function bindAdminEvents() {
    // Sidebar navigation
    document.querySelectorAll('.admin-nav-btn[data-admin-section]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const sec = btn.getAttribute('data-admin-section');
            if (sec) switchAdminSection(sec);
        });
    });

    // Mobile sidebar drawer
    document.getElementById('btnOpenSidebar')?.addEventListener('click', openMobileSidebar);
    document.getElementById('btnCloseSidebar')?.addEventListener('click', closeMobileSidebar);
    document.getElementById('adminSidebarBackdrop')?.addEventListener('click', closeMobileSidebar);

    // Đăng xuất
    document.getElementById('btnAdminLogout')?.addEventListener('click', () => {
        clearAuthSession();
        window.location.href = '../index.html';
    });

    // Nút Thêm phim mới & Modal CRUD Phim / Tập phim
    document.getElementById('btnAddMovie')?.addEventListener('click', openCreateMovieModal);
    document.getElementById('movieForm')?.addEventListener('submit', handleMovieFormSubmit);
    document.getElementById('btnConfirmDeleteMovie')?.addEventListener('click', confirmDeleteMovie);
    document.getElementById('episodeForm')?.addEventListener('submit', handleEpisodeFormSubmit);
    document.getElementById('btnCancelEditEpisode')?.addEventListener('click', resetEpisodeForm);
    document.getElementById('categoryForm')?.addEventListener('submit', handleCategoryFormSubmit);
    document.getElementById('btnCancelEditCategory')?.addEventListener('click', resetCategoryForm);
    document.getElementById('countryForm')?.addEventListener('submit', handleCountryFormSubmit);
    document.getElementById('btnCancelEditCountry')?.addEventListener('click', resetCountryForm);

    document.getElementById('movieFormPoster')?.addEventListener('input', (e) => {
        updateImagePreview('moviePosterPreviewBox', e.target.value);
    });
    document.getElementById('movieFormBackdrop')?.addEventListener('input', (e) => {
        updateImagePreview('movieBackdropPreviewBox', e.target.value);
    });

    // Tìm kiếm & lọc Người dùng
    const userSearchInput = document.getElementById('adminUserSearch');
    userSearchInput?.addEventListener('input', () => {
        clearTimeout(adminUserSearchTimer);
        adminUserSearchTimer = setTimeout(() => {
            adminState.users.search = userSearchInput.value.trim();
            adminState.users.page = 1;
            loadAdminUsers();
        }, 400);
    });

    document.getElementById('adminFilterUserRole')?.addEventListener('change', (e) => {
        adminState.users.role = e.target.value || '';
        adminState.users.page = 1;
        loadAdminUsers();
    });

    document.getElementById('btnAdminResetUserFilters')?.addEventListener('click', () => {
        adminState.users.search = '';
        adminState.users.role = '';
        adminState.users.page = 1;
        if (userSearchInput) userSearchInput.value = '';
        const roleSel = document.getElementById('adminFilterUserRole');
        if (roleSel) roleSel.value = '';
        loadAdminUsers();
    });

    // Tìm kiếm bình luận debounce 400ms
    const commentSearchInput = document.getElementById('adminCommentSearch');
    commentSearchInput?.addEventListener('input', () => {
        clearTimeout(adminCommentSearchTimer);
        adminCommentSearchTimer = setTimeout(() => {
            adminState.comments.search = commentSearchInput.value.trim();
            adminState.comments.page = 1;
            loadAdminComments();
        }, 400);
    });

    document.getElementById('btnAdminResetCommentSearch')?.addEventListener('click', () => {
        adminState.comments.search = '';
        adminState.comments.page = 1;
        if (commentSearchInput) commentSearchInput.value = '';
        loadAdminComments();
    });

    // Tìm kiếm phim debounce 400ms
    const searchInput = document.getElementById('adminMovieSearch');
    searchInput?.addEventListener('input', () => {
        clearTimeout(adminSearchTimer);
        adminSearchTimer = setTimeout(() => {
            adminState.movies.search = searchInput.value.trim();
            adminState.movies.page = 1;
            loadAdminMovies();
        }, 400);
    });

    // Bộ lọc Thể loại / Quốc gia / Loại phim
    document.getElementById('adminFilterCategory')?.addEventListener('change', (e) => {
        adminState.movies.category = e.target.value || '';
        adminState.movies.page = 1;
        loadAdminMovies();
    });

    document.getElementById('adminFilterCountry')?.addEventListener('change', (e) => {
        adminState.movies.country = e.target.value || '';
        adminState.movies.page = 1;
        loadAdminMovies();
    });

    document.getElementById('adminFilterType')?.addEventListener('change', (e) => {
        adminState.movies.type = e.target.value || '';
        adminState.movies.page = 1;
        loadAdminMovies();
    });

    document.getElementById('adminFilterStatus')?.addEventListener('change', (e) => {
        adminState.movies.status = e.target.value || '';
        adminState.movies.page = 1;
        loadAdminMovies();
    });

    document.getElementById('adminFilterLanguage')?.addEventListener('change', (e) => {
        adminState.movies.language = e.target.value || '';
        adminState.movies.page = 1;
        loadAdminMovies();
    });

    const btnFilterFeatured = document.getElementById('btnAdminFilterFeatured');
    btnFilterFeatured?.addEventListener('click', () => {
        adminState.movies.featured = !adminState.movies.featured;
        btnFilterFeatured.classList.toggle('btn-warning', adminState.movies.featured);
        btnFilterFeatured.classList.toggle('text-dark', adminState.movies.featured);
        btnFilterFeatured.classList.toggle('btn-dark-subtle', !adminState.movies.featured);
        adminState.movies.page = 1;
        loadAdminMovies();
    });

    // Đặt lại bộ lọc
    document.getElementById('btnAdminResetFilters')?.addEventListener('click', () => {
        adminState.movies.search = '';
        adminState.movies.category = '';
        adminState.movies.country = '';
        adminState.movies.type = '';
        adminState.movies.status = '';
        adminState.movies.language = '';
        adminState.movies.featured = false;
        adminState.movies.page = 1;

        if (searchInput) searchInput.value = '';
        ['adminFilterCategory', 'adminFilterCountry', 'adminFilterType', 'adminFilterStatus', 'adminFilterLanguage'].forEach((id) => {
            const el = document.getElementById(id);
            if (el) el.value = '';
        });
        if (btnFilterFeatured) {
            btnFilterFeatured.classList.remove('btn-warning', 'text-dark');
            btnFilterFeatured.classList.add('btn-dark-subtle');
        }

        loadAdminMovies();
    });

    // Sự kiện Quản lý Chủ đề (ADM-02)
    bindTopicEvents();

    // Sự kiện Quản lý Diễn viên (ADM-03)
    bindActorEvents();
}

// ============================================================================
// ADM-02: QUẢN LÝ CHỦ ĐỀ (CRUD TOPICS)
// ============================================================================

function updateTopicLivePreview() {
    const name = document.getElementById('topicFormName')?.value.trim() || 'Tên chủ đề';
    const grad = document.getElementById('topicFormGradient')?.value.trim() || 'linear-gradient(150deg, #b9366f 0%, #9b275a 100%)';
    const box = document.getElementById('topicCardLivePreview');
    const titleEl = document.getElementById('topicPreviewTitle');
    if (box) box.style.background = grad;
    if (titleEl) titleEl.textContent = name;
}

function resetTopicForm() {
    document.getElementById('topicForm')?.reset();
    document.getElementById('topicFormId').value = '';
    document.getElementById('topicFormSort').value = String(adminState.topics.items.length + 1);
    document.getElementById('topicFormActive').checked = true;
    document.getElementById('topicFormGradient').value = 'linear-gradient(150deg, #b9366f 0%, #9b275a 100%)';
    document.getElementById('topicFormHeading').textContent = '+ Thêm chủ đề mới';
    document.getElementById('btnSaveTopic').textContent = 'Lưu chủ đề';
    document.getElementById('btnCancelEditTopic')?.classList.add('d-none');
    document.getElementById('topicFormAlert')?.classList.add('d-none');
    updateTopicLivePreview();
}

async function loadAdminTopics() {
    const tbody = document.getElementById('adminTopicsTableBody');
    try {
        const res = await adminApiRequest('/admin/topics', 'GET');
        const items = Array.isArray(res.data) ? res.data : [];
        adminState.topics.items = items;
        adminState.topics.loaded = true;

        if (!tbody) return;
        if (items.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-secondary">Chưa có chủ đề nào.</td></tr>';
            return;
        }

        tbody.innerHTML = items
            .map(
                (t) => `
                    <tr>
                        <td class="fw-bold text-warning">#${t.sort_order}</td>
                        <td>
                            <div class="admin-topic-preview-card" style="background:${escapeHtml(t.bg_gradient)};min-height:52px;padding:0.45rem 0.75rem;">
                                <div class="fw-bold small">${escapeHtml(t.name)}</div>
                            </div>
                        </td>
                        <td><span class="admin-slug-text">${escapeHtml(t.slug)}</span></td>
                        <td><span class="badge bg-secondary bg-opacity-50">${t.movie_count} phim</span></td>
                        <td>
                            <span class="badge ${t.is_active ? 'bg-success' : 'bg-secondary'}">
                                ${t.is_active ? 'Đang bật' : 'Đang ẩn'}
                            </span>
                        </td>
                        <td class="text-end text-nowrap">
                            <button type="button" class="btn btn-sm btn-outline-warning me-1 btn-edit-topic" data-id="${t.id}">✏️ Sửa</button>
                            <button type="button" class="btn btn-sm btn-outline-danger btn-delete-topic" data-id="${t.id}" data-name="${escapeHtml(t.name)}">🗑️</button>
                        </td>
                    </tr>
                `
            )
            .join('');

        tbody.querySelectorAll('.btn-edit-topic').forEach((btn) => {
            btn.addEventListener('click', () => {
                const t = adminState.topics.items.find((x) => Number(x.id) === Number(btn.getAttribute('data-id')));
                if (!t) return;
                document.getElementById('topicFormId').value = String(t.id);
                document.getElementById('topicFormName').value = t.name;
                document.getElementById('topicFormSlug').value = t.slug;
                document.getElementById('topicFormSort').value = String(t.sort_order);
                document.getElementById('topicFormActive').checked = Number(t.is_active) === 1;
                document.getElementById('topicFormGradient').value = t.bg_gradient;
                document.getElementById('topicFormHeading').textContent = `Chỉnh sửa chủ đề: ${t.name}`;
                document.getElementById('btnSaveTopic').textContent = 'Cập nhật';
                document.getElementById('btnCancelEditTopic')?.classList.remove('d-none');
                updateTopicLivePreview();
                document.getElementById('topicFormName')?.focus();
            });
        });

        tbody.querySelectorAll('.btn-delete-topic').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const id = btn.getAttribute('data-id');
                const name = btn.getAttribute('data-name');
                if (!confirm(`Xóa chủ đề "${name}"?`)) return;
                try {
                    await adminApiRequest(`/admin/topics/${id}`, 'DELETE');
                    showToast('Đã xóa chủ đề thành công');
                    loadAdminTopics();
                } catch (err) {
                    showToast(err.message || 'Không thể xóa chủ đề', 'error');
                }
            });
        });
    } catch (err) {
        if (tbody) {
            tbody.innerHTML = `<tr><td colspan="6" class="text-center py-4 text-danger">${escapeHtml(err.message)}</td></tr>`;
        }
    }
}

function bindTopicEvents() {
    document.getElementById('topicFormName')?.addEventListener('input', updateTopicLivePreview);
    document.getElementById('topicFormGradient')?.addEventListener('input', updateTopicLivePreview);
    document.getElementById('btnCancelEditTopic')?.addEventListener('click', resetTopicForm);

    document.querySelectorAll('#topicColorPresets .admin-color-swatch').forEach((swatch) => {
        swatch.addEventListener('click', () => {
            const grad = swatch.getAttribute('data-gradient');
            if (grad) {
                document.getElementById('topicFormGradient').value = grad;
                updateTopicLivePreview();
            }
        });
    });

    document.getElementById('topicForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const alertEl = document.getElementById('topicFormAlert');
        alertEl?.classList.add('d-none');

        const id = document.getElementById('topicFormId').value.trim();
        const name = document.getElementById('topicFormName').value.trim();
        const slug = document.getElementById('topicFormSlug').value.trim();
        const sortOrder = Number(document.getElementById('topicFormSort').value || 0);
        const isActive = document.getElementById('topicFormActive').checked ? 1 : 0;
        const bgGradient = document.getElementById('topicFormGradient').value.trim();

        if (!name) {
            if (alertEl) {
                alertEl.textContent = 'Vui lòng nhập tên chủ đề.';
                alertEl.classList.remove('d-none');
            }
            return;
        }

        const payload = { name, sort_order: sortOrder, is_active: isActive, bg_gradient: bgGradient };
        if (slug) payload.slug = slug;

        try {
            if (id) {
                await adminApiRequest(`/admin/topics/${id}`, 'PUT', payload);
                showToast('Cập nhật chủ đề thành công!');
            } else {
                await adminApiRequest('/admin/topics', 'POST', payload);
                showToast('Thêm chủ đề mới thành công!');
            }
            resetTopicForm();
            loadAdminTopics();
        } catch (err) {
            if (alertEl) {
                alertEl.textContent = err.message || 'Không thể lưu chủ đề';
                alertEl.classList.remove('d-none');
            }
        }
    });
}

// ============================================================================
// ADM-03: QUẢN LÝ DIỄN VIÊN (CRUD ACTORS)
// ============================================================================

let adminActorSearchTimer = null;

function resetActorForm() {
    document.getElementById('actorForm')?.reset();
    document.getElementById('actorFormId').value = '';
    document.getElementById('actorFormHeading').textContent = '+ Thêm diễn viên mới';
    document.getElementById('btnSaveActor').textContent = 'Lưu diễn viên';
    document.getElementById('btnCancelEditActor')?.classList.add('d-none');
    document.getElementById('actorFormAlert')?.classList.add('d-none');
}

async function loadAdminActors() {
    const tbody = document.getElementById('adminActorsTableBody');
    const countText = document.getElementById('adminActorsCountText');
    const params = new URLSearchParams({ limit: '100' });
    if (adminState.actors.search) params.set('search', adminState.actors.search);

    try {
        const res = await adminApiRequest(`/admin/actors?${params.toString()}`, 'GET');
        const items = Array.isArray(res.data?.items) ? res.data.items : [];
        const total = res.data?.pagination?.total_items ?? items.length;
        adminState.actors.items = items;
        adminState.actors.loaded = true;

        if (countText) {
            countText.textContent = `Tổng cộng ${Number(total).toLocaleString('vi-VN')} diễn viên`;
        }
        if (!tbody) return;
        if (items.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4 text-secondary">Không tìm thấy diễn viên nào.</td></tr>';
            return;
        }

        tbody.innerHTML = items
            .map((a) => {
                const initial = escapeHtml((a.name || 'A').charAt(0).toUpperCase());
                const avatarHtml = a.avatar_url
                    ? `<img src="${escapeHtml(a.avatar_url)}" alt="${escapeHtml(a.name)}" class="admin-actor-avatar">`
                    : `<span class="admin-actor-avatar">${initial}</span>`;
                return `
                    <tr>
                        <td>${avatarHtml}</td>
                        <td class="fw-semibold text-white">${escapeHtml(a.name)}</td>
                        <td><span class="admin-slug-text">${escapeHtml(a.slug)}</span></td>
                        <td><span class="badge bg-secondary bg-opacity-50">${a.movie_count} phim</span></td>
                        <td class="text-end text-nowrap">
                            <button type="button" class="btn btn-sm btn-outline-warning me-1 btn-edit-actor" data-id="${a.id}">✏️ Sửa</button>
                            <button type="button" class="btn btn-sm btn-outline-danger btn-delete-actor" data-id="${a.id}" data-name="${escapeHtml(a.name)}">🗑️</button>
                        </td>
                    </tr>
                `;
            })
            .join('');

        tbody.querySelectorAll('.btn-edit-actor').forEach((btn) => {
            btn.addEventListener('click', () => {
                const a = adminState.actors.items.find((x) => Number(x.id) === Number(btn.getAttribute('data-id')));
                if (!a) return;
                document.getElementById('actorFormId').value = String(a.id);
                document.getElementById('actorFormName').value = a.name;
                document.getElementById('actorFormSlug').value = a.slug;
                document.getElementById('actorFormAvatar').value = a.avatar_url || '';
                document.getElementById('actorFormHeading').textContent = `Chỉnh sửa diễn viên: ${a.name}`;
                document.getElementById('btnSaveActor').textContent = 'Cập nhật';
                document.getElementById('btnCancelEditActor')?.classList.remove('d-none');
                document.getElementById('actorFormName')?.focus();
            });
        });

        tbody.querySelectorAll('.btn-delete-actor').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const id = btn.getAttribute('data-id');
                const name = btn.getAttribute('data-name');
                if (!confirm(`Xóa diễn viên "${name}"?`)) return;
                try {
                    await adminApiRequest(`/admin/actors/${id}`, 'DELETE');
                    showToast('Đã xóa diễn viên thành công');
                    loadAdminActors();
                } catch (err) {
                    showToast(err.message || 'Không thể xóa diễn viên', 'error');
                }
            });
        });
    } catch (err) {
        if (tbody) {
            tbody.innerHTML = `<tr><td colspan="5" class="text-center py-4 text-danger">${escapeHtml(err.message)}</td></tr>`;
        }
    }
}

function bindActorEvents() {
    document.getElementById('btnCancelEditActor')?.addEventListener('click', resetActorForm);

    const searchInput = document.getElementById('adminActorSearch');
    searchInput?.addEventListener('input', () => {
        clearTimeout(adminActorSearchTimer);
        adminActorSearchTimer = setTimeout(() => {
            adminState.actors.search = searchInput.value.trim();
            loadAdminActors();
        }, 350);
    });

    document.getElementById('btnAdminResetActorSearch')?.addEventListener('click', () => {
        adminState.actors.search = '';
        if (searchInput) searchInput.value = '';
        loadAdminActors();
    });

    document.getElementById('actorForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const alertEl = document.getElementById('actorFormAlert');
        alertEl?.classList.add('d-none');

        const id = document.getElementById('actorFormId').value.trim();
        const name = document.getElementById('actorFormName').value.trim();
        const slug = document.getElementById('actorFormSlug').value.trim();
        const avatarUrl = document.getElementById('actorFormAvatar').value.trim();

        if (!name) {
            if (alertEl) {
                alertEl.textContent = 'Vui lòng nhập tên diễn viên.';
                alertEl.classList.remove('d-none');
            }
            return;
        }

        const payload = { name, avatar_url: avatarUrl || null };
        if (slug) payload.slug = slug;

        try {
            if (id) {
                await adminApiRequest(`/admin/actors/${id}`, 'PUT', payload);
                showToast('Cập nhật diễn viên thành công!');
            } else {
                await adminApiRequest('/admin/actors', 'POST', payload);
                showToast('Thêm diễn viên thành công!');
            }
            resetActorForm();
            loadAdminActors();
        } catch (err) {
            if (alertEl) {
                alertEl.textContent = err.message || 'Không thể lưu diễn viên';
                alertEl.classList.remove('d-none');
            }
        }
    });
}

function updateReportsPendingBadge(count) {
    adminState.reports.pendingCount = Number(count || 0);
    const badge = document.getElementById('adminReportsPendingBadge');
    if (!badge) return;
    if (adminState.reports.pendingCount > 0) {
        badge.textContent = String(adminState.reports.pendingCount);
        badge.classList.remove('d-none');
    } else {
        badge.classList.add('d-none');
    }
}

async function loadAdminReports() {
    const tbody = document.getElementById('adminReportsTableBody');
    const countText = document.getElementById('adminReportsCountText');
    if (!tbody) return;

    tbody.innerHTML = `<tr><td colspan="6" class="text-center py-5 text-secondary"><div class="spinner-border spinner-border-sm text-warning me-2"></div>Đang tải báo lỗi...</td></tr>`;
    try {
        const st = adminState.reports.status || 'all';
        const res = await adminApiRequest(`/admin/reports?status=${encodeURIComponent(st)}&limit=50`, 'GET');
        const items = res.data?.items || [];
        const pending = res.data?.pending_count || 0;
        adminState.reports.items = items;
        adminState.reports.loaded = true;
        updateReportsPendingBadge(pending);

        if (countText) {
            countText.textContent = `Tổng ${items.length} báo lỗi • ${pending} chờ xử lý`;
        }

        if (items.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" class="text-center py-5 text-secondary">Không có báo lỗi phát phim nào.</td></tr>`;
            return;
        }

        tbody.innerHTML = items
            .map((r) => {
                const isPending = r.status === 'pending';
                const statusBadge = isPending
                    ? `<span class="badge bg-warning text-dark">Chờ xử lý</span>`
                    : `<span class="badge bg-success">Đã xử lý</span>`;
                const watchUrl = `../watch.html?slug=${encodeURIComponent(r.movie_slug)}&ep=${r.episode_number}`;
                const nextStatus = isPending ? 'resolved' : 'pending';
                const toggleLbl = isPending ? '✓ Đã xong' : 'Mở lại';
                const toggleCls = isPending ? 'btn-outline-success' : 'btn-outline-warning';

                return `
                    <tr>
                        <td>
                            <a href="${watchUrl}" target="_blank" rel="noopener" class="text-warning text-decoration-none fw-semibold small d-block">
                                ${escapeHtml(r.movie_title)} ↗
                            </a>
                            <span class="small text-secondary">Tập ${r.episode_number}${r.episode_title ? ' — ' + escapeHtml(r.episode_title) : ''}</span>
                        </td>
                        <td class="small text-light">${escapeHtml(r.username || 'Khách')}</td>
                        <td class="small">
                            <div class="text-white fw-semibold">${escapeHtml(r.reason)}</div>
                            ${r.note ? `<div class="text-secondary mt-1" style="white-space: pre-line;">${escapeHtml(r.note)}</div>` : ''}
                        </td>
                        <td>${statusBadge}</td>
                        <td class="small text-secondary text-nowrap">${escapeHtml(r.created_at || '')}</td>
                        <td class="text-end text-nowrap">
                            <button type="button" class="btn btn-sm ${toggleCls} me-1 btn-toggle-report" data-id="${r.id}" data-next="${nextStatus}">${toggleLbl}</button>
                            <button type="button" class="btn btn-sm btn-outline-danger btn-del-report" data-id="${r.id}">Xóa</button>
                        </td>
                    </tr>
                `;
            })
            .join('');

        tbody.querySelectorAll('.btn-toggle-report').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const id = btn.getAttribute('data-id');
                const next = btn.getAttribute('data-next');
                btn.disabled = true;
                try {
                    const up = await adminApiRequest(`/admin/reports/${id}/status`, 'PUT', { status: next });
                    updateReportsPendingBadge(up.data?.pending_count || 0);
                    showToast(next === 'resolved' ? 'Đã đánh dấu xử lý xong!' : 'Đã mở lại báo lỗi.');
                    loadAdminReports();
                } catch (err) {
                    showToast(err.message || 'Cập nhật thất bại', 'error');
                    btn.disabled = false;
                }
            });
        });

        tbody.querySelectorAll('.btn-del-report').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const id = btn.getAttribute('data-id');
                if (!confirm('Xóa báo lỗi này?')) return;
                btn.disabled = true;
                try {
                    const del = await adminApiRequest(`/admin/reports/${id}`, 'DELETE');
                    updateReportsPendingBadge(del.data?.pending_count || 0);
                    showToast('Đã xóa báo lỗi');
                    loadAdminReports();
                } catch (err) {
                    showToast(err.message || 'Xóa thất bại', 'error');
                    btn.disabled = false;
                }
            });
        });
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center py-4 text-danger">${escapeHtml(err.message)}</td></tr>`;
    }
}

async function initAdminPage() {
    const isAdmin = await verifyAdminAccess();
    if (!isAdmin) return;

    categorySearchableSelect = createSearchableSelect({
        wrapId: 'movieCategorySelectWrap',
        hiddenInputId: 'movieFormCategory',
        placeholder: '-- Chọn thể loại --',
    });
    countrySearchableSelect = createSearchableSelect({
        wrapId: 'movieCountrySelectWrap',
        hiddenInputId: 'movieFormCountry',
        placeholder: '-- Chọn quốc gia --',
    });

    bindAdminEvents();
    document.getElementById('adminFilterReportStatus')?.addEventListener('change', (e) => {
        adminState.reports.status = e.target.value;
        loadAdminReports();
    });
    document.getElementById('btnAdminRefreshReports')?.addEventListener('click', loadAdminReports);
    // Nạp nhanh số báo lỗi chờ xử lý lên badge Sidebar
    adminApiRequest('/admin/reports?status=pending&limit=1', 'GET')
        .then((res) => updateReportsPendingBadge(res.data?.pending_count || 0))
        .catch(() => {});

    loadDashboardStats();
    loadAdminFilters();
    loadAdminMovies();
}

document.addEventListener('DOMContentLoaded', initAdminPage);
