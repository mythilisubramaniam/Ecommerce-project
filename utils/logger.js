// Simple logging utility with colored output

const colors = {
    reset: '\x1b[0m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    magenta: '\x1b[35m',
    cyan: '\x1b[36m'
};

const logger = {
    info: (message, data = null) => {
        console.log(`${colors.blue}[INFO]${colors.reset} ${message}`);
        if (data) console.log(data);
    },

    success: (message, data = null) => {
        console.log(`${colors.green}[SUCCESS]${colors.reset} ${message}`);
        if (data) console.log(data);
    },

    error: (message, error = null) => {
        console.error(`${colors.red}[ERROR]${colors.reset} ${message}`);
        if (error) {
            if (error.stack) {
                console.error(error.stack);
            } else {
                console.error(error);
            }
        }
    },

    warn: (message, data = null) => {
        console.warn(`${colors.yellow}[WARN]${colors.reset} ${message}`);
        if (data) console.warn(data);
    },

    debug: (message, data = null) => {
        if (process.env.NODE_ENV === 'development') {
            console.log(`${colors.magenta}[DEBUG]${colors.reset} ${message}`);
            if (data) console.log(data);
        }
    },

    request: (method, url, userId = null) => {
        const userInfo = userId ? ` [User: ${userId}]` : '';
        console.log(`${colors.cyan}[REQUEST]${colors.reset} ${method} ${url}${userInfo}`);
    }
};

module.exports = logger;
