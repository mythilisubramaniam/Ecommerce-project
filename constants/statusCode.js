/**
 * HTTP Status Code Constants
 * Standard HTTP status codes for consistent API responses
 */

const STATUS_CODE = {
    // Success responses (2xx)
    OK: 200,
    CREATED: 201,
    ACCEPTED: 202,
    NO_CONTENT: 204,
    
    // Redirection messages (3xx)
    MOVED_PERMANENTLY: 301,
    FOUND: 302,
    NOT_MODIFIED: 304,
    
    // Client error responses (4xx)
    BAD_REQUEST: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    METHOD_NOT_ALLOWED: 405,
    CONFLICT: 409,
    UNPROCESSABLE_ENTITY: 422,
    TOO_MANY_REQUESTS: 429,
    
    // Server error responses (5xx)
    INTERNAL_SERVER_ERROR: 500,
    NOT_IMPLEMENTED: 501,
    BAD_GATEWAY: 502,
    SERVICE_UNAVAILABLE: 503,
    GATEWAY_TIMEOUT: 504
};

// Helper to check if status code is success
STATUS_CODE.isSuccess = (code) => {
    return code >= 200 && code < 300;
};

// Helper to check if status code is error
STATUS_CODE.isError = (code) => {
    return code >= 400;
};

// Helper to check if status code is client error
STATUS_CODE.isClientError = (code) => {
    return code >= 400 && code < 500;
};

// Helper to check if status code is server error
STATUS_CODE.isServerError = (code) => {
    return code >= 500;
};

module.exports = STATUS_CODE;
