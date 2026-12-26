/**
 * CDN gateway: serves https://cdn.<domain>/public/<blob> from a private Azure
 * Blob Storage container.
 *
 * Each request to Azure is signed here with a short-lived, read-only SAS for
 * that one blob. Neither the SAS nor the storage account name ever reaches the
 * client: response headers are an allowlist and errors use our own pages.
 *
 * Caching is not done in this file. Workers Cache (cache_options in
 * cloudflare_worker.tf) sits in front, honours the Cache-Control set below and
 * answers Range requests from the stored object.
 *
 * Bindings (cloudflare_worker.tf): AZ_STORAGE_ACCOUNT, AZ_STORAGE_ACCOUNT_KEY,
 * AZ_SAS_TTL_SECONDS, AZ_EDGE_TTL_SECONDS, AZ_BROWSER_TTL_SECONDS.
 */
import badRequestPage from './bad-request.html';
import forbiddenPage from './forbidden.html';
import internalErrorPage from './internal-error.html';
import notFoundPage from './not-found.html';
import unavailablePage from './unavailable.html';

// Everything else is refused: Azure adds containers of its own to the account,
// such as $logs and $blobchangefeed. The private data is in another account.
const PUBLIC_CONTAINER = 'public';

const ORIGIN_TIMEOUT_MS = 10_000;

// Short, so a file uploaded right after a 404 shows up soon.
const NOT_FOUND_CACHE = 'public, max-age=60';

const FORWARDED_REQUEST_HEADERS = [
  'Range',
  'If-Range',
  'If-None-Match',
  'If-Modified-Since',
];

const FORWARDED_RESPONSE_HEADERS = [
  'Accept-Ranges',
  'Content-Disposition',
  'Content-Encoding',
  'Content-Length',
  'Content-Range',
  'Content-Type',
  'ETag',
  'Last-Modified',
];

export default {
  async fetch(request, env) {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method Not Allowed', {
        status: 405,
        headers: { Allow: 'GET, HEAD', 'Cache-Control': 'no-store' },
      });
    }

    const url = new URL(request.url);

    const segments = decodePath(url.pathname);
    if (!segments || segments.length < 2) {
      return errorPage(request, 400, badRequestPage);
    }

    const [container, ...blob] = segments;
    if (container !== PUBLIC_CONTAINER) {
      return errorPage(request, 403, forbiddenPage);
    }

    if (!canBeStored(blob)) {
      return errorPage(request, 404, notFoundPage, NOT_FOUND_CACHE);
    }

    // The path and the query string are the cache key. Allowing one spelling per
    // blob keeps ?anything=random or //public///a from turning into unlimited
    // requests to Azure. The host is left out of the comparison: a client that
    // always sends "host:443" would be redirected forever.
    const path = `/${segments.map(encodeURIComponent).join('/')}`;
    if (request.url.replace(/^\w+:\/\/[^/]+/, '') !== path) {
      return new Response(null, {
        status: 301,
        headers: {
          Location: url.origin + path,
          // Browsers only: if the edge ever gave both spellings the same key,
          // a redirect stored there would point to itself.
          'Cache-Control': 'private, max-age=3600',
        },
      });
    }

    if (!env.AZ_STORAGE_ACCOUNT || !env.AZ_STORAGE_ACCOUNT_KEY) {
      console.error('Missing storage bindings');
      return errorPage(request, 500, internalErrorPage);
    }

    let signedUrl;
    try {
      signedUrl = await signBlobUrl(env, container, blob);
    } catch (error) {
      console.error('Could not sign the request:', error.name);
      return errorPage(request, 500, internalErrorPage);
    }

    let origin;
    try {
      origin = await fetch(signedUrl, {
        method: request.method,
        headers: pickHeaders(request.headers, FORWARDED_REQUEST_HEADERS),
        redirect: 'manual',
        signal: AbortSignal.timeout(ORIGIN_TIMEOUT_MS),
      });
    } catch (error) {
      // Only the name: the message can include the signed URL.
      console.error('Origin unreachable:', error.name);
      return errorPage(request, 502, unavailablePage);
    }

    if (origin.status === 404) {
      return errorPage(request, 404, notFoundPage, NOT_FOUND_CACHE);
    }

    if (origin.status === 416) {
      const headers = pickHeaders(origin.headers, ['Content-Range']);
      headers.set('Cache-Control', 'no-store');
      return new Response(null, { status: 416, headers });
    }

    // 200, 206 and 304 are answers. A 400 means that Azure does not accept the
    // name or a header the client sent. Anything else, a 403 included, is a
    // fault on our side (bad key, throttling, outage). No error here is cached.
    if (!origin.ok && origin.status !== 304) {
      console.error('Origin answered', origin.status, origin.headers.get('x-ms-error-code'));
      return origin.status === 400
        ? errorPage(request, 400, badRequestPage)
        : errorPage(request, 502, unavailablePage);
    }

    const headers = pickHeaders(origin.headers, FORWARDED_RESPONSE_HEADERS);
    headers.set(
      'Cache-Control',
      `public, max-age=${env.AZ_BROWSER_TTL_SECONDS}, s-maxage=${env.AZ_EDGE_TTL_SECONDS}`,
    );
    headers.set('X-Content-Type-Options', 'nosniff');

    const hasBody = request.method === 'GET' && origin.status !== 304;
    return new Response(hasBody ? origin.body : null, { status: origin.status, headers });
  },
};

