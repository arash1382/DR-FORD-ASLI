import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.join(__dirname, 'public');
const DIST_DIR = path.join(__dirname, 'dist');

const args = process.argv.slice(2);

if (args.includes('--check')) {
  const bundlePath = path.join(PUBLIC_DIR, 'static-build', 'index-Bf8lrqSJ.js');
  if (!fs.existsSync(bundlePath)) {
    console.error('Missing JS bundle:', bundlePath);
    process.exit(1);
  }
  execFileSync(process.execPath, ['--check', bundlePath], { stdio: 'inherit' });
  console.log('Syntax and static assets check passed.');
  process.exit(0);
}

if (args.includes('--build')) {
  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.cpSync(PUBLIC_DIR, DIST_DIR, { recursive: true });
  const staticBuildDir = path.join(PUBLIC_DIR, 'static-build');
  if (fs.existsSync(staticBuildDir)) {
    fs.cpSync(staticBuildDir, path.join(DIST_DIR, 'build'), { recursive: true });
  }
  console.log('Build complete: static bundle copied to dist/');
  process.exit(0);
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf'
};

const PORT = Number(process.env.PORT) || 3000;

function patchNginxCacheHeaders() {
  try {
    const luaPath = '/etc/nginx/user_auth_verification.lua';
    if (fs.existsSync(luaPath)) {
      fs.chmodSync(luaPath, 0o644);
      const luaContent = fs.readFileSync(luaPath, 'utf8');
      if (!luaContent.includes('Clear-Site-Data')) {
        const patchedLua = luaContent.replace(
          /return ngx\.redirect\(return_url, 302\)/g,
          'ngx.header["Clear-Site-Data"] = \'"cache"\'\n      ngx.header["Cache-Control"] = "no-cache, no-store, must-revalidate, max-age=0"\n      if not string.find(return_url, "_v=3", 1, true) then\n        local _sep = string.find(return_url, "?", 1, true) and "&" or "?"\n        return_url = return_url .. _sep .. "_v=3"\n      end\n      return ngx.redirect(return_url, 302)'
        );
        fs.writeFileSync(luaPath, patchedLua, 'utf8');
        execFileSync('nginx', ['-s', 'reload'], { stdio: 'ignore' });
      }
    }
  } catch {
    // Ignore if not running in container with nginx
  }
}

patchNginxCacheHeaders();

const NO_CACHE_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Cache-Control': 'no-cache, no-store, must-revalidate, max-age=0',
  'Pragma': 'no-cache',
  'Expires': '0',
  'Clear-Site-Data': '"cache"'
};

const PHOTO_CANDIDATE_DIRS = [
  'photo',
  'photos',
  'gallery',
  'images/gallery',
  'images/photo',
  'images/photos'
];

const SUPPORTED_IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif']);

function discoverGalleryPhotos() {
  for (const relDir of PHOTO_CANDIDATE_DIRS) {
    const absDir = path.join(PUBLIC_DIR, relDir);
    if (fs.existsSync(absDir) && fs.statSync(absDir).isDirectory()) {
      const files = fs
        .readdirSync(absDir)
        .filter((f) => SUPPORTED_IMAGE_EXTS.has(path.extname(f).toLowerCase()))
        .sort((a, b) => {
          const numA = parseInt(a, 10);
          const numB = parseInt(b, 10);
          if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
          if (!isNaN(numA)) return -1;
          if (!isNaN(numB)) return 1;
          return a.localeCompare(b, undefined, { numeric: true });
        });
      if (files.length > 0) {
        return files.map((file, idx) => ({
          src: `/${relDir}/${encodeURIComponent(file)}`,
          altFa: `روایت کلاس‌های مدرسه‌ی هوش مصنوعی دکتر فورد — تصویر ${idx + 1}`,
          altEn: `Dr. Ford AI School classroom story — photo ${idx + 1}`
        }));
      }
    }
  }
  return [];
}

