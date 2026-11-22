const crypto = require('crypto');
const logger = require('../utils/logger');

const requestContext = (req, res, next) => {
    req.requestId = req.headers['x-request-id'] || crypto.randomUUID();
    res.setHeader('x-request-id', req.requestId);
    const originalJson = res.json.bind(res);
    res.json = (body = {}) => {
        if (res.statusCode >= 400 && body && typeof body === 'object') {
            body = {
                success: false,
                code: body.code || (res.statusCode >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR'),
                message: body.message || (res.statusCode >= 500 ? 'Internal server error.' : 'Request failed.'),
                ...body,
                requestId: body.requestId || req.requestId
            };
        }
        return originalJson(body);
    };
    res.on('finish', () => {
        if (res.statusCode >= 500 && !res.locals.errorLogged) {
            logger.error('legacy_request_failed', {
                requestId: req.requestId, method: req.method, path: req.originalUrl, status: res.statusCode
            });
        }
    });
    next();
};

const notFoundHandler = (req, res) => {
    res.status(404).json({ success: false, code: 'NOT_FOUND', message: 'Endpoint not found.', requestId: req.requestId });
};

const errorHandler = (error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = Number.isInteger(error.status) ? error.status : 500;
    res.locals.errorLogged = true;
    logger.error('request_failed', {
        requestId: req.requestId,
        method: req.method,
        path: req.originalUrl,
        status,
        code: error.code,
        error: error.message
    });
    res.status(status).json({
        success: false,
        code: error.code || 'INTERNAL_ERROR',
        message: status >= 500 ? 'Internal server error.' : error.message,
        ...(error.details ? { details: error.details } : {}),
        requestId: req.requestId
    });
};

module.exports = { requestContext, notFoundHandler, errorHandler };
