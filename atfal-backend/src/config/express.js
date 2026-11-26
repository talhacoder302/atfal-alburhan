const bodyParser = require('body-parser');
const cors = require('cors');
const express = require('express'),
    app = express(),
    cookieParser = require('cookie-parser'),
    router = require('../routes/index');
path = require('path')

const LOCALHOST_ORIGIN_REGEX = /^https?:\/\/(localhost|127\.0\.0\.1):\d+$/;

const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

app.use(cors({
    origin: (origin, callback) => {
        // Same-origin requests, curl, server-to-server, etc. have no Origin header.
        if (!origin) return callback(null, true);

        if (allowedOrigins.includes(origin)) return callback(null, true);

        // In development, tolerate the frontend landing on a different local port
        // (e.g. when 3000 is already taken) instead of hard-failing on CORS.
        if (process.env.NODE_ENV !== 'production' && LOCALHOST_ORIGIN_REGEX.test(origin)) {
            return callback(null, true);
        }

        return callback(new Error(`Origin ${origin} is not allowed by CORS`));
    },
    credentials: true,
    // Lets the frontend read the server-chosen filename on file downloads.
    exposedHeaders: ['Content-Disposition'],
}));

app.use(cookieParser());

app.use(express.static(path.join(__dirname, '../public')));


app.use(bodyParser.urlencoded({
    limit: '500mb',
    extended: true,
    parameterLimit: 50000
}));

app.use(bodyParser.json());
const imgDir = require('path').join(`${__root}`, '/public/files');

app.use((req, res, next) => {
    if (!["POST", "GET", "DELETE", "PUT", "PATCH", "OPTIONS"].includes(req.method)) res.status(403).json({ "message": "Mehtod Not allowed" });
    next();
});

app.use('/api/v1', router)
module.exports = app;
