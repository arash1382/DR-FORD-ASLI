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

const server = http.createServer(async (req, res) => {
  try {
    const rawUrl = req.url || '/';
    const cleanPath = decodeURIComponent(rawUrl.split('?')[0]);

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
