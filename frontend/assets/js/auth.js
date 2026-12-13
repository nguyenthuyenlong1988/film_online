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
            <a href="login.html" class="btn btn-netflix btn-sm px-3 py-2">
                Đăng nhập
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
        <div class="dropdown">
            <button
                class="btn btn-link p-0 d-flex align-items-center gap-2 text-decoration-none dropdown-toggle text-white"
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
                    <div class="fw-semibold text-white small">${safeUsername}</div>
                    <div class="text-secondary" style="font-size: 0.75rem;">${escapeHtml(user.email || '')}</div>
                </li>
                <li><a class="dropdown-item" href="profile.html#info">👤 Hồ sơ cá nhân</a></li>
                <li><a class="dropdown-item" href="profile.html#favorites">❤️ Phim yêu thích</a></li>
                <li><a class="dropdown-item" href="profile.html#history">🕒 Lịch sử đã xem</a></li>
                ${adminItem}
                <li><hr class="dropdown-divider border-secondary border-opacity-25"></li>
                <li>
                    <button type="button" class="dropdown-item text-danger fw-medium" id="btnLogout">
                        🚪 Đăng xuất
                    </button>
                </li>
            </ul>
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
            <form class="nav-search-wrap me-lg-4 my-2 my-lg-0" id="navbarSearchForm" role="search">
                <svg class="nav-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <circle cx="11" cy="11" r="8"></circle>
                    <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
                <input
                    class="form-control form-control-sm nav-search-input"
                    type="search"
                    id="navbarSearchInput"
                    placeholder="Tìm kiếm phim..."
                    value="${escapeHtml(initialSearch)}"
                    aria-label="Tìm kiếm phim"
                >
            </form>
        `
        : '';

    target.innerHTML = `
        <nav class="navbar navbar-expand-lg navbar-dark navbar-dark-custom sticky-top">
            <div class="container">
                <a class="navbar-brand brand-logo me-lg-4" href="index.html">FILM ONLINE</a>
                <button
                    class="navbar-toggler border-0"
                    type="button"
                    data-bs-toggle="collapse"
                    data-bs-target="#mainNavbarContent"
                    aria-controls="mainNavbarContent"
                    aria-expanded="false"
                    aria-label="Mở menu"
                >
                    <span class="navbar-toggler-icon"></span>
                </button>

                <div class="collapse navbar-collapse" id="mainNavbarContent">
                    ${searchHtml}
                    <ul class="navbar-nav me-auto mb-2 mb-lg-0 gap-lg-1">
                        <li class="nav-item">
                            <a class="nav-link ${activeType === 'single' ? 'active' : ''}" href="index.html?type=single">Phim lẻ</a>
                        </li>
                        <li class="nav-item">
                            <a class="nav-link ${activeType === 'series' ? 'active' : ''}" href="index.html?type=series">Phim bộ</a>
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
                                Thể loại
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
                                Quốc gia
                            </a>
                            <ul class="dropdown-menu dropdown-menu-dark-custom" id="navbarCountryMenu" aria-labelledby="navbarCountriesDropdown">
                                <li><span class="dropdown-item text-muted">Đang tải...</span></li>
                            </ul>
                        </li>
                    </ul>

                    <div id="navbarAuthArea" class="d-flex align-items-center"></div>
                </div>
            </div>
        </nav>
    `;

    renderNavbarAuthSection();
    loadNavbarCategories(activeCategory);
    loadNavbarCountries(activeCountry);

    // Xử lý submit form tìm kiếm khi đang ở trang khác index.html
    const searchForm = document.getElementById('navbarSearchForm');
    if (searchForm && activePage !== 'home') {
        searchForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const keyword = (document.getElementById('navbarSearchInput')?.value || '').trim();
            window.location.href = keyword
                ? `index.html?search=${encodeURIComponent(keyword)}`
                : 'index.html';
        });
    }
}

/**
 * Render Footer dùng chung
 */
function renderFooter() {
    const target = document.getElementById('footer-container');
    if (!target) return;

    target.innerHTML = `
        <footer class="footer-dark py-4 mt-5">
            <div class="container d-flex flex-column flex-md-row justify-content-between align-items-center gap-2">
                <div>
                    <span class="fw-bold text-netflix">FILM ONLINE</span>
                    <span class="ms-2">— Nền tảng xem phim trực tuyến tốc độ cao.</span>
                </div>
                <div>© ${new Date().getFullYear()} Film Online. All rights reserved.</div>
            </div>
        </footer>
    `;
}
