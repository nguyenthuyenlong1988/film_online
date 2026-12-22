// ============================================================================
// FILM ONLINE — Shared Navbar, Footer & Auth Helpers
// ============================================================================

/**
 * Đăng xuất tài khoản hiện tại và chuyển về trang chủ
 */
function logout() {
    clearAuthSession();
    window.location.href = 'index.html';
}

/**
 * Chặn truy cập các trang yêu cầu đăng nhập (VD: profile.html)
 */
function requireAuth() {
    if (!isLoggedIn()) {
        const redirectTarget = encodeURIComponent(window.location.href);
        window.location.href = `login.html?redirect=${redirectTarget}`;
        return false;
    }
    return true;
}

/**
 * Render cụm Đăng nhập hoặc Avatar + Menu thả xuống trên Navbar
 */
function renderNavbarAuthSection() {
    const container = document.getElementById('navbarAuthArea');
    if (!container) return;

    const user = getCurrentUser();
    if (!isLoggedIn() || !user) {
        container.innerHTML = `
            <a href="login.html" class="nav-member-pill">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
                <span>Thành viên</span>
            </a>
        `;
        return;
    }

    const avatarSrc = resolveAvatarUrl(user.avatar_url);
    const safeUsername = escapeHtml(user.username || 'Tài khoản');
    const adminItem =
        user.role === 'admin'
            ? `<li><a class="dropdown-item text-warning fw-semibold" href="admin/index.html">⚙️ Quản trị Admin</a></li>`
            : '';

    container.innerHTML = `
        <div class="d-flex align-items-center gap-2 gap-lg-3 w-100 w-lg-auto">
            <div class="dropdown d-none d-lg-block">
                <button
                    class="nav-bell-btn"
                    type="button"
                    id="navNotifDropdown"
                    data-bs-toggle="dropdown"
                    aria-expanded="false"
                    title="Thông báo"
                    aria-label="Thông báo"
                >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>
                    <span class="nav-bell-dot"></span>
                </button>
                <div class="dropdown-menu dropdown-menu-end dropdown-menu-dark-custom nav-notif-popover p-0 mt-2" aria-labelledby="navNotifDropdown">
                    <div class="px-3 py-2 border-bottom border-secondary border-opacity-25 d-flex justify-content-between align-items-center">
                        <span class="fw-bold text-white small">Thông báo</span>
                        <span class="badge rounded-pill text-bg-warning text-dark" style="font-size:0.65rem;">Hệ thống</span>
                    </div>
                    <div class="p-3 small text-secondary">
                        <div class="text-white fw-semibold mb-1">Chào mừng bạn đến với Film Online!</div>
                        <div>Kho phim mới, Phim Song Ngữ và Top 10 hôm nay vừa được cập nhật đầy đủ.</div>
                    </div>
                    <div class="px-3 py-2 border-top border-secondary border-opacity-25 text-center">
                        <a href="profile.html#history" class="text-warning text-decoration-none small fw-semibold">Xem lịch sử hoạt động &rsaquo;</a>
                    </div>
                </div>
            </div>

            <div class="dropdown flex-grow-1 flex-lg-grow-0">
                <button
                    class="btn btn-link p-0 d-flex align-items-center gap-2 text-decoration-none dropdown-toggle text-white nav-user-pill"
                    type="button"
                    id="userMenuDropdown"
                    data-bs-toggle="dropdown"
                    aria-expanded="false"
                >
                    <img
                        src="${escapeHtml(avatarSrc)}"
                        alt="${safeUsername}"
                        class="nav-avatar"
                        onerror="this.src='${DEFAULT_AVATAR_SVG}'"
                    >
                    <span class="fw-medium">${safeUsername}</span>
                </button>
                <ul class="dropdown-menu dropdown-menu-lg-end dropdown-menu-dark-custom mt-2" aria-labelledby="userMenuDropdown">
                    <li class="px-3 py-2 border-bottom border-secondary border-opacity-25">
                        <div class="d-flex align-items-center justify-content-between gap-2">
                            <span class="fw-semibold text-white small">${safeUsername}</span>
                            <span class="badge rounded-pill bg-warning bg-opacity-25 text-warning" style="font-size:0.65rem;">${user.role === 'admin' ? 'ADMIN' : 'MEMBER'}</span>
                        </div>
                        <div class="text-secondary" style="font-size: 0.75rem;">${escapeHtml(user.email || '')}</div>
                    </li>
                    <li><a class="dropdown-item" href="profile.html#info">👤 Hồ sơ cá nhân</a></li>
                    <li><a class="dropdown-item" href="profile.html#favorites">❤️ Phim yêu thích</a></li>
                    <li><a class="dropdown-item" href="profile.html#history">🕒 Xem tiếp &amp; Lịch sử</a></li>
                    ${adminItem}
                    <li><hr class="dropdown-divider border-secondary border-opacity-25"></li>
                    <li>
                        <button type="button" class="dropdown-item text-danger fw-medium" id="btnLogout">
                            🚪 Đăng xuất
                        </button>
                    </li>
                </ul>
            </div>
        </div>
    `;

    const logoutBtn = document.getElementById('btnLogout');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', logout);
    }
}

/**
 * Cập nhật thông tin user trong localStorage và làm mới Avatar trên Navbar ngay lập tức
 */
function refreshNavbarUser(partialUser) {
    const current = getCurrentUser() || {};
    const merged = { ...current, ...partialUser };
    localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(merged));
    renderNavbarAuthSection();
}

/**
 * Nạp danh sách thể loại vào dropdown của Navbar
 */
async function loadNavbarCategories(activeSlug = '') {
    const menu = document.getElementById('navbarCategoryMenu');
    if (!menu) return;

    try {
        const res = await apiRequest('/categories', 'GET', null, false, { redirectOn401: false });
        const categories = Array.isArray(res.data) ? res.data : [];

        const itemsHtml = [
            `<li><a class="dropdown-item ${activeSlug === '' ? 'text-white fw-semibold' : ''}" href="index.html">Tất cả thể loại</a></li>`,
            ...categories.map(
                (cat) => `
                    <li>
                        <a
                            class="dropdown-item ${activeSlug === cat.slug ? 'text-white fw-semibold' : ''}"
                            href="index.html?category=${encodeURIComponent(cat.slug)}"
                            data-category-slug="${escapeHtml(cat.slug)}"
                        >
                            ${escapeHtml(cat.name)}
                        </a>
                    </li>
                `
            ),
        ].join('');

        menu.innerHTML = itemsHtml;
    } catch {
        menu.innerHTML = '<li><span class="dropdown-item text-muted">Không tải được thể loại</span></li>';
    }
}

/**
 * Nạp danh sách quốc gia vào dropdown của Navbar
 */
async function loadNavbarCountries(activeCountry = '') {
    const menu = document.getElementById('navbarCountryMenu');
    if (!menu) return;

    try {
        const res = await apiRequest('/countries', 'GET', null, false, { redirectOn401: false });
        const countries = Array.isArray(res.data) ? res.data : [];

        const itemsHtml = [
            `<li><a class="dropdown-item ${activeCountry === '' ? 'text-white fw-semibold' : ''}" href="index.html">Tất cả quốc gia</a></li>`,
            ...countries.map(
                (country) => `
                    <li>
                        <a
                            class="dropdown-item ${activeCountry === country ? 'text-white fw-semibold' : ''}"
                            href="index.html?country=${encodeURIComponent(country)}"
                            data-country="${escapeHtml(country)}"
                        >
                            ${escapeHtml(country)}
                        </a>
                    </li>
                `
            ),
        ].join('');

        menu.innerHTML = itemsHtml;
    } catch {
        menu.innerHTML = '<li><span class="dropdown-item text-muted">Không tải được quốc gia</span></li>';
    }
}

/**
 * Render thanh điều hướng (Navbar) dùng chung cho tất cả các trang Frontend
 *
 * @param {{ activePage?: string, showSearch?: boolean, initialSearch?: string, activeCategory?: string, activeCountry?: string, activeType?: string }} options
 */