/**
 * Split a URL path into decoded segments, or return null if it is malformed.
 * A segment that decodes to a separator or to a dot segment is refused, so a
 * request can never point outside the container it names. Control characters are
 * refused too, as Azure does.
 */
function decodePath(pathname) {
  try {
    const segments = pathname.split('/').filter(Boolean).map(decodeURIComponent);
    return segments.some((s) => s === '.' || s === '..' || /[/\\\p{Cc}]/u.test(s)) ? null : segments;
  } catch {
    return null;
  }
}

/**
 * Names that no blob can have. Azure drops the dots at the end of each segment
 * before it checks the signature, which then does not match, and that would look
 * like a fault of ours.
 * https://learn.microsoft.com/rest/api/storageservices/naming-and-referencing-containers--blobs--and-metadata
 */
function canBeStored(blob) {
  return blob.length <= 254 && blob.join('/').length <= 1024 && !blob.some((s) => s.endsWith('.'));
}

function pickHeaders(source, names) {
  const picked = new Headers();
  for (const name of names) {
    const value = source.get(name);
    if (value) picked.set(name, value);
  }
  return picked;
}

function errorPage(request, status, html, cacheControl = 'no-store') {
  return new Response(request.method === 'HEAD' ? null : html, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': cacheControl,
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

/**
 * Build the Azure URL for one blob, with a read-only service SAS.
 * https://learn.microsoft.com/rest/api/storageservices/create-service-sas
 */
async function signBlobUrl(env, container, blob) {
  const account = env.AZ_STORAGE_ACCOUNT;
  const now = Date.now();
  const sas = {
    sp: 'r',
    st: azureTime(now - 2 * 60 * 1000), // tolerate clock skew
    se: azureTime(now + Number(env.AZ_SAS_TTL_SECONDS) * 1000),
    spr: 'https',
    sv: '2022-11-02',
    sr: 'b',
  };

  // Field order is fixed by Azure. The path is signed decoded, sent encoded.
  const stringToSign = [
    sas.sp,
    sas.st,
    sas.se,
    `/blob/${account}/${container}/${blob.join('/')}`,
    '', // signed identifier
    '', // signed IP
    sas.spr,
    sas.sv,
    sas.sr,
    '', // snapshot time
    '', // encryption scope
    '', // rscc
    '', // rscd
    '', // rsce
    '', // rscl
    '', // rsct
  ].join('\n');

  const key = await crypto.subtle.importKey(
    'raw',
    Uint8Array.from(atob(env.AZ_STORAGE_ACCOUNT_KEY), (c) => c.charCodeAt(0)),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(stringToSign));
  const sig = btoa(String.fromCharCode(...new Uint8Array(signature)));

  const path = [container, ...blob].map(encodeURIComponent).join('/');
  return `https://${account}.blob.core.windows.net/${path}?${new URLSearchParams({ ...sas, sig })}`;
}

function azureTime(ms) {
  return `${new Date(ms).toISOString().slice(0, 19)}Z`;
}