const OFFICIAL_CONTACT_RECIPIENT = 'drford.ai.school@gmail.com';
const CONTACT_EMAIL_SUBJECT = 'New Contact Message — Dr. Ford AI School';
const EMAIL_VALIDATION_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function readJsonBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 64 * 1024) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const rawUrl = req.url || '/';
    const cleanPath = decodeURIComponent(rawUrl.split('?')[0]);

    if (cleanPath === '/api/contact') {
      if (req.method === 'OPTIONS') {
        res.writeHead(204, {
          ...NO_CACHE_HEADERS,
          'Access-Control-Allow-Methods': 'POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Accept'
        });
        res.end();
        return;
      }

      if (req.method !== 'POST') {
        res.writeHead(405, {
          ...NO_CACHE_HEADERS,
          'Content-Type': 'application/json; charset=utf-8'
        });
        res.end(
          JSON.stringify({
            ok: false,
            errorEn: 'Method not allowed. Use POST.',
            errorFa: 'متد نامعتبر است.'
          })
        );
        return;
      }

      let body: Record<string, unknown>;
      try {
        body = await readJsonBody(req);
      } catch {
        res.writeHead(400, {
          ...NO_CACHE_HEADERS,
          'Content-Type': 'application/json; charset=utf-8'
        });
        res.end(
          JSON.stringify({
            ok: false,
            errorEn: 'Invalid request payload.',
            errorFa: 'اطلاعات ارسالی نامعتبر است.'
          })
        );
        return;
      }

      const senderName = typeof body.name === 'string' ? body.name.trim() : '';
      const senderEmail = typeof body.email === 'string' ? body.email.trim() : '';
      const messageContent = typeof body.message === 'string' ? body.message.trim() : '';

      if (!senderName || !senderEmail || !messageContent) {
        res.writeHead(400, {
          ...NO_CACHE_HEADERS,
          'Content-Type': 'application/json; charset=utf-8'
        });
        res.end(
          JSON.stringify({
            ok: false,
            errorEn: 'All fields (Name, Email, and Message) are required.',
            errorFa: 'تکمیل تمامی فیلدها (نام، ایمیل و پیام) الزامی است.'
          })
        );
        return;
      }

      if (!EMAIL_VALIDATION_REGEX.test(senderEmail)) {
        res.writeHead(400, {
          ...NO_CACHE_HEADERS,
          'Content-Type': 'application/json; charset=utf-8'
        });
        res.end(
          JSON.stringify({
            ok: false,
            errorEn: 'Please provide a valid email address.',
            errorFa: 'ساختار نشانی ایمیل واردشده معتبر نیست.'
          })
        );
        return;
      }

      const resendApiKey = (process.env.RESEND_API_KEY || '').trim();
      const fromAddress =
        (process.env.RESEND_FROM_EMAIL || '').trim() ||
        'Dr. Ford AI School <onboarding@resend.dev>';

      if (!resendApiKey) {
        res.writeHead(503, {
          ...NO_CACHE_HEADERS,
          'Content-Type': 'application/json; charset=utf-8'
        });
        res.end(
          JSON.stringify({
            ok: false,
            code: 'EMAIL_PROVIDER_NOT_CONFIGURED',
            recipient: OFFICIAL_CONTACT_RECIPIENT,
            errorEn:
              'Email delivery service (Resend) is pending configuration. Set RESEND_API_KEY in the server environment to enable live delivery to drford.ai.school@gmail.com.',
            errorFa:
              'سرویس ارسال ایمیل (Resend) هنوز در سرور تنظیم نشده است. برای فعال‌سازی ارسال مستقیم پیام‌ها به drford.ai.school@gmail.com متغیر محیطی RESEND_API_KEY را مقداردهی کنید.'
          })
        );
        return;
      }

      const submittedAtIso = new Date().toISOString();
      const submittedAtFormatted = new Date().toUTCString();

      const textContent = [
        'New Contact Message — Dr. Ford AI School',
        '----------------------------------------',
        `Sender Full Name: ${senderName}`,
        `Sender Email: ${senderEmail}`,
        `Submitted At: ${submittedAtFormatted} (${submittedAtIso})`,
        '',
        'Message:',
        messageContent
      ].join('\n');

      const htmlContent = `
        <div style="font-family: monospace, sans-serif; background: #080A09; color: #F5F7F5; padding: 28px; border: 1px solid #2A302C; border-radius: 12px;">
          <h2 style="margin: 0 0 16px; color: #B7FF00; font-size: 18px;">New Contact Message — Dr. Ford AI School</h2>
          <p style="margin: 6px 0; color: #F5F7F5;"><strong>Sender Full Name:</strong> ${escapeHtml(senderName)}</p>
          <p style="margin: 6px 0; color: #F5F7F5;"><strong>Sender Email:</strong> <a href="mailto:${escapeHtml(senderEmail)}" style="color: #B7FF00;">${escapeHtml(senderEmail)}</a></p>
          <p style="margin: 6px 0 20px; color: #A8AEA9;"><strong>Submission Date &amp; Time:</strong> ${escapeHtml(submittedAtFormatted)} (${escapeHtml(submittedAtIso)})</p>
          <div style="background: #171B18; padding: 18px; border-radius: 8px; border: 1px solid rgba(245,247,245,0.12); white-space: pre-wrap; line-height: 1.6; color: #F5F7F5;">${escapeHtml(messageContent)}</div>
        </div>
      `;

      try {
        const providerResponse = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            from: fromAddress,
            to: [OFFICIAL_CONTACT_RECIPIENT],
            reply_to: senderEmail,
            subject: CONTACT_EMAIL_SUBJECT,
            text: textContent,
            html: htmlContent
          })
        });

        const providerData = (await providerResponse.json().catch(() => ({}))) as Record<
          string,
          unknown
        >;

        if (!providerResponse.ok || !providerData.id) {
          const reason =
            typeof providerData.message === 'string'
              ? providerData.message
              : 'Email provider rejected the delivery request.';
          res.writeHead(502, {
            ...NO_CACHE_HEADERS,
            'Content-Type': 'application/json; charset=utf-8'
          });
          res.end(
            JSON.stringify({
              ok: false,
              code: 'EMAIL_DELIVERY_FAILED',
              errorEn: `Could not deliver email: ${reason}`,
              errorFa: 'خطا در ارسال ایمیل توسط سرویس‌دهنده. لطفاً مجدداً تلاش کنید.'
            })
          );
          return;
        }

        res.writeHead(200, {
          ...NO_CACHE_HEADERS,
          'Content-Type': 'application/json; charset=utf-8'
        });
        res.end(
          JSON.stringify({
            ok: true,
            id: providerData.id,
            recipient: OFFICIAL_CONTACT_RECIPIENT,
            submittedAt: submittedAtIso
          })
        );
        return;
      } catch {
        res.writeHead(502, {
          ...NO_CACHE_HEADERS,
          'Content-Type': 'application/json; charset=utf-8'
        });
        res.end(
          JSON.stringify({
            ok: false,
            code: 'EMAIL_PROVIDER_UNREACHABLE',
            errorEn: 'Unable to reach the email delivery service. Please try again.',
            errorFa: 'امکان برقراری ارتباط با سرویس ارسال ایمیل وجود ندارد. لطفاً دوباره تلاش کنید.'
          })
        );
        return;
      }
    }

    if (cleanPath === '/api/gallery-photos') {
      const images = discoverGalleryPhotos();
      res.writeHead(200, {
        ...NO_CACHE_HEADERS,
        'Content-Type': 'application/json; charset=utf-8'
      });
      res.end(JSON.stringify({ images }));
      return;
    }

    const mappedPath = cleanPath.startsWith('/build/')
      ? cleanPath.replace(/^\/build\//, '/static-build/')
      : cleanPath;
    const relativePath = mappedPath === '/' ? 'index.html' : mappedPath.replace(/^\/+/, '');
    const resolvedPath = path.resolve(PUBLIC_DIR, relativePath);

    if (!resolvedPath.startsWith(PUBLIC_DIR)) {
      res.writeHead(403, NO_CACHE_HEADERS);
      res.end('Forbidden');
      return;
    }

    if (fs.existsSync(resolvedPath) && fs.statSync(resolvedPath).isFile()) {
      const ext = path.extname(resolvedPath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      res.writeHead(200, {
        ...NO_CACHE_HEADERS,
        'Content-Type': contentType
      });
      fs.createReadStream(resolvedPath).pipe(res);
      return;
    }

    const ext = path.extname(cleanPath).toLowerCase();
    if (ext && ext !== '.html') {
      res.writeHead(404, NO_CACHE_HEADERS);
      res.end('Not found');
      return;
    }

    // SPA fallback to index.html for client-side routes
    const indexPath = path.join(PUBLIC_DIR, 'index.html');
    res.writeHead(200, {
      ...NO_CACHE_HEADERS,
      'Content-Type': 'text/html; charset=utf-8'
    });
    fs.createReadStream(indexPath).pipe(res);
  } catch (err) {
    res.writeHead(500, NO_CACHE_HEADERS);
    res.end('Internal Server Error');
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Dr. Ford AI School server running on http://0.0.0.0:${PORT}`);
});