function renderNavbar(options = {}) {
    const target = document.getElementById('navbar-container');
    if (!target) return;

    const {
        activePage = 'home',
        showSearch = true,
        initialSearch = '',
        activeCategory = '',
        activeCountry = '',
        activeType = '',
    } = options;

    const isPlainHome =
        activePage === 'home' && !activeType && !activeCategory && !activeCountry;

    const searchHtml = showSearch
        ? `
            <form class="nav-search-wrap me-lg-4 my-2 my-lg-0" id="navbarSearchForm" role="search" autocomplete="off">
                <svg class="nav-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <circle cx="11" cy="11" r="8"></circle>
                    <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
                <input
                    class="form-control form-control-sm nav-search-input"
                    type="text"
                    id="navbarSearchInput"
                    placeholder="Tìm kiếm phim, diễn viên..."
                    value="${escapeHtml(initialSearch)}"
                    aria-label="Tìm kiếm phim, diễn viên"
                >
                <button type="button" class="nav-search-clear d-none" id="navbarSearchClear" aria-label="Xóa từ khóa">&times;</button>
                <div class="live-search-dropdown d-none" id="liveSearchDropdown" role="listbox"></div>
            </form>
        `
        : '';

    const user = getCurrentUser();
    const mobileAvatarHtml = isLoggedIn() && user
        ? `<a href="profile.html#info" class="mobile-hdr-avatar-link" aria-label="Tài khoản"><img src="${escapeHtml(resolveAvatarUrl(user.avatar_url))}" alt="Avatar" class="mobile-hdr-avatar" onerror="this.src='${DEFAULT_AVATAR_SVG}'"></a>`
        : `<a href="login.html" class="mobile-hdr-icon-btn" aria-label="Đăng nhập"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg></a>`;

    target.innerHTML = `
        <nav class="navbar navbar-expand-lg navbar-dark navbar-dark-custom sticky-top">
            <div class="container">
                <div class="d-flex align-items-center gap-2">
                    <button
                        class="navbar-toggler border-0 p-1 d-lg-none"
                        type="button"
                        data-bs-toggle="collapse"
                        data-bs-target="#mainNavbarContent"
                        aria-controls="mainNavbarContent"
                        aria-expanded="false"
                        aria-label="Mở menu"
                    >
                        <span class="navbar-toggler-icon"></span>
                    </button>
                    <a class="navbar-brand brand-logo-tophim me-lg-3" href="index.html">
                        <span class="brand-play-icon" aria-hidden="true">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M6 4.75L19.25 12L6 19.25V4.75Z" fill="url(#brandGoldGrad)" stroke="#fde047" stroke-width="1.5" stroke-linejoin="round"/><defs><linearGradient id="brandGoldGrad" x1="6" y1="4" x2="19" y2="20" gradientUnits="userSpaceOnUse"><stop stop-color="#fde047"/><stop offset="1" stop-color="#f59e0b"/></linearGradient></defs></svg>
                        </span>
                        <span class="brand-wordmark">FILM ONLINE</span>
                    </a>
                </div>

                <!-- Cụm icon góc phải dành riêng cho Mobile (< 992px) giống Tophim -->
                <div class="d-flex d-lg-none align-items-center gap-2">
                    <a href="${isLoggedIn() ? 'profile.html#history' : 'login.html'}" class="mobile-hdr-icon-btn" aria-label="Thông báo">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>
                    </a>
                    ${
                        showSearch
                            ? `<button type="button" class="mobile-hdr-icon-btn" id="btnMobileSearchToggle" aria-label="Tìm kiếm">
                                   <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                               </button>`
                            : ''
                    }
                    ${mobileAvatarHtml}
                </div>

                <div class="collapse navbar-collapse" id="mainNavbarContent">
                    ${searchHtml}
                    <ul class="navbar-nav me-auto mb-2 mb-lg-0 gap-lg-1">
                        <li class="nav-item">
                            <a class="nav-link ${activeType === 'single' ? 'active' : ''}" href="index.html?type=single">Phim Lẻ</a>
                        </li>
                        <li class="nav-item">
                            <a class="nav-link ${activeType === 'series' ? 'active' : ''}" href="index.html?type=series">Phim Bộ</a>
                        </li>
                        <li class="nav-item">
                            <a class="nav-link" href="index.html?language=bilingual">TV Shows</a>
                        </li>
                        <li class="nav-item dropdown">
                            <a
                                class="nav-link dropdown-toggle ${activeCategory ? 'active' : ''}"
                                href="#"
                                id="navbarCategoriesDropdown"
                                role="button"
                                data-bs-toggle="dropdown"
                                aria-expanded="false"
                            >
                                Thể Loại
                            </a>
                            <ul class="dropdown-menu dropdown-menu-dark-custom" id="navbarCategoryMenu" aria-labelledby="navbarCategoriesDropdown">
                                <li><span class="dropdown-item text-muted">Đang tải...</span></li>
                            </ul>
                        </li>
                        <li class="nav-item dropdown">
                            <a
                                class="nav-link dropdown-toggle ${activeCountry ? 'active' : ''}"
                                href="#"
                                id="navbarCountriesDropdown"
                                role="button"
                                data-bs-toggle="dropdown"
                                aria-expanded="false"
                            >
                                Quốc Gia
                            </a>
                            <ul class="dropdown-menu dropdown-menu-dark-custom" id="navbarCountryMenu" aria-labelledby="navbarCountriesDropdown">
                                <li><span class="dropdown-item text-muted">Đang tải...</span></li>
                            </ul>
                        </li>
                        <li class="nav-item dropdown">
                            <a
                                class="nav-link dropdown-toggle"
                                href="#"
                                id="navbarMoreDropdown"
                                role="button"
                                data-bs-toggle="dropdown"
                                aria-expanded="false"
                            >
                                Thêm
                            </a>
                            <ul class="dropdown-menu dropdown-menu-dark-custom" aria-labelledby="navbarMoreDropdown">
                                <li><a class="dropdown-item" href="index.html?language=bilingual">Phim Song Ngữ</a></li>
                                <li><a class="dropdown-item" href="index.html?sort=updated_at">Phim Mới Cập Nhật</a></li>
                                <li><a class="dropdown-item" href="index.html?sort=views">Top Xem Nhiều</a></li>
                                <li><a class="dropdown-item" href="index.html?category=hoat-hinh">Thế Giới Anime</a></li>
                                <li><hr class="dropdown-divider border-secondary border-opacity-25"></li>
                                <li><a class="dropdown-item" href="profile.html#history">Lịch Sử Xem</a></li>
                                <li><a class="dropdown-item" href="profile.html#favorites">Phim Yêu Thích</a></li>
                            </ul>
                        </li>
                    </ul>

                    <div id="navbarAuthArea" class="d-none d-lg-flex align-items-center"></div>
                </div>
            </div>
        </nav>

        <!-- Thanh tìm kiếm xổ nhanh cho Mobile khi bấm kính lúp (có Live Search Dropdown) -->
        ${
            showSearch
                ? `<div class="mobile-search-bar-wrap d-lg-none d-none" id="mobileSearchBarWrap">
                       <form class="container position-relative d-flex gap-2 py-2" id="mobileSearchForm" autocomplete="off">
                           <input type="text" class="form-control form-control-sm mobile-search-input" id="mobileSearchInput" placeholder="Tìm kiếm phim, diễn viên..." value="${escapeHtml(initialSearch)}">
                           <button type="submit" class="btn btn-sm mobile-search-submit">Tìm</button>
                           <div class="live-search-dropdown live-search-mobile d-none" id="mobileLiveSearchDropdown" role="listbox"></div>
                       </form>
                   </div>`
                : ''
        }
    `;

    renderNavbarAuthSection();
    loadNavbarCategories(activeCategory);
    loadNavbarCountries(activeCountry);
    bindLiveSearchDropdown();

    const mobileSearchToggle = document.getElementById('btnMobileSearchToggle');
    const mobileSearchWrap = document.getElementById('mobileSearchBarWrap');
    const mobileSearchForm = document.getElementById('mobileSearchForm');
    if (mobileSearchToggle && mobileSearchWrap) {
        mobileSearchToggle.addEventListener('click', () => {
            const hidden = mobileSearchWrap.classList.toggle('d-none');
            if (!hidden) {
                document.getElementById('mobileSearchInput')?.focus();
            }
        });
    }
    if (mobileSearchForm) {
        mobileSearchForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const q = (document.getElementById('mobileSearchInput')?.value || '').trim();
            if (q) saveRecentSearch(q);
            window.location.href = q ? `index.html?search=${encodeURIComponent(q)}` : 'index.html';
        });
    }

    // Gắn Live Search Dropdown cho cả thanh tìm kiếm Mobile
    attachLiveSearchToInput({
        inputId: 'mobileSearchInput',
        dropdownId: 'mobileLiveSearchDropdown',
        formId: 'mobileSearchForm',
    });

    // Xử lý submit form tìm kiếm khi đang ở trang khác index.html
    const searchForm = document.getElementById('navbarSearchForm');
    if (searchForm && activePage !== 'home') {
        searchForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const keyword = (document.getElementById('navbarSearchInput')?.value || '').trim();
            if (keyword) saveRecentSearch(keyword);
            window.location.href = keyword
                ? `index.html?search=${encodeURIComponent(keyword)}`
                : 'index.html';
        });
    }
}

