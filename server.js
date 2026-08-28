const path = require('node:path');
const express = require('express');
const multer = require('multer');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const MAX_PHOTO_SIZE = 10 * 1024 * 1024;
const FRONTEND_FILE = path.join(
    __dirname,
    'attached_assets',
    'index_1787868621051_1787871471764_1787874060892_1_17878829733_1787887587561.html'
);

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_PHOTO_SIZE },
    fileFilter: (_req, file, callback) => {
        if (file.mimetype === 'image/png' || file.mimetype === 'image/jpeg') {
            callback(null, true);
            return;
        }
        callback(new Error('PHOTO_TYPE_INVALID'));
    }
});

app.use(express.static(path.join(__dirname)));
app.get('/', (_req, res) => res.sendFile(FRONTEND_FILE));

function sendJsonError(res, status, errorCode, error, extra = {}) {
    return res.status(status).json({
        ok: false,
        error_code: errorCode,
        error,
        ...extra
    });
}

async function sendResultToTelegram(req, res) {
    if (!process.env.BOT_TOKEN) {
        return sendJsonError(
            res,
            500,
            'BOT_TOKEN_MISSING',
            'Telegram BOT_TOKEN environment variable sozlanmagan.'
        );
    }

    const chatId = String(req.body?.chat_id || '').trim();
    if (!chatId) {
        return sendJsonError(res, 400, 'CHAT_ID_MISSING', 'chat_id yuborilishi shart.');
    }

    if (!req.file?.buffer) {
        return sendJsonError(res, 400, 'PHOTO_MISSING', 'photo fayli yuborilishi shart.');
    }

    const telegramForm = new FormData();
    telegramForm.append('chat_id', chatId);
    telegramForm.append(
        'photo',
        new Blob([req.file.buffer], { type: req.file.mimetype }),
        req.file.originalname || 'exam-assistant-result.png'
    );
    telegramForm.append('caption', 'Sizning imtihon natijangiz!');

    try {
        const telegramResponse = await fetch(
            `https://api.telegram.org/bot${process.env.BOT_TOKEN}/sendPhoto`,
            { method: 'POST', body: telegramForm }
        );
        const telegramBody = await telegramResponse.json().catch(() => ({}));

        if (!telegramResponse.ok || telegramBody.ok !== true) {
            return sendJsonError(
                res,
                502,
                'TELEGRAM_API_ERROR',
                telegramBody.description || 'Telegram API rasmni yuborishni rad etdi.',
                {
                    telegram_error_code: telegramBody.error_code || telegramResponse.status,
                    telegram_response: telegramBody
                }
            );
        }

        return res.json({
            ok: true,
            message: 'Natija rasmi Telegram botga yuborildi.',
            telegram_message_id: telegramBody.result?.message_id || null
        });
    } catch (error) {
        console.error('Telegram sendPhoto request failed:', error);
        return sendJsonError(
            res,
            502,
            'TELEGRAM_REQUEST_FAILED',
            'Telegram API bilan bog‘lanib bo‘lmadi.'
        );
    }
}

// Asosiy endpoint: multipart/form-data chat_id + photo qabul qiladi.
app.post('/api/send-result', upload.single('photo'), sendResultToTelegram);

// Eski frontend versiyasi uchun vaqtinchalik moslik aliasi.
app.post('/api/send-exam-result', upload.single('photo'), sendResultToTelegram);

app.use((error, _req, res, _next) => {
    if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
        return sendJsonError(res, 413, 'PHOTO_TOO_LARGE', 'Rasm hajmi 10 MB dan oshmasligi kerak.');
    }
    if (error?.message === 'PHOTO_TYPE_INVALID') {
        return sendJsonError(res, 415, 'PHOTO_TYPE_INVALID', 'Faqat PNG yoki JPEG rasm yuborish mumkin.');
    }
    console.error('Request error:', error);
    return sendJsonError(res, 500, 'INTERNAL_SERVER_ERROR', 'Serverda kutilmagan xatolik yuz berdi.');
});

app.listen(PORT, () => {
    console.log(`Exam Assistant server listening on port ${PORT}`);
});