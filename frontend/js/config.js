// ============================================================================
// FILM ONLINE — Single Source of Truth for API Endpoint Config
// Tự động tương thích HTTP (localhost / IP LAN) và HTTPS (Hosting / VPS)
// ============================================================================

const FRONTEND_SEGMENT_INDEX = window.location.pathname.indexOf('/frontend');
const PROJECT_BASE_PATH =
    FRONTEND_SEGMENT_INDEX !== -1
        ? window.location.pathname.slice(0, FRONTEND_SEGMENT_INDEX)
        : '';

const BACKEND_ORIGIN =
    window.FILM_ONLINE_BACKEND_ORIGIN ||
    `${window.location.origin}${PROJECT_BASE_PATH}/backend`;

const API_BASE_URL = `${BACKEND_ORIGIN}/api`;