const RECENT_SEARCH_KEY = 'film_online_recent_searches';

function getRecentSearches() {
    try {
        const raw = localStorage.getItem(RECENT_SEARCH_KEY);
        const arr = JSON.parse(raw || '[]');
        return Array.isArray(arr) ? arr.slice(0, 5) : [];
    } catch {
        return [];
    }
}

function saveRecentSearch(keyword) {
    const clean = String(keyword || '').trim();
    if (clean.length < 2) return;
    const list = getRecentSearches().filter((x) => x.toLowerCase() !== clean.toLowerCase());
    list.unshift(clean);
    try {
        localStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(list.slice(0, 5)));
    } catch {
        // bỏ qua nếu trình duyệt chặn storage
    }
}

function removeRecentSearch(keyword) {
    const list = getRecentSearches().filter((x) => x !== keyword);
    try {
        localStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(list));
    } catch {
        // bỏ qua
    }
}

function clearAllRecentSearches() {
    try {
        localStorage.removeItem(RECENT_SEARCH_KEY);
    } catch {
        // bỏ qua
    }
}

/**
 * Tô sáng từ khóa khớp trong chuỗi an toàn (escape HTML trước để chống XSS)
 */
function highlightSearchMatch(text, query) {
    const safe = escapeHtml(text || '');
    const q = String(query || '').trim();
    if (q.length < 2) return safe;
    const escapedRegex = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    try {
        return safe.replace(new RegExp(`(${escapedRegex})`, 'gi'), '<mark class="ls-highlight">$1</mark>');
    } catch {
        return safe;
    }
}

