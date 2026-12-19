// ============================================================================
// FILM ONLINE — Core API & Utility Helper
// (Sử dụng BACKEND_ORIGIN và API_BASE_URL được định nghĩa duy nhất tại frontend/js/config.js)
// ============================================================================

const STORAGE_TOKEN_KEY = 'film_online_access_token';
const STORAGE_USER_KEY = 'film_online_user';

const DEFAULT_AVATAR_SVG =
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">' +
        '<rect width="120" height="120" fill="#2b2b2b"/>' +
        '<circle cx="60" cy="46" r="22" fill="#6b7280"/>' +
        '<path d="M22 108c6-22 22-34 38-34s32 12 38 34" fill="#6b7280"/>' +
        '</svg>'
    );

/**
 * Lấy access_token hiện tại từ localStorage
 */
function getAccessToken() {
    return localStorage.getItem(STORAGE_TOKEN_KEY);
}

/**
 * Lấy thông tin user hiện tại từ localStorage
 */
function getCurrentUser() {
    const raw = localStorage.getItem(STORAGE_USER_KEY);
    if (!raw) return null;
    try {
        return JSON.parse(raw);
    } catch {
        return null;
    }
}

/**
 * Lưu phiên đăng nhập vào localStorage
 */
function setAuthSession(token, user) {
    if (token) {
        localStorage.setItem(STORAGE_TOKEN_KEY, token);
    }
    if (user) {
        localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(user));
    }
}

/**
 * Xóa phiên đăng nhập khỏi localStorage
 */
function clearAuthSession() {
    localStorage.removeItem(STORAGE_TOKEN_KEY);
    localStorage.removeItem(STORAGE_USER_KEY);
}

/**
 * Kiểm tra người dùng đã đăng nhập hay chưa
 */
function isLoggedIn() {
    return Boolean(getAccessToken());
}

/**
 * Tự động chuyển link chia sẻ ảnh Google Drive sang link ảnh trực tiếp hiển thị được trong <img>
 */
function normalizeImageUrl(url, width = 1000) {
    const trimmed = String(url || '').trim();
    if (!trimmed) return '';

    const driveMatch = trimmed.match(
        /drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?[^"']*id=)([a-zA-Z0-9_-]{10,100})/i
    );
    if (driveMatch && driveMatch[1]) {
        return `https://drive.google.com/thumbnail?id=${driveMatch[1]}&sz=w${width}`;
    }

    return trimmed;
}

/**
 * Chuẩn hóa đường dẫn ảnh avatar / media từ Backend
 */
function resolveAvatarUrl(avatarUrl) {
    if (!avatarUrl) return DEFAULT_AVATAR_SVG;
    if (/^https?:\/\//i.test(avatarUrl) || avatarUrl.startsWith('data:')) {
        return avatarUrl;
    }
    if (avatarUrl.startsWith('/')) {
        return BACKEND_ORIGIN + avatarUrl;
    }
    return BACKEND_ORIGIN + '/' + avatarUrl;
}

/**
 * Hàm gọi API dùng chung (hỗ trợ JSON và FormData, tự đính kèm Bearer Token & xử lý 401)
 *
 * @param {string} endpoint - Đường dẫn sau /api (VD: '/movies', '/user/profile')
 * @param {string} method - HTTP method ('GET', 'POST', 'PUT', 'DELETE')
 * @param {object|FormData|null} body - Dữ liệu gửi đi
 * @param {boolean} isFormData - true nếu gửi FormData (upload file)
 * @param {{ redirectOn401?: boolean }} options - Tùy chọn thêm
 */
async function apiRequest(endpoint, method = 'GET', body = null, isFormData = false, options = {}) {
    const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : '/' + endpoint;
    const url = API_BASE_URL + normalizedEndpoint;

    const headers = {
        Accept: 'application/json',
    };

    const token = getAccessToken();
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    const fetchOptions = {
        method: method.toUpperCase(),
        headers,
    };

    if (body !== null && method.toUpperCase() !== 'GET') {
        if (isFormData || body instanceof FormData) {
            fetchOptions.body = body;
        } else {
            headers['Content-Type'] = 'application/json';
            fetchOptions.body = JSON.stringify(body);
        }
    }

    let response;
    try {
        response = await fetch(url, fetchOptions);
    } catch {
        const netErr = new Error('Không thể kết nối đến máy chủ API. Hãy kiểm tra Apache/XAMPP.');
        netErr.status = 0;
        throw netErr;
    }

    let payload = null;
    try {
        payload = await response.json();
    } catch {
        payload = {
            status: 'error',
            message: `Phản hồi không hợp lệ từ máy chủ (HTTP ${response.status})`,
            data: null,
        };
    }

    const shouldRedirectOn401 = options.redirectOn401 !== false;
    const isAuthEndpoint = normalizedEndpoint.startsWith('/auth/');
    const onLoginPage = window.location.pathname.toLowerCase().endsWith('/login.html');

    if (response.status === 401 && shouldRedirectOn401 && !isAuthEndpoint) {
        clearAuthSession();
        if (!onLoginPage) {
            const redirectTarget = encodeURIComponent(window.location.href);
            window.location.href = `login.html?redirect=${redirectTarget}`;
        }
        const authErr = new Error(payload?.message || 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại');
        authErr.status = 401;
        authErr.data = payload;
        throw authErr;
    }

    if (!response.ok || payload?.status === 'error') {
        const apiErr = new Error(payload?.message || `Yêu cầu thất bại (HTTP ${response.status})`);
        apiErr.status = response.status;
        apiErr.data = payload;
        throw apiErr;
    }

    return payload;
}

/**
 * Chống XSS khi hiển thị nội dung chuỗi lên HTML
 */
function escapeHtml(text) {
    if (text === null || text === undefined) return '';
    return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

/**
 * Đổi số giây thành định dạng MM:SS hoặc HH:MM:SS
 */
function formatTime(totalSeconds) {
    const sec = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    const hours = Math.floor(sec / 3600);
    const minutes = Math.floor((sec % 3600) / 60);
    const seconds = sec % 60;

    const mm = String(minutes).padStart(2, '0');
    const ss = String(seconds).padStart(2, '0');
    if (hours > 0) {
        return `${hours}:${mm}:${ss}`;
    }
    return `${mm}:${ss}`;
}

/**
 * Chuyển chuỗi thời gian ("20:50", "1:05:20" hoặc "1250") thành số giây
 */
function parseTimeToSeconds(input) {
    const value = String(input || '').trim();
    if (!value) return null;

    if (/^\d+$/.test(value)) {
        return parseInt(value, 10);
    }

    const parts = value.split(':').map((p) => p.trim());
    if (parts.some((p) => !/^\d+$/.test(p))) {
        return null;
    }

    if (parts.length === 2) {
        const [mins, secs] = parts.map(Number);
        if (secs >= 60) return null;
        return mins * 60 + secs;
    }

    if (parts.length === 3) {
        const [hrs, mins, secs] = parts.map(Number);
        if (mins >= 60 || secs >= 60) return null;
        return hrs * 3600 + mins * 60 + secs;
    }

    return null;
}

/**
 * Hiển thị thông báo Toast gọn đẹp ở góc dưới phải
 */
function showToast(message, type = 'success') {
    let container = document.getElementById('appToastContainer');
    if (!container) {
        container = document.createElement('div');
        container.id = 'appToastContainer';
        container.className = 'app-toast-container';
        document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `app-toast ${type === 'error' ? 'toast-error' : 'toast-success'}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transition = 'opacity 0.25s ease';
        setTimeout(() => toast.remove(), 260);
    }, 3000);
}