function bindLiveSearchDropdown() {
    attachLiveSearchToInput({
        inputId: 'navbarSearchInput',
        clearBtnId: 'navbarSearchClear',
        dropdownId: 'liveSearchDropdown',
        formId: 'navbarSearchForm',
    });
}

/**
 * Live Search Autocomplete chuẩn SCR-03 (Desktop & Mobile):
 * - Lịch sử tìm kiếm gần đây (localStorage, tối đa 5)
 * - Ngưỡng >= 2 ký tự, debounce 300ms, chống race condition bằng requestSeq
 * - Highlight từ khóa khớp + điều hướng bàn phím ↑ / ↓ / Enter / Esc
 */
function attachLiveSearchToInput({ inputId, clearBtnId = '', dropdownId, formId }) {
    const input = document.getElementById(inputId);
    const clearBtn = clearBtnId ? document.getElementById(clearBtnId) : null;
    const dropdown = document.getElementById(dropdownId);
    if (!input || !dropdown) return;

    let timer = null;
    let requestSeq = 0;
    let activeKeyIdx = -1;

    const hideDropdown = () => {
        dropdown.classList.add('d-none');
        activeKeyIdx = -1;
    };

    const updateClearBtn = () => {
        if (clearBtn) {
            clearBtn.classList.toggle('d-none', input.value.trim().length === 0);
        }
    };

    const getNavigableItems = () => Array.from(dropdown.querySelectorAll('a.ls-nav-item'));

    const updateKeyboardHighlight = () => {
        const items = getNavigableItems();
        items.forEach((el, idx) => {
            el.classList.toggle('is-kbd-active', idx === activeKeyIdx);
            if (idx === activeKeyIdx) {
                el.scrollIntoView({ block: 'nearest' });
            }
        });
    };

    const renderRecentDropdown = () => {
        const recent = getRecentSearches();
        if (recent.length === 0) {
            hideDropdown();
            return;
        }
        activeKeyIdx = -1;
        dropdown.innerHTML = `
            <div class="live-search-group-head">
                <span>TÌM KIẾM GẦN ĐÂY</span>
                <button type="button" class="ls-clear-recent-btn" data-ls-clear-all="1">Xóa hết</button>
            </div>
            ${recent
                .map(
                    (kw) => `
                        <div class="ls-recent-row">
                            <a href="index.html?search=${encodeURIComponent(kw)}" class="ls-recent-link ls-nav-item">
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                                <span>${escapeHtml(kw)}</span>
                            </a>
                            <button type="button" class="ls-rm-recent-btn" data-ls-rm="${escapeHtml(kw)}" aria-label="Xóa">&times;</button>
                        </div>
                    `
                )
                .join('')}
        `;
        dropdown.classList.remove('d-none');

        dropdown.querySelector('[data-ls-clear-all]')?.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            clearAllRecentSearches();
            hideDropdown();
        });

        dropdown.querySelectorAll('[data-ls-rm]').forEach((btn) => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                removeRecentSearch(btn.getAttribute('data-ls-rm') || '');
                renderRecentDropdown();
            });
        });
    };

    const runSuggest = async (q) => {
        if (q.length < 2) {
            renderRecentDropdown();
            return;
        }
        const mySeq = ++requestSeq;
        try {
            const res = await apiRequest(`/search/suggest?q=${encodeURIComponent(q)}`, 'GET', null, false, {
                redirectOn401: false,
            });
            if (mySeq !== requestSeq) return; // Hủy response cũ (chống race condition)

            const movies = Array.isArray(res.data?.movies) ? res.data.movies : [];
            const actors = Array.isArray(res.data?.actors) ? res.data.actors : [];
            activeKeyIdx = -1;

            if (movies.length === 0 && actors.length === 0) {
                dropdown.innerHTML = `
                    <div class="live-search-empty">
                        <div class="mb-2">Không tìm thấy kết quả cho "<strong class="text-white">${escapeHtml(q)}</strong>"</div>
                        <a href="index.html?sort=views" class="text-warning text-decoration-none small fw-semibold">Khám phá phim xem nhiều nhất &rsaquo;</a>
                    </div>
                `;
                dropdown.classList.remove('d-none');
                return;
            }

            const moviesHtml =
                movies.length > 0
                    ? `
                        <div class="live-search-group-title">PHIM</div>
                        ${movies
                            .map((m) => {
                                const img = escapeHtml(
                                    typeof normalizeImageUrl === 'function'
                                        ? normalizeImageUrl(m.poster_url || 'https://placehold.co/80x120/1f1f1f/808080?text=Film')
                                        : m.poster_url || 'https://placehold.co/80x120/1f1f1f/808080?text=Film'
                                );
                                return `
                                    <a href="watch.html?slug=${encodeURIComponent(m.slug)}" class="live-search-item ls-nav-item" data-save-q="${escapeHtml(q)}">
                                        <img src="${img}" alt="${escapeHtml(m.title)}" class="live-search-thumb">
                                        <div class="live-search-info">
                                            <div class="live-search-title">${highlightSearchMatch(m.title, q)}</div>
                                            <div class="live-search-sub">${highlightSearchMatch(m.original_title || '', q)}</div>
                                            <div class="live-search-meta">${m.release_year || 'N/A'} &bull; ${escapeHtml(m.badge_text || 'Full')}</div>
                                        </div>
                                    </a>
                                `;
                            })
                            .join('')}
                    `
                    : '';

            const actorsHtml =
                actors.length > 0
                    ? `
                        <div class="live-search-group-title mt-1">DIỄN VIÊN</div>
                        ${actors
                            .map((a) => {
                                const initials = escapeHtml((a.name || 'A').trim().charAt(0).toUpperCase());
                                const avatarHtml = a.avatar_url
                                    ? `<img src="${escapeHtml(a.avatar_url)}" alt="${escapeHtml(a.name)}" class="live-search-actor-img">`
                                    : `<span class="live-search-actor-avatar">${initials}</span>`;
                                const cntText = a.movie_count > 0 ? `<span class="live-search-actor-count">${a.movie_count} phim &rsaquo;</span>` : '';
                                return `
                                    <a href="index.html?actor=${encodeURIComponent(a.slug)}" class="live-search-actor ls-nav-item" data-save-q="${escapeHtml(q)}">
                                        ${avatarHtml}
                                        <span class="live-search-actor-name">${highlightSearchMatch(a.name, q)}</span>
                                        ${cntText}
                                    </a>
                                `;
                            })
                            .join('')}
                    `
                    : '';

            dropdown.innerHTML = `${moviesHtml}${actorsHtml}<a href="index.html?search=${encodeURIComponent(q)}" class="live-search-footer ls-nav-item" data-save-q="${escapeHtml(q)}">Xem tất cả kết quả cho "${escapeHtml(q)}" &rsaquo;</a>`;
            dropdown.classList.remove('d-none');

            dropdown.querySelectorAll('[data-save-q]').forEach((a) => {
                a.addEventListener('click', () => saveRecentSearch(a.getAttribute('data-save-q') || q));
            });
        } catch {
            if (mySeq === requestSeq) hideDropdown();
        }
    };

    input.addEventListener('input', () => {
        updateClearBtn();
        const q = input.value.trim();
        clearTimeout(timer);
        if (q.length === 0) {
            renderRecentDropdown();
            return;
        }
        if (q.length < 2) {
            hideDropdown();
            return;
        }
        timer = setTimeout(() => runSuggest(q), 300);
    });

    input.addEventListener('focus', () => {
        const q = input.value.trim();
        if (q.length === 0) {
            renderRecentDropdown();
        } else if (q.length >= 2) {
            if (dropdown.innerHTML.trim() !== '') {
                dropdown.classList.remove('d-none');
            } else {
                runSuggest(q);
            }
        }
    });

    input.addEventListener('keydown', (e) => {
        if (dropdown.classList.contains('d-none')) return;
        const items = getNavigableItems();
        if (e.key === 'Escape') {
            e.preventDefault();
            hideDropdown();
            return;
        }
        if (items.length === 0) return;

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            activeKeyIdx = (activeKeyIdx + 1) % items.length;
            updateKeyboardHighlight();
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            activeKeyIdx = (activeKeyIdx - 1 + items.length) % items.length;
            updateKeyboardHighlight();
        } else if (e.key === 'Enter' && activeKeyIdx >= 0 && items[activeKeyIdx]) {
            e.preventDefault();
            const q = input.value.trim();
            if (q.length >= 2) saveRecentSearch(q);
            window.location.href = items[activeKeyIdx].href;
        }
    });

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            input.value = '';
            updateClearBtn();
            renderRecentDropdown();
            input.focus();
        });
    }

    document.addEventListener('click', (e) => {
        if (!e.target.closest(`#${formId}`)) {
            hideDropdown();
        }
    });

    updateClearBtn();
}

/**
 * Render Footer dùng chung + Thanh Dock cố định đáy trên Mobile (< 768px)
 */
function renderFooter() {
    const target = document.getElementById('footer-container');
    if (!target) return;

    const currentPath = window.location.pathname;
    const isProfile = currentPath.endsWith('profile.html');
    const isLibrary = isProfile && (window.location.hash === '#favorites' || window.location.hash === '#history');
    const isAccount = isProfile && !isLibrary;
    const isExplore = !isProfile && window.location.search.length > 0;
    const isHome = !isProfile && !isExplore;

    target.innerHTML = `
        <footer class="footer-dark footer-scr01 py-5 mt-5">
            <div class="container">
                <div class="d-flex flex-wrap align-items-center gap-2 mb-4">
                    <span class="footer-pill-vn">&#9733; Hoàng Sa &amp; Trường Sa là của Việt Nam &#9829;</span>
                    <span class="footer-pill-count" id="footerTotalMoviesBadge"><span class="footer-green-dot"></span> Tổng số phim: <strong id="footerTotalMoviesNum">--</strong></span>
                </div>

                <div class="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 pb-4 border-bottom border-secondary border-opacity-25">
                    <a class="brand-logo-tophim text-decoration-none" href="index.html">
                        <span class="brand-play-icon" aria-hidden="true">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M6 4.75L19.25 12L6 19.25V4.75Z" fill="#facc15" stroke="#fde047" stroke-width="1.5" stroke-linejoin="round"/></svg>
                        </span>
                        <span class="brand-wordmark">FILM ONLINE</span>
                    </a>
                    <div class="footer-socials" aria-label="Mạng xã hội">
                        <a href="#footer-container" class="footer-social-btn" title="Telegram" aria-label="Telegram"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M21.9 4.2L18.6 19.8c-.2 1.1-.9 1.4-1.8.9l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1 9.3-8.4c.4-.4-.1-.6-.6-.2l-11.5 7.2-5-1.6c-1.1-.3-1.1-1.1.2-1.6L20.5 2.7c.9-.3 1.7.2 1.4 1.5z"/></svg></a>
                        <a href="#footer-container" class="footer-social-btn" title="Discord" aria-label="Discord"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.2a18.3 18.3 0 0 0-5.6 0L8.6 3a19.8 19.8 0 0 0-4.9 1.4C.6 9 .1 13.5.3 18a19.9 19.9 0 0 0 6.1 3.1l1.3-2.1a13 13 0 0 1-2-.9l.5-.4a14 14 0 0 0 11.6 0l.5.4a13 13 0 0 1-2 .9l1.3 2.1a19.9 19.9 0 0 0 6.1-3.1c.3-5.2-.6-9.7-3.4-13.6zM8.5 15.3c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4 2.1 1.1 2.1 2.4-.9 2.4-2.1 2.4zm7 0c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4 2.1 1.1 2.1 2.4-.9 2.4-2.1 2.4z"/></svg></a>
                        <a href="#footer-container" class="footer-social-btn" title="X" aria-label="X"><svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M18.2 2.25h3.3l-7.2 8.2L22.8 21.75h-6.6l-5.2-6.8-5.9 6.8H1.8l7.7-8.8L1.2 2.25H8l4.7 6.2 5.5-6.2z"/></svg></a>
                        <a href="#footer-container" class="footer-social-btn" title="Facebook" aria-label="Facebook"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 21v-8.2h2.8l.4-3.2h-3.2V7.5c0-.9.3-1.6 1.6-1.6h1.7V3c-.3 0-1.3-.1-2.5-.1-2.5 0-4.1 1.5-4.1 4.2v2.4H7.5v3.2h2.7V21h3.3z"/></svg></a>
                        <a href="#footer-container" class="footer-social-btn" title="TikTok" aria-label="TikTok"><svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M19.6 6.7a4.8 4.8 0 0 1-3.9-4.7h-3.1v13.2a2.6 2.6 0 1 1-1.8-2.5V9.5a5.8 5.8 0 1 0 4.9 5.7V8.8a7.8 7.8 0 0 0 3.9 1.1V6.7z"/></svg></a>
                        <a href="#footer-container" class="footer-social-btn" title="YouTube" aria-label="YouTube"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M23 7.1a3 3 0 0 0-2.1-2.1C19 4.5 12 4.5 12 4.5s-7 0-8.9.5A3 3 0 0 0 1 7.1C.5 9 .5 12 .5 12s0 3 .5 4.9a3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1c.5-1.9.5-4.9.5-4.9s0-3-.5-4.9zM9.8 15.2V8.8L15.6 12l-5.8 3.2z"/></svg></a>
                        <a href="#footer-container" class="footer-social-btn" title="Threads" aria-label="Threads"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M15.5 12a3.5 3.5 0 1 1-3.5-3.5c2 0 3.5 1.2 3.5 3.5v1.5a2 2 0 0 0 4 0V12"/></svg></a>
                        <a href="#footer-container" class="footer-social-btn" title="Instagram" aria-label="Instagram"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg></a>
                    </div>
                </div>

                <div class="d-flex flex-wrap align-items-center gap-3 gap-md-4 pt-3 pb-3 small">
                    <a href="index.html?type=single" class="footer-link">Phim Lẻ</a>
                    <a href="index.html?type=series" class="footer-link">Phim Bộ</a>
                    <a href="index.html?language=bilingual" class="footer-link text-warning">Phim Song Ngữ</a>
                    <a href="index.html?category=hoat-hinh" class="footer-link">Thế Giới Anime</a>
                    <a href="index.html?sort=updated_at" class="footer-link">Mới Cập Nhật</a>
                    <a href="profile.html#history" class="footer-link">Lịch Sử Xem</a>
                    <a href="profile.html#favorites" class="footer-link">Phim Yêu Thích</a>
                </div>

                <div class="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2 pt-2 small text-secondary">
                    <div style="max-width: 720px;">
                        Film Online — Trang xem phim trực tuyến miễn phí chất lượng cao Full HD, giao diện mượt mà trên cả máy tính và điện thoại.
                    </div>
                    <div>&copy; ${new Date().getFullYear()} FILM ONLINE. All rights reserved.</div>
                </div>
            </div>
        </footer>

        <!-- Floating Bottom Navigation Bar cho thiết bị di động (< 768px) với SVG đơn sắc giống Tophim -->
        <nav class="mobile-bottom-dock d-flex d-md-none" aria-label="Điều hướng di động">
            <a href="index.html" class="mobile-dock-item ${isHome ? 'is-active' : ''}">
                <svg class="mobile-dock-svg" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1V9.5z"/></svg>
                <span>Trang chủ</span>
            </a>
            <a href="index.html?sort=updated_at" class="mobile-dock-item ${isExplore ? 'is-active' : ''}">
                <svg class="mobile-dock-svg" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>
                <span>Khám Phá</span>
            </a>
            <a href="profile.html#history" class="mobile-dock-item ${isLibrary ? 'is-active' : ''}">
                <svg class="mobile-dock-svg" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/></svg>
                <span>Thư Viện</span>
            </a>
            <a href="${isLoggedIn() ? 'profile.html#info' : 'login.html'}" class="mobile-dock-item ${isAccount ? 'is-active' : ''}">
                <svg class="mobile-dock-svg" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                <span>Tài Khoản</span>
            </a>
        </nav>
    `;
}
