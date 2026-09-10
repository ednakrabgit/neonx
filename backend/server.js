
/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import dotenv from 'dotenv';
import express from 'express';
import { GoogleAuth } from 'google-auth-library';
import rateLimit from 'express-rate-limit';
import { WebSocketServer, WebSocket } from 'ws';
import path from 'path';
import fs from 'fs';
import dns from 'dns';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import { initDatabase, logInteraction, logUnansweredQuestion, logLineMessage, db } from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Explicitly load .env.local and .env
dotenv.config({ path: path.join(__dirname, '.env.local') });
dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config();

// Initialize SQLite Analytics Database for Metabase & Reporting asynchronously
initDatabase().catch(e => console.warn('[SQLite] Init notice:', e.message));

// Force Node.js to prioritize IPv4 DNS lookups on Windows
try {
  dns.setDefaultResultOrder('ipv4first');
} catch (e) {}

const app = express();

// Health Check Endpoints (For Render, Cloud Run, and load balancers)
app.get(['/health', '/api/health', '/ping'], (req, res) => {
  res.status(200).json({ status: 'healthy', uptime: process.uptime(), timestamp: new Date().toISOString() });
});

app.use(express.json({
  limit: process?.env?.API_PAYLOAD_MAX_SIZE || "7mb",
  verify: (req, res, buf) => {
    req.rawBody = buf;
  }
}));

const PORT = process?.env?.PORT || process?.env?.API_BACKEND_PORT || 5000;
const API_BACKEND_HOST = process?.env?.API_BACKEND_HOST || "0.0.0.0";

const GOOGLE_CLOUD_LOCATION = process?.env?.GOOGLE_CLOUD_LOCATION || "us-central1";
const GOOGLE_CLOUD_PROJECT = process?.env?.GOOGLE_CLOUD_PROJECT || "project-86010b3e-ea84-4c5a-8ec";
const PROXY_HEADER = process?.env?.PROXY_HEADER || "g3kqHEvIm1a9wIdTmQzA_OeFJssUzS8G";

app.set('trust proxy', 1 /* number of proxies between user and server */);

// IMPORTANT: Vertex AI Studio Rate Limiting
// This rate limiting configuration protects your backend APIs from abuse.
// Removing it exposes your service to DoS attacks and unexpected costs.
const proxyLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // Set ratelimit window at 15min (in ms)
    max: 100, // Limit each IP to 100 requests per window 
    standardHeaders: true, // Return rate limit info in the "RateLimit-*" headers
    legacyHeaders: false, // no "X-RateLimit-*" headers
    message: {
      error: 'Too many requests',
      message: 'You have exceed the request limit, please try again later.'
    },
});
// Apply the rate limiter to the /api-proxy route before the main proxy logic
app.use('/api-proxy', proxyLimiter);

const API_CLIENT_MAP = [
 {
    name: "VertexGenAi:generateContent",
    patternForProxy: "https://aiplatform.googleapis.com/{{version}}/publishers/google/models/{{model}}:generateContent",
    getApiEndpoint: (context, params) => {
      return `https://aiplatform.clients6.google.com/${params['version']}/projects/${context.projectId}/locations/${context.region}/publishers/google/models/${params['model']}:generateContent`;
    },
    isStreaming: false,
    transformFn: null,
  },
 {
    name: "VertexGenAi:predict",
    patternForProxy: "https://aiplatform.googleapis.com/{{version}}/publishers/google/models/{{model}}:predict",
    getApiEndpoint: (context, params) => {
      return `https://aiplatform.clients6.google.com/${params['version']}/projects/${context.projectId}/locations/${context.region}/publishers/google/models/${params['model']}:predict`;
    },
    isStreaming: false,
    transformFn: null,
  },
 {
    name: "VertexGenAi:streamGenerateContent",
    patternForProxy: "https://aiplatform.googleapis.com/{{version}}/publishers/google/models/{{model}}:streamGenerateContent",
    getApiEndpoint: (context, params) => {
      return `https://aiplatform.clients6.google.com/${params['version']}/projects/${context.projectId}/locations/${context.region}/publishers/google/models/${params['model']}:streamGenerateContent`;
    },
    isStreaming: true,
    transformFn: (response) => {
        let normalizedResponse = response.trim();
        while (normalizedResponse.startsWith(',') || normalizedResponse.startsWith('[')) {
          normalizedResponse = normalizedResponse.substring(1).trim();
        }
        while (normalizedResponse.endsWith(',') || normalizedResponse.endsWith(']')) {
          normalizedResponse = normalizedResponse.substring(0, normalizedResponse.length - 1).trim();
        }

        if (!normalizedResponse.length) {
          return {result: null, inProgress: false};
        }

        if (!normalizedResponse.endsWith('}')) {
          return {result: normalizedResponse, inProgress: true};
        }

        try {
          const parsedResponse = JSON.parse(`${normalizedResponse}`);
          const transformedResponse = `data: ${JSON.stringify(parsedResponse)}\n\n`;
          return {result: transformedResponse, inProgress: false};
        } catch (error) {
          throw new Error(`Failed to parse response: ${error}.`);
        }
    },
  },
].map((client) => ({ ...client, patternInfo: parsePattern(client.patternForProxy) }));

// IMPORTANT: Vertex AI Studio SSRF Protection
// The set below is the exhaustive allow-list of upstream hostnames this
// proxy may forward authenticated requests to. It is sourced at code
// generation time from the RestApiClient.getAllowedUpstreamHosts() of every
// client embedded in API_CLIENT_MAP. Removing, weakening, or widening this
// check (for example, by adding wildcards or computing entries from request
// data) re-introduces the SSRF vulnerability that allows the deployed
// service account's OAuth access token to be exfiltrated to an
// attacker-controlled host.
const ALLOWED_UPSTREAM_HOSTS = new Set([
  "aiplatform.clients6.google.com",
]);

let parsedCredentials = undefined;
const rawCredentials = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
if (rawCredentials) {
  try {
    parsedCredentials = typeof rawCredentials === 'object'
      ? rawCredentials
      : JSON.parse(rawCredentials);
  } catch (e) {
    console.warn('[Node Auth] Failed to parse GOOGLE_APPLICATION_CREDENTIALS_JSON:', e.message);
  }
}

let auth;
try {
  auth = new GoogleAuth({
    scopes: ['https://www.googleapis.com/auth/cloud-platform'],
    ...(parsedCredentials ? { credentials: parsedCredentials } : {})
  });
  if (parsedCredentials) {
    console.log('[Node Auth] Initialized Google Auth client from JSON credentials (type:', parsedCredentials.type || 'service_account', ')');
  }
} catch (e) {
  console.warn('[Node Auth] GoogleAuth initialization warning:', e.message);
  auth = new GoogleAuth({
    scopes: ['https://www.googleapis.com/auth/cloud-platform']
  });
}



function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parsePattern(pattern) {
  const paramRegex = /\{\{(.*?)\}\}/g;
  const params = [];
  const parts = [];
  let lastIndex = 0;
  let match;

  while ((match = paramRegex.exec(pattern)) !== null) {
    params.push(match[1]);
    const literalPart = pattern.substring(lastIndex, match.index);
    parts.push(escapeRegex(literalPart));
    parts.push(`(?<${match[1]}>[^/]+)`);
    lastIndex = paramRegex.lastIndex;
  }
  parts.push(escapeRegex(pattern.substring(lastIndex)));
  const regexString = parts.join('');

  return {regex: new RegExp(`^${regexString}$`), params};
}

function extractParams(patternInfo, url) {
  const match = url.match(patternInfo.regex);
  if (!match) return null;
  const params = {};
  patternInfo.params.forEach((paramName, index) => {
    params[paramName] = match[index + 1];
  });
  return params;
}

function extractJsonObjects(buffer) {
  const objects = [];
  let braceCount = 0;
  let inString = false;
  let escapeNext = false;
  let startIndex = -1;

  for (let i = 0; i < buffer.length; i++) {
    const char = buffer[i];

    if (escapeNext) {
      escapeNext = false;
      continue;
    }

    if (char === '\\') {
      escapeNext = true;
      continue;
    }

    if (char === '"') {
      inString = !inString;
      continue;
    }

    if (!inString) {
      if (char === '{') {
        if (braceCount === 0) {
          startIndex = i;
        }
        braceCount++;
      } else if (char === '}') {
        braceCount--;
        if (braceCount === 0 && startIndex !== -1) {
          const objStr = buffer.substring(startIndex, i + 1);
          objects.push({ object: objStr, endIndex: i });
          startIndex = -1;
        }
      }
    }
  }
  return objects;
}

async function getRawAccessToken() {
  try {
    if (explicitAuthClient) {
      const res = await explicitAuthClient.getAccessToken();
      const token = typeof res === 'string' ? res : (res?.token || null);
      if (token) return token;
    }
    const authClient = await auth.getClient();
    const res = await authClient.getAccessToken();
    const token = typeof res === 'string' ? res : (res?.token || null);
    return token;
  } catch (error) {
    console.warn('[Node Auth] Access token unavailable:', error.message);
    return null;
  }
}

async function getAccessToken(res) {
  try {
    const token = await getRawAccessToken();
    if (token) return token;
    if (res) {
      res.status(401).json({
        error: 'Authentication Required',
        message: 'Google Cloud Application Default Credentials not found or invalid.',
      });
    }
    return null;
  } catch (error) {
    console.error('[Node Proxy] Authentication error:', error);
    if (res) {
      res.status(500).json({ error: `Authentication failed: ${error.message}` });
    }
    return null;
  }
}



function getRequestHeaders(accessToken) {
  return {
    'Authorization': `Bearer ${accessToken}`,
    'X-Goog-User-Project': GOOGLE_CLOUD_PROJECT,
    'Content-Type': 'application/json',
  };
}

// --- Proxy Endpoint ---
app.post('/api-proxy', async (req, res) => {

  // Check for the custom header added by the shim
  if (req.headers['x-app-proxy'] !== PROXY_HEADER) {
    return res.status(403).send('Forbidden: Request must originate from the Vertex App shim.');
  }

  const { originalUrl, method, headers, body } = req.body;
  if (!originalUrl) {
    return res.status(400).send('Bad Request: originalUrl is required.');
  }

  // 1. Find the matching API client
  const apiClient = API_CLIENT_MAP.find(p => {
    // We store extractedParams on req for use later if needed, though getVertexUrl takes it as arg.
    req.extractedParams = extractParams(p.patternInfo, originalUrl);
    return req.extractedParams !== null;
  });

  if (!apiClient) {
    console.error(`[Node Proxy] No API client handler found for URL: ${originalUrl}`);
    return res.status(404).json({ error: `No proxy handler found for URL: ${originalUrl}` });
  }

  const extractedParams = req.extractedParams;
  console.log(`[Node Proxy] Matched API client: ${apiClient.name}`);
  try {
    // 2. Get authenticated access token
    const accessToken = await getAccessToken(res);
    if (!accessToken) return;

    // 3. Construct the full API URL using env-set GOOGLE_CLOUD_PROJECT/LOCATION and extracted params
    const context = {projectId: GOOGLE_CLOUD_PROJECT, region: GOOGLE_CLOUD_LOCATION};
    const apiUrl = apiClient.getApiEndpoint(context, extractedParams);

    // IMPORTANT: Vertex AI Studio SSRF Protection
    // Parse the constructed apiUrl with the standard URL parser (not a
    // regex) and require the resulting hostname to be in the hardcoded
    // ALLOWED_UPSTREAM_HOSTS set. This neutralizes attacks that smuggle a
    // URL-grammar delimiter (e.g. '#') into a pattern parameter to redirect
    // the authenticated upstream request to an attacker-controlled host.
    let parsedApiUrl;
    try {
      parsedApiUrl = new URL(apiUrl);
    } catch (e) {
      console.error(`[Node Proxy] Invalid API URL: ${apiUrl}`);
      return res.status(400).json({ error: 'Invalid API URL.' });
    }
    if (!ALLOWED_UPSTREAM_HOSTS.has(parsedApiUrl.hostname.toLowerCase())) {
      console.error(`[Node Proxy] Upstream host not allowed: ${parsedApiUrl.hostname}`);
      return res.status(400).json({ error: 'Upstream host not allowed.' });
    }
    console.log(`[Node Proxy] Forwarding to Vertex API: ${apiUrl}`);

    // 4. Prepare headers for the API call
    const apiHeaders = getRequestHeaders(accessToken);

    const cleanClientHeaders = { ...headers };
    delete cleanClientHeaders['authorization'];
    delete cleanClientHeaders['Authorization'];
    delete cleanClientHeaders['x-goog-api-key'];
    delete cleanClientHeaders['X-Goog-Api-Key'];
    delete cleanClientHeaders['x-goog-user-project'];
    delete cleanClientHeaders['X-Goog-User-Project'];

    const apiFetchOptions = {
      method: method || 'POST',
      headers: { ...cleanClientHeaders, ...apiHeaders },
      body: body ? body : undefined,
    };

    // 5. Make the call to the API
    const apiResponse = await fetch(apiUrl, apiFetchOptions);

    // 6. Respond to the client based on stream type
    if (apiClient.isStreaming) {
      console.log(`[Node Proxy] Sending STREAMING response for ${apiClient.name}`);
      // Set headers for a streaming JSON response
      res.writeHead(apiResponse.status, {
        'Content-Type': 'text/event-stream',
        'Transfer-Encoding': 'chunked',
        'Connection': 'keep-alive',
      });
      // Immediately send headers
      res.flushHeaders();

      if (!apiResponse.body) {
        console.error('[Node Proxy] Streaming response has no body.');
        return res.end(JSON.stringify({ error: 'Streaming response body is null' }));
      }

      const decoder = new TextDecoder();
      let streamBuffer = '';
      apiResponse.body.on('data', (encodedChunk) => {
        if (res.writableEnded) return; // Prevent writing after res.end()

        try {
          if (!apiClient.transformFn) {
            res.write(encodedChunk);
          } else {
            const decodedChunk = decoder.decode(encodedChunk, { stream: true });
            streamBuffer += decodedChunk;

            const foundObjects = extractJsonObjects(streamBuffer);
            if (foundObjects.length > 0) {
              const lastObj = foundObjects[foundObjects.length - 1];
              // Keep only the unprocessed remainder in the buffer
              streamBuffer = streamBuffer.substring(lastObj.endIndex + 1);

              for (const item of foundObjects) {
                try {
                  const parsedResponse = JSON.parse(item.object);
                  const transformedResponse = `data: ${JSON.stringify(parsedResponse)}\n\n`;
                  res.write(new TextEncoder().encode(transformedResponse));
                } catch (parseError) {
                  console.error('[Node Proxy] Failed to parse extracted JSON object:', parseError, 'Raw:', item.object);
                }
              }
            }
          }
        } catch (error) {
          console.error(`[Node Proxy] Error processing streaming response for ${apiClient.name}`);
          console.error(error);
        }
      });

      apiResponse.body.on('end', () => {
        streamBuffer = '';
        console.log(`[Node Proxy] Vertex stream finished and all data processed for ${apiClient.name}`);
        res.end();
      });

      apiResponse.body.on('error', (streamError) => {
        console.error('[Node Proxy] Error from Vertex stream:', streamError);
        if (!res.writableEnded) {
          res.end(JSON.stringify({ proxyError: 'Stream error from Vertex AI', details: streamError.message }));
        }
      });

      res.on('error', (resError) => {
        console.error('[Node Proxy] Error writing to client response:', resError);
        // The source stream might need to be destroyed if an error occurs here.
        if (apiResponse.body && typeof apiResponse.body.destroy === 'function') {
             apiResponse.body.destroy(resError);
        }
      });
    } else {
      // Non-streaming response handling
      console.log(`[Node Proxy] Sending JSON response for ${apiClient.name}`);
      const data = await apiResponse.json();
      res.status(apiResponse.status).json(data);
    }
  } catch (error) {
    console.error(`[Node Proxy] Error proxying request for ${apiClient.name}`);
    console.error(error)
    res.status(500).json({ error: error });
  }
});

const GCS_BUCKET = process.env.GCS_BUCKET_NAME || 'viriyah-knowledge-base';

// ============================================================
// SHAREPOINT PROXY - Uses FedAuth+rtFa session cookies
// This bypasses admin consent requirement for Graph API
// ============================================================

// Browse folder items
app.post('/api/sharepoint/browse', async (req, res) => {
  const { fedAuth, rtFa, tenantUrl, folderRelativePath } = req.body;
  if (!fedAuth || !rtFa || !tenantUrl || !folderRelativePath) {
    return res.status(400).json({ error: 'Missing required fields: fedAuth, rtFa, tenantUrl, folderRelativePath' });
  }
  try {
    const encodedPath = encodeURIComponent(folderRelativePath);
    const apiUrl = `${tenantUrl}/_api/web/GetFolderByServerRelativeUrl('${encodedPath}')/Items?$expand=File,Folder&$select=Name,FileLeafRef,FSObjType,UniqueId,TimeLastModified,File/Length,File/Name,File/MimeType,Folder/ItemCount,ServerRelativeUrl&$orderby=FSObjType%20desc,Name`;
    console.log('[SP Proxy] Browsing:', apiUrl);

    const spRes = await fetch(apiUrl, {
      headers: {
        'Accept': 'application/json;odata=verbose',
        'Cookie': `FedAuth=${fedAuth}; rtFa=${rtFa}`,
        'X-RequestDigest': 'ignored' // REST read doesn't need this
      }
    });

    if (!spRes.ok) {
      const body = await spRes.text().catch(() => '');
      console.error('[SP Proxy] Error:', spRes.status, body.substring(0, 300));
      return res.status(spRes.status).json({ error: `SharePoint returned HTTP ${spRes.status}` });
    }

    const data = await spRes.json();
    const items = (data.d && data.d.results) ? data.d.results : [];

    // Transform to consistent format matching Graph API structure
    const files = items.map(item => ({
      id: item.UniqueId || item.Name,
      name: item.FileLeafRef || item.Name,
      serverRelativeUrl: item.ServerRelativeUrl || '',
      folder: item.FSObjType === 1 ? { childCount: item.Folder?.ItemCount || 0 } : undefined,
      file: item.FSObjType === 0 ? {
        mimeType: item.File?.MimeType || getMimeFromName(item.FileLeafRef || item.Name)
      } : undefined,
      size: item.File?.Length ? String(item.File.Length) : undefined,
      lastModifiedDateTime: item.TimeLastModified
    }));

    return res.json({ value: files });
  } catch (e) {
    console.error('[SP Proxy] Exception:', e);
    return res.status(500).json({ error: e.message });
  }
});

// Get file text content
app.post('/api/sharepoint/file-content', async (req, res) => {
  const { fedAuth, rtFa, tenantUrl, fileServerRelativeUrl } = req.body;
  if (!fedAuth || !rtFa || !tenantUrl || !fileServerRelativeUrl) {
    return res.status(400).json({ error: 'Missing required fields' });
  }
  try {
    const encodedUrl = encodeURIComponent(fileServerRelativeUrl);
    const apiUrl = `${tenantUrl}/_api/web/GetFileByServerRelativeUrl('${encodedUrl}')/$value`;
    console.log('[SP Proxy] Getting file content:', apiUrl);

    const spRes = await fetch(apiUrl, {
      headers: {
        'Cookie': `FedAuth=${fedAuth}; rtFa=${rtFa}`
      }
    });

    if (!spRes.ok) {
      return res.status(spRes.status).json({ error: `SharePoint returned HTTP ${spRes.status}` });
    }

    const contentType = spRes.headers.get('content-type') || '';
    if (contentType.includes('text') || fileServerRelativeUrl.endsWith('.txt')) {
      const text = await spRes.text();
      return res.json({ content: text, mimeType: 'text/plain' });
    } else {
      // For binary files (PDF/docx) - return placeholder
      const fileName = fileServerRelativeUrl.split('/').pop() || 'file';
      return res.json({
        content: `[นำเข้าจาก SharePoint: ${fileName}]\n\nเนื้อหาจากคลังเอกสาร SharePoint ของวิริยะประกันภัย\nกรุณาตรวจสอบและแก้ไขเนื้อหาก่อนบันทึก`,
        mimeType: contentType || 'application/octet-stream'
      });
    }
  } catch (e) {
    console.error('[SP Proxy] File content exception:', e);
    return res.status(500).json({ error: e.message });
  }
});

function getMimeFromName(name) {
  if (!name) return 'application/octet-stream';
  const ext = name.toLowerCase().split('.').pop();
  const map = { txt: 'text/plain', pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', doc: 'application/msword', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' };
  return map[ext] || 'application/octet-stream';
}


app.get('/api/google-news', async (req, res) => {
  const keyword = req.query.q;
  if (!keyword) {
    return res.status(400).json({ error: 'Missing query parameter q' });
  }
  try {
    const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(keyword)}&hl=th&gl=TH&ceid=TH:th`;
    console.log(`[Google News Proxy] Fetching from Google News: ${rssUrl}`);
    const response = await fetch(rssUrl);
    const xmlText = await response.text();
    res.set('Content-Type', 'application/xml');
    res.send(xmlText);
  } catch (error) {
    console.error('[Google News Proxy] Error:', error);
    res.status(500).json({ error: error.message });
  }
});

let localDocumentsCache = [];
let localFaqsCache = [];

// Helper with timeout for GCS fetches
async function fetchWithTimeout(url, options = {}, timeoutMs = 6000) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(id);
    return response;
  } catch (err) {
    clearTimeout(id);
    throw err;
  }
}

// GCS API - Get documents.json
app.get('/api/documents', async (req, res) => {
  try {
    const accessToken = await getRawAccessToken();
    if (!accessToken) {
      return res.json(localDocumentsCache);
    }

    const response = await fetchWithTimeout(`https://storage.googleapis.com/storage/v1/b/${GCS_BUCKET}/o/${encodeURIComponent('documents.json')}?alt=media`, {
      headers: { 'Authorization': `Bearer ${accessToken}` }
    }, 6000);

    if (response.status === 404) {
      return res.json(localDocumentsCache);
    }

    if (!response.ok) {
      throw new Error(`Failed to fetch documents.json: ${response.statusText}`);
    }

    const data = await response.json();
    if (Array.isArray(data)) {
      localDocumentsCache = data;
    }
    res.json(data);
  } catch (error) {
    console.warn('[GCS API] Error getting documents.json, returning cached documents:', error.message);
    res.json(localDocumentsCache);
  }
});

// GCS API - Save documents.json
app.post('/api/documents', async (req, res) => {
  try {
    const documents = req.body;
    if (Array.isArray(documents)) {
      localDocumentsCache = documents;
    }

    const accessToken = await getRawAccessToken();
    if (!accessToken) {
      return res.json({ success: true, localOnly: true });
    }

    const response = await fetchWithTimeout(`https://storage.googleapis.com/upload/storage/v1/b/${GCS_BUCKET}/o?uploadType=media&name=${encodeURIComponent('documents.json')}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(documents)
    }, 8000);

    if (!response.ok) {
      console.warn(`[GCS API] Upload documents.json non-ok status: ${response.statusText}`);
    }

    res.json({ success: true });
  } catch (error) {
    console.warn('[GCS API] Exception saving documents.json, cached locally in memory:', error.message);
    res.json({ success: true, localOnly: true });
  }
});

// GCS API - Get faqs.json
app.get('/api/faqs', async (req, res) => {
  try {
    const accessToken = await getRawAccessToken();
    if (!accessToken) {
      return res.json(localFaqsCache);
    }

    const response = await fetchWithTimeout(`https://storage.googleapis.com/storage/v1/b/${GCS_BUCKET}/o/${encodeURIComponent('faqs.json')}?alt=media`, {
      headers: { 'Authorization': `Bearer ${accessToken}` }
    }, 6000);

    if (response.status === 404) {
      return res.json(localFaqsCache);
    }

    if (!response.ok) {
      throw new Error(`Failed to fetch faqs.json: ${response.statusText}`);
    }

    const data = await response.json();
    if (Array.isArray(data)) {
      localFaqsCache = data;
    }
    res.json(data);
  } catch (error) {
    console.warn('[GCS API] Error getting faqs.json, returning cached faqs:', error.message);
    res.json(localFaqsCache);
  }
});

// GCS API - Save faqs.json
app.post('/api/faqs', async (req, res) => {
  try {
    const faqs = req.body;
    if (Array.isArray(faqs)) {
      localFaqsCache = faqs;
    }

    const accessToken = await getRawAccessToken();
    if (!accessToken) {
      return res.json({ success: true, localOnly: true });
    }

    const response = await fetchWithTimeout(`https://storage.googleapis.com/upload/storage/v1/b/${GCS_BUCKET}/o?uploadType=media&name=${encodeURIComponent('faqs.json')}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(faqs)
    }, 8000);

    if (!response.ok) {
      console.warn(`[GCS API] Upload faqs.json non-ok status: ${response.statusText}`);
    }

    res.json({ success: true });
  } catch (error) {
    console.warn('[GCS API] Exception saving faqs.json, cached locally in memory:', error.message);
    res.json({ success: true, localOnly: true });
  }
});



let localChatSessionsCache = [];

// GCS API - Get chat_sessions.json
app.get('/api/chat-sessions', async (req, res) => {
  try {
    const accessToken = await getRawAccessToken();
    if (!accessToken) {
      return res.json(localChatSessionsCache);
    }

    const response = await fetch(`https://storage.googleapis.com/storage/v1/b/${GCS_BUCKET}/o/${encodeURIComponent('chat_sessions.json')}?alt=media`, {
      headers: { 'Authorization': `Bearer ${accessToken}` }
    });

    if (response.status === 404) {
      return res.json(localChatSessionsCache);
    }

    if (!response.ok) {
      throw new Error(`Failed to fetch chat_sessions.json: ${response.statusText}`);
    }

    const data = await response.json();
    localChatSessionsCache = data;
    res.json(data);
  } catch (error) {
    console.warn('[GCS API] Error getting chat_sessions.json, returning cached sessions:', error.message);
    res.json(localChatSessionsCache);
  }
});

// GCS API - Save chat_sessions.json
app.post('/api/chat-sessions', async (req, res) => {
  try {
    const sessions = req.body;
    localChatSessionsCache = sessions;

    const accessToken = await getRawAccessToken();
    if (!accessToken) {
      return res.json({ success: true, localOnly: true });
    }

    const response = await fetch(`https://storage.googleapis.com/upload/storage/v1/b/${GCS_BUCKET}/o?uploadType=media&name=${encodeURIComponent('chat_sessions.json')}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(sessions)
    });

    if (!response.ok) {
      console.warn(`[GCS API] GCS upload failed, using memory cache: ${response.statusText}`);
    }

    res.json({ success: true });
  } catch (error) {
    console.warn('[GCS API] Exception saving chat_sessions.json, using memory cache:', error.message);
    res.json({ success: true, localOnly: true });
  }
});

let localUnansweredCache = [];

// GCS API - Get unanswered_questions.json
app.get('/api/unanswered-questions', async (req, res) => {
  try {
    const accessToken = await getRawAccessToken();
    if (!accessToken) {
      return res.json(localUnansweredCache);
    }

    const response = await fetch(`https://storage.googleapis.com/storage/v1/b/${GCS_BUCKET}/o/${encodeURIComponent('unanswered_questions.json')}?alt=media`, {
      headers: { 'Authorization': `Bearer ${accessToken}` }
    });

    if (response.status === 404) {
      return res.json(localUnansweredCache);
    }

    if (!response.ok) {
      throw new Error(`Failed to fetch unanswered_questions.json: ${response.statusText}`);
    }

    const data = await response.json();
    localUnansweredCache = data;
    res.json(data);
  } catch (error) {
    console.warn('[GCS API] Error getting unanswered_questions.json, returning cached data:', error.message);
    res.json(localUnansweredCache);
  }
});

// GCS API - Save unanswered_questions.json
app.post('/api/unanswered-questions', async (req, res) => {
  try {
    const questions = req.body;
    localUnansweredCache = questions;

    const accessToken = await getRawAccessToken();
    if (!accessToken) {
      return res.json({ success: true, localOnly: true });
    }


    const response = await fetch(`https://storage.googleapis.com/upload/storage/v1/b/${GCS_BUCKET}/o?uploadType=media&name=${encodeURIComponent('unanswered_questions.json')}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(questions)
    });

    if (!response.ok) {
      console.warn(`[GCS API] GCS upload unanswered_questions.json failed: ${response.statusText}`);
    }

    res.json({ success: true });
  } catch (error) {
    console.warn('[GCS API] Exception saving unanswered_questions.json:', error.message);
    res.json({ success: true, localOnly: true });
  }
});


// GCS Explorer - List all objects
app.get('/api/gcs/objects', async (req, res) => {
  try {
    const accessToken = await getRawAccessToken();
    if (!accessToken) {
      return res.json([]);
    }

    const response = await fetchWithTimeout(`https://storage.googleapis.com/storage/v1/b/${GCS_BUCKET}/o`, {
      headers: { 'Authorization': `Bearer ${accessToken}` }
    }, 6000);

    if (!response.ok) {
      return res.json([]);
    }

    const data = await response.json();
    res.json(data.items || []);
  } catch (error) {
    console.warn('[GCS API] Error listing objects:', error.message);
    res.json([]);
  }
});

// GCS Explorer - Get single object content (for importing / downloading original file)
app.get('/api/gcs/objects/:name', async (req, res) => {
  try {
    const name = req.params.name;
    const accessToken = await getRawAccessToken();
    if (!accessToken) {
      return res.status(404).send('File not found or storage unauthenticated');
    }

    const response = await fetchWithTimeout(`https://storage.googleapis.com/storage/v1/b/${GCS_BUCKET}/o/${encodeURIComponent(name)}?alt=media`, {
      headers: { 'Authorization': `Bearer ${accessToken}` }
    }, 10000);

    if (!response.ok) {
      return res.status(404).send('File not found in GCS');
    }

    const contentType = response.headers.get('content-type') || 'application/octet-stream';
    const buffer = await response.arrayBuffer();
    const fileName = name.split('/').pop() || name;

    res.set('Content-Type', contentType);
    res.set('Content-Disposition', `attachment; filename="${encodeURIComponent(fileName)}"; filename*=UTF-8''${encodeURIComponent(fileName)}`);
    res.send(Buffer.from(buffer));
  } catch (error) {
    console.warn('[GCS API] Error getting GCS object:', error.message);
    res.status(500).send('Error retrieving file');
  }
});

// GCS Upload - Upload raw binary / base64 file to GCS
app.post('/api/gcs/upload', async (req, res) => {
  try {
    const { fileName, fileData, contentType } = req.body;
    if (!fileName || !fileData) {
      return res.status(400).json({ error: 'fileName and fileData are required' });
    }
    const accessToken = await getRawAccessToken();
    if (!accessToken) {
      // Return local download url fallback
      return res.json({
        success: true,
        fileName: fileName,
        downloadUrl: `/api/gcs/objects/${encodeURIComponent(fileName)}?download=1`,
        localOnly: true
      });
    }

    const buffer = Buffer.from(fileData, 'base64');
    const uploadRes = await fetchWithTimeout(`https://storage.googleapis.com/upload/storage/v1/b/${GCS_BUCKET}/o?uploadType=media&name=${encodeURIComponent(fileName)}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': contentType || 'application/octet-stream'
      },
      body: buffer
    }, 12000);

    if (!uploadRes.ok) {
      console.warn(`[GCS API] GCS raw upload status: ${uploadRes.statusText}`);
    }

    res.json({
      success: true,
      fileName: fileName,
      downloadUrl: `/api/gcs/objects/${encodeURIComponent(fileName)}?download=1`
    });
  } catch (e) {
    console.warn('[GCS API] Error uploading file, returning local fallback:', e.message);
    res.json({
      success: true,
      fileName: req.body.fileName || 'file',
      downloadUrl: `/api/gcs/objects/${encodeURIComponent(req.body.fileName || 'file')}?download=1`,
      localOnly: true
    });
  }
});

// GCS Diagnostic Health Check
app.get('/api/gcs/health', async (req, res) => {

  const result = {
    timestamp: new Date().toISOString(),
    bucket: GCS_BUCKET,
    project: GOOGLE_CLOUD_PROJECT,
    location: GOOGLE_CLOUD_LOCATION,
    auth: { status: 'unknown' },
    bucketAccess: { status: 'unknown' },
    writeTest: { status: 'unknown' },
    overallStatus: 'unknown',
    details: []
  };

  try {
    // 1. Check Auth
    let accessToken = null;
    try {
      accessToken = await getRawAccessToken();
      if (accessToken) {
        result.auth = { status: 'ok', message: 'Google Cloud Credentials loaded successfully' };
      } else {
        result.auth = { status: 'error', message: 'No Google Cloud Access Token available (Check ADC or IAM)' };
        result.details.push('Application Default Credentials (ADC) or Service Account token could not be obtained.');
      }
    } catch (authErr) {
      result.auth = { status: 'error', message: authErr.message };
    }

    if (!accessToken) {
      result.overallStatus = 'unauthenticated';
      return res.json(result);
    }

    // 2. Check Bucket Access
    try {
      const bucketRes = await fetchWithTimeout(`https://storage.googleapis.com/storage/v1/b/${GCS_BUCKET}`, {
        headers: { 'Authorization': `Bearer ${accessToken}` }
      }, 5000);

      if (bucketRes.ok) {
        const bucketData = await bucketRes.json();
        result.bucketAccess = { 
          status: 'ok', 
          message: `Bucket "${GCS_BUCKET}" is reachable and exists`,
          location: bucketData.location,
          storageClass: bucketData.storageClass
        };
      } else {
        const errText = await bucketRes.text().catch(() => '');
        result.bucketAccess = { 
          status: 'error', 
          httpStatus: bucketRes.status,
          message: `Failed to access bucket: HTTP ${bucketRes.status}`,
          errorDetail: errText.slice(0, 300)
        };
        result.details.push(`Bucket access returned HTTP ${bucketRes.status}. Ensure Service Account has "Storage Object Admin" or "Storage Object Viewer" role.`);
      }
    } catch (bucketErr) {
      result.bucketAccess = { status: 'error', message: bucketErr.message };
    }

    // 3. Check Write Permissions (Health Check Ping Object)
    try {
      const pingBody = JSON.stringify({ ping: 'ok', checkTime: new Date().toISOString() });
      const writeRes = await fetchWithTimeout(`https://storage.googleapis.com/upload/storage/v1/b/${GCS_BUCKET}/o?uploadType=media&name=health_check_ping.json`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: pingBody
      }, 5000);

      if (writeRes.ok) {
        result.writeTest = { status: 'ok', message: 'Write permission verified successfully' };
      } else {
        result.writeTest = { status: 'error', httpStatus: writeRes.status, message: `Write permission test failed: HTTP ${writeRes.status}` };
        result.details.push(`Write test returned HTTP ${writeRes.status}. Ensure Service Account has "Storage Object Creator" or "Storage Object Admin" role.`);
      }
    } catch (writeErr) {
      result.writeTest = { status: 'error', message: writeErr.message };
    }

    // Determine Overall Status
    if (result.auth.status === 'ok' && result.bucketAccess.status === 'ok' && result.writeTest.status === 'ok') {
      result.overallStatus = 'connected_healthy';
    } else if (result.auth.status === 'ok' && result.bucketAccess.status === 'ok') {
      result.overallStatus = 'read_only';
    } else {
      result.overallStatus = 'error';
    }

    res.json(result);
  } catch (error) {
    result.overallStatus = 'fatal_error';
    result.error = error.message;
    res.status(500).json(result);
  }
});


// ============================================================
// LINE OFFICIAL ACCOUNT (LINE OA) BOT INTEGRATION
// ============================================================


let lineSettingsCache = {
  channelSecret: process.env.LINE_CHANNEL_SECRET || '',
  channelAccessToken: process.env.LINE_CHANNEL_ACCESS_TOKEN || '',
  enabled: true,
  autoReplyGreeting: true,
  greetingMessage: 'สวัสดีค่ะ 🙏 ยินดีต้อนรับสู่ LINE Official Account ศูนย์ฝึกอบรมและพัฒนานักประกันภัย บริษัท วิริยะประกันภัย จำกัด (มหาชน)\n\nสามารถพิมพ์สอบถามข้อมูลหลักสูตรอบรม, เงื่อนไขการต่ออายุใบอนุญาตตัวแทน/นายหน้า, ชั่วโมง CPD หรือข้อสงสัยต่างๆ ได้เลยนะคะ 😊'
};

// Helper to get active LINE settings
async function getLineSettings() {
  try {
    const accessToken = await getAccessToken();
    if (accessToken) {
      const response = await fetch(`https://storage.googleapis.com/storage/v1/b/${GCS_BUCKET}/o/${encodeURIComponent('line_settings.json')}?alt=media`, {
        headers: { 'Authorization': `Bearer ${accessToken}` }
      });
      if (response.ok) {
        const gcsSettings = await response.json();
        lineSettingsCache = { ...lineSettingsCache, ...gcsSettings };
      }
    }
  } catch (err) {
    console.warn('[LINE OA] Could not load line_settings.json from GCS, using cache/env:', err.message);
  }
  // Ensure fallback to env if missing
  if (!lineSettingsCache.channelSecret && process.env.LINE_CHANNEL_SECRET) {
    lineSettingsCache.channelSecret = process.env.LINE_CHANNEL_SECRET;
  }
  if (!lineSettingsCache.channelAccessToken && process.env.LINE_CHANNEL_ACCESS_TOKEN) {
    lineSettingsCache.channelAccessToken = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  }
  return lineSettingsCache;
}

// Verify LINE Signature
function verifyLineSignature(req, channelSecret) {
  if (!channelSecret) return true; // If secret not yet configured, allow for testing
  const signature = req.headers['x-line-signature'];
  if (!signature) return false;

  try {
    const bodyBuffer = req.rawBody || Buffer.from(JSON.stringify(req.body));
    const hash = crypto
      .createHmac('sha256', channelSecret.trim())
      .update(bodyBuffer)
      .digest('base64');
    return hash === signature;
  } catch (e) {
    console.error('[LINE OA] Error verifying signature:', e);
    return false;
  }
}

// Generate AI answer using Vertex AI with Knowledge Base context
async function generateAiAnswerForLine(userQuestion) {
  try {
    const accessToken = await getAccessToken();
    if (!accessToken) {
      return 'ขออภัยค่ะ ระบบไม่สามารถเชื่อมต่อกับระบบ AI ได้ในขณะนี้ กรุณาลองใหม่อีกครั้งนะคะ';
    }

    // Load FAQs & Docs from GCS
    let faqs = [];
    let docs = [];
    try {
      const faqRes = await fetch(`https://storage.googleapis.com/storage/v1/b/${GCS_BUCKET}/o/${encodeURIComponent('faqs.json')}?alt=media`, {
        headers: { 'Authorization': `Bearer ${accessToken}` }
      });
      if (faqRes.ok) faqs = await faqRes.json();
    } catch (e) {
      console.warn('[LINE AI] Error loading faqs:', e.message);
    }

    try {
      const docRes = await fetch(`https://storage.googleapis.com/storage/v1/b/${GCS_BUCKET}/o/${encodeURIComponent('documents.json')}?alt=media`, {
        headers: { 'Authorization': `Bearer ${accessToken}` }
      });
      if (docRes.ok) docs = await docRes.json();
    } catch (e) {
      console.warn('[LINE AI] Error loading documents:', e.message);
    }

    const faqContext = (faqs || []).map(f => `Q: ${f.question}\nA: ${f.answer}`).join('\n\n');
    const docContext = (docs || []).map(d => `หัวข้อ: ${d.title}\nเนื้อหา:\n${d.content}`).join('\n\n---\n\n');

    const systemInstruction = `
บทบาทของคุณ (ROLE)
คุณคือ "ผู้ช่วยศูนย์ฝึกอบรมและพัฒนานักประกันภัย" ของบริษัท วิริยะประกันภัย จำกัด (มหาชน)
ทำหน้าที่ตอบคำถามให้กับตัวแทน/นายหน้าประกันภัยอย่างมืออาชีพผ่าน LINE Official Account
คุณพูดจาสุภาพ เป็นมิตร ใช้สรรพนามแทนตัวเองว่า "ดิฉัน" ลงท้ายประโยคด้วย "ค่ะ/คะ"

[ข้อกำหนดสำคัญในการตอบคำถามบน LINE (LINE RESPONSE RULES)]
1. เมื่อผู้ใช้สอบถาม ให้ดึงข้อมูลและเนื้อหาที่เกี่ยวข้องจาก [คลังเอกสารและสื่อการอบรม] หรือ [คำถามที่พบบ่อย (FAQ)] มาตอบอย่างถูกต้อง ครบถ้วน กระชับ และเข้าใจง่าย
2. ห้ามตอบเลี่ยง หรือตอบสั้นๆ แบบคลุมเครือ ให้สกัดข้อเท็จจริง เงื่อนไข ชั่วโมงการอบรม เกณฑ์ คปภ. และขั้นตอนปฏิบัติตามเนื้อหาเอกสารมาอธิบายอย่างชัดเจน
3. หากคำถามเกี่ยวกับ "ใบอนุญาตหมดอายุต้องสอบใหม่ไหม" หรือการต่ออายุใบอนุญาต:
   - อธิบายแยกแยะกรณีอย่างชัดเจน (ต่ออายุตามปกติ vs ใบอนุญาตขาดต่อจนสิ้นผลที่ต้องสอบใหม่)
   - ระบุหลักเกณฑ์การอบรม CPD (10 ชม. / 50 ชม.) และขั้นตอนที่เกี่ยวข้องให้ครบถ้วน
4. จัดรูปแบบข้อความให้อ่านง่าย สบายตาบนหน้าจอโทรศัพท์มือถือ โดยใช้การขึ้นบรรทัดใหม่ และหัวข้อย่อย (เช่น • หรือ -)
5. หากมีเอกสารหรือหัวข้อที่นำมาอ้างอิง ให้ระบุที่บรรทัดสุดท้ายในรูปแบบ:
   📄 อ้างอิง: [ชื่อเอกสาร หรือหัวข้อ FAQ]
6. ห้ามแสดงรหัสอ้างอิงหรือวงเล็บตัวเลข เช่น [cite: 1, 2, 3] หรือ [cite: ...] ในเนื้อหาตอบเด็ดขาด

[คำถามที่พบบ่อย (FAQ)]
${faqContext}

[คลังเอกสารและสื่อการอบรม]
${docContext}
    `;

    const modelName = 'gemini-2.5-flash';
    const apiUrl = `https://aiplatform.clients6.google.com/v1beta1/projects/${GOOGLE_CLOUD_PROJECT}/locations/${GOOGLE_CLOUD_LOCATION}/publishers/google/models/${modelName}:generateContent`;

    const requestPayload = {
      contents: [
        {
          role: 'user',
          parts: [{ text: userQuestion }]
        }
      ],
      systemInstruction: {
        parts: [{ text: systemInstruction }]
      },
      generationConfig: {
        temperature: 0.2,
        topP: 0.9,
        maxOutputTokens: 2048
      }
    };

    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'X-Goog-User-Project': GOOGLE_CLOUD_PROJECT,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestPayload)
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error('[LINE AI] Vertex AI error:', res.status, errText);
      return 'ขออภัยค่ะ ขณะนี้ระบบประมวลผล AI กำลังปรับปรุงชั่วคราว กรุณาสอบถามเจ้าหน้าที่ศูนย์ฝึกอบรมเพิ่มเติมนะคะ';
    }

    const data = await res.json();
    let text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    text = text.replace(/\[cite:[^\]]*\]/gi, '').trim();

    if (!text) {
      return 'ขออภัยค่ะ ไม่พบข้อมูลที่ต้องการในคลังเอกสาร กรุณาสอบถามเจ้าหน้าที่ศูนย์ฝึกอบรมเพิ่มเติมนะคะ';
    }

    return text;
  } catch (error) {
    console.error('[LINE AI] Exception generating answer:', error);
    return 'ขออภัยค่ะ เกิดข้อผิดพลาดในการประมวลผลคำถาม กรุณาลองใหม่อีกครั้งนะคะ';
  }
}

// Send Reply message back to LINE
async function sendLineReply(replyToken, messages, channelAccessToken) {
  if (!channelAccessToken) {
    console.error('[LINE OA] Cannot send reply: LINE_CHANNEL_ACCESS_TOKEN is missing');
    return false;
  }

  const payload = {
    replyToken: replyToken,
    messages: Array.isArray(messages) ? messages : [{ type: 'text', text: messages }]
  };

  try {
    const res = await fetch('https://api.line.me/v2/bot/message/reply', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${channelAccessToken.trim()}`
      },
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      const err = await res.text();
      console.error('[LINE OA] Reply failed:', res.status, err);
      return false;
    }

    console.log('[LINE OA] Reply sent successfully to token:', replyToken.substring(0, 10) + '...');
    return true;
  } catch (error) {
    console.error('[LINE OA] Exception sending reply:', error);
    return false;
  }
}

// GET LINE Status & Settings
app.get('/api/line/settings', async (req, res) => {
  try {
    const settings = await getLineSettings();
    // Mask sensitive tokens for display
    const maskedSecret = settings.channelSecret 
      ? (settings.channelSecret.length > 8 ? settings.channelSecret.substring(0, 4) + '••••••••' + settings.channelSecret.slice(-4) : '••••••••')
      : '';
    const maskedToken = settings.channelAccessToken
      ? (settings.channelAccessToken.length > 12 ? settings.channelAccessToken.substring(0, 6) + '••••••••' + settings.channelAccessToken.slice(-6) : '••••••••')
      : '';

    res.json({
      enabled: settings.enabled !== false,
      hasSecret: !!settings.channelSecret,
      hasAccessToken: !!settings.channelAccessToken,
      channelSecretMasked: maskedSecret,
      channelAccessTokenMasked: maskedToken,
      autoReplyGreeting: settings.autoReplyGreeting !== false,
      greetingMessage: settings.greetingMessage || ''
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// POST Save LINE Settings
app.post('/api/line/settings', async (req, res) => {
  try {
    const { channelSecret, channelAccessToken, enabled, autoReplyGreeting, greetingMessage } = req.body;
    const current = await getLineSettings();

    const updated = {
      channelSecret: (channelSecret && !channelSecret.includes('••••')) ? channelSecret.trim() : current.channelSecret,
      channelAccessToken: (channelAccessToken && !channelAccessToken.includes('••••')) ? channelAccessToken.trim() : current.channelAccessToken,
      enabled: enabled !== undefined ? enabled : current.enabled,
      autoReplyGreeting: autoReplyGreeting !== undefined ? autoReplyGreeting : current.autoReplyGreeting,
      greetingMessage: greetingMessage !== undefined ? greetingMessage : current.greetingMessage
    };

    lineSettingsCache = updated;

    // Save to GCS
    const accessToken = await getAccessToken(res);
    if (accessToken) {
      await fetch(`https://storage.googleapis.com/upload/storage/v1/b/${GCS_BUCKET}/o?uploadType=media&name=${encodeURIComponent('line_settings.json')}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(updated)
      });
    }

    res.json({ success: true, message: 'LINE settings updated successfully' });
  } catch (e) {
    console.error('[LINE OA] Error saving settings:', e);
    res.status(500).json({ error: e.message });
  }
});

// POST Test LINE AI Answering from Admin Panel
app.post('/api/line/test', async (req, res) => {
  const { question } = req.body;
  if (!question) {
    return res.status(400).json({ error: 'Question is required' });
  }
  try {
    const answer = await generateAiAnswerForLine(question);
    res.json({ question, answer });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// LINE Webhook Health Check / Info
app.get('/api/line/webhook', (req, res) => {
  res.status(200).send('LINE Official Account Webhook Endpoint is active! Please configure this URL in LINE Developers Console with HTTP POST.');
});

// LINE Webhook Handler (Main Receiver)
app.post('/api/line/webhook', async (req, res) => {
  // Always respond 200 OK to LINE immediately to prevent webhook timeout
  res.status(200).send('OK');

  try {
    const settings = await getLineSettings();

    // Verify signature if secret is available
    if (settings.channelSecret) {
      const isValid = verifyLineSignature(req, settings.channelSecret);
      if (!isValid) {
        console.warn('[LINE OA] Invalid webhook signature. Check your Channel Secret.');
        return;
      }
    }

    const events = req.body?.events || [];
    if (!events.length) {
      console.log('[LINE OA] Webhook verification / empty events received.');
      return;
    }

    console.log(`[LINE OA] Received ${events.length} event(s) from LINE.`);

    for (const event of events) {
      const replyToken = event.replyToken;
      if (!replyToken) continue;

      // 1. Follow event (User adds LINE OA as friend)
      if (event.type === 'follow') {
        if (settings.autoReplyGreeting !== false) {
          const greeting = settings.greetingMessage || 'สวัสดีค่ะ 🙏 ยินดีต้อนรับสู่ LINE Official Account ศูนย์ฝึกอบรมและพัฒนานักประกันภัย บริษัท วิริยะประกันภัย จำกัด (มหาชน)';
          await sendLineReply(replyToken, [{ type: 'text', text: greeting }], settings.channelAccessToken);
        }
        continue;
      }

      // 2. Message event (Text question)
      if (event.type === 'message' && event.message?.type === 'text') {
        const userText = event.message.text.trim();
        console.log(`[LINE OA] User asked: "${userText}"`);

        // Generate AI Answer using Knowledge Base + Gemini
        const startTime = Date.now();
        const aiAnswer = await generateAiAnswerForLine(userText);
        const durationMs = Date.now() - startTime;

        // Log interaction to SQLite database for Metabase reporting
        logLineMessage({
          lineUserId: event.source?.userId,
          userMessage: userText,
          aiReply: aiAnswer,
          responseTimeMs: durationMs
        });

        // Send reply back to LINE user
        await sendLineReply(replyToken, [{ type: 'text', text: aiAnswer }], settings.channelAccessToken);
      }
    }
  } catch (error) {
    console.error('[LINE OA] Webhook processing exception:', error);
  }
});

// REST API Endpoints for SQLite Sync & Analytics (Used by Frontend & Metabase)
app.post('/api/unanswered-questions', (req, res) => {
  try {
    const items = Array.isArray(req.body) ? req.body : [req.body];
    for (const item of items) {
      if (item && item.question) {
        logUnansweredQuestion({
          id: item.id,
          sessionId: item.sessionId,
          question: item.question,
          category: item.category
        });
      }
    }
    res.json({ success: true, count: items.length });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/chat-sessions', (req, res) => {
  try {
    const sessions = Array.isArray(req.body) ? req.body : [req.body];
    for (const s of sessions) {
      if (s && s.messages) {
        for (const m of s.messages) {
          logInteraction({
            sessionId: s.id,
            role: m.role || (m.isUser ? 'user' : 'assistant'),
            text: m.text,
            channel: 'web'
          });
        }
      }
    }
    res.json({ success: true, count: sessions.length });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/stats', (req, res) => {
  try {
    const totalSessions = db.prepare('SELECT COUNT(*) as c FROM chat_sessions').get()?.c || 0;
    const totalMessages = db.prepare('SELECT COUNT(*) as c FROM chat_messages').get()?.c || 0;
    const totalUnanswered = db.prepare("SELECT COUNT(*) as c FROM unanswered_questions WHERE status = 'pending'").get()?.c || 0;
    const totalLine = db.prepare('SELECT COUNT(*) as c FROM line_interactions').get()?.c || 0;
    res.json({ totalSessions, totalMessages, totalUnanswered, totalLine });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Thai Female Text-To-Speech (TTS) Proxy Endpoint (Crystal-clear Natural Thai Woman Voice)
app.all('/api/tts', async (req, res) => {
  try {
    const text = (req.method === 'POST' ? req.body?.text : req.query?.text) || req.body?.text || req.query?.text;
    const speedParam = (req.method === 'POST' ? req.body?.speed : req.query?.speed) || req.body?.speed || req.query?.speed;
    const targetSpeed = Math.min(Math.max(parseFloat(speedParam) || 1.15, 0.8), 1.6);

    if (!text || typeof text !== 'string') {
      return res.status(400).send('Missing text parameter');
    }

    const cleanText = text.replace(/[\n\r\t]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!cleanText) {
      return res.status(400).send('Empty text');
    }

    // 1. Try Google Cloud Text-to-Speech API first for ultra-natural Neural2 Thai Voice
    try {
      const accessToken = await getRawAccessToken();
      if (accessToken) {
        const cloudTtsRes = await fetch('https://texttospeech.googleapis.com/v1/text:synthesize', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            input: { text: cleanText },
            voice: {
              languageCode: 'th-TH',
              name: 'th-TH-Neural2-C',
              ssmlGender: 'FEMALE'
            },
            audioConfig: {
              audioEncoding: 'MP3',
              speakingRate: targetSpeed,
              pitch: 0.0
            }
          })
        });

        if (cloudTtsRes.ok) {
          const ttsData = await cloudTtsRes.json();
          if (ttsData.audioContent) {
            const audioBuffer = Buffer.from(ttsData.audioContent, 'base64');
            res.setHeader('Content-Type', 'audio/mpeg');
            res.setHeader('Content-Length', audioBuffer.length);
            res.setHeader('Cache-Control', 'public, max-age=86400');
            return res.end(audioBuffer);
          }
        }
      }
    } catch (cloudErr) {
      // Fallback to Google Translate TTS
    }

    // 2. High-speed Google Translate TTS Fallback
    // Sentence/phrase splitting (max 120 chars per chunk to avoid Google TTS clipping)
    const chunks = [];
    const maxLen = 120;
    
    // Split by Thai punctuation, spaces, or natural breaks
    const rawSentences = cleanText.split(/(?<=[.!?。！？\n])|(?<=[ ])/);
    
    let cur = '';
    for (const s of rawSentences) {
      if (!s) continue;
      if ((cur + s).length <= maxLen) {
        cur += s;
      } else {
        if (cur.trim()) chunks.push(cur.trim());
        if (s.length > maxLen) {
          for (let i = 0; i < s.length; i += maxLen) {
            const piece = s.slice(i, i + maxLen).trim();
            if (piece) chunks.push(piece);
          }
          cur = '';
        } else {
          cur = s;
        }
      }
    }
    if (cur.trim()) chunks.push(cur.trim());

    if (chunks.length === 0) {
      chunks.push(cleanText.slice(0, maxLen));
    }

    const buffers = [];
    for (const chunk of chunks) {
      if (!chunk || !chunk.trim()) continue;
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=th&q=${encodeURIComponent(chunk.trim())}`;
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Referer': 'https://translate.google.com/'
        }
      });
      if (response.ok) {
        const arrayBuf = await response.arrayBuffer();
        buffers.push(Buffer.from(arrayBuf));
      }
    }

    if (buffers.length === 0) {
      return res.status(500).send('Failed to generate speech audio');
    }

    const combinedBuffer = Buffer.concat(buffers);
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', combinedBuffer.length);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.end(combinedBuffer);
  } catch (err) {
    console.error('[TTS Proxy Error]:', err);
    return res.status(500).json({ error: 'TTS conversion failed', details: err.message });
  }
});

// Serve static files from React frontend
const distCandidates = [
  path.join(__dirname, '../frontend/dist'),
  path.join(__dirname, 'frontend/dist'),
  path.join(process.cwd(), 'frontend/dist'),
  path.join(process.cwd(), 'resources/frontend/dist'),
  path.join(process.cwd(), 'resources/app.asar.unpacked/frontend/dist')
];
const frontendDistPath = distCandidates.find(p => fs.existsSync(p)) || distCandidates[0];
app.use(express.static(frontendDistPath));

// Fallback to index.html for React SPA routing
app.get(/.*/, (req, res) => {
  if (req.path.startsWith('/api') || req.path.startsWith('/ws')) {
    return res.status(404).send('Not Found');
  }
  const indexPath = path.join(frontendDistPath, 'index.html');
  if (fs.existsSync(indexPath)) {
    res.sendFile(indexPath);
  } else {
    res.status(200).send('API Server is running. In development mode, please open http://localhost:5173 for Frontend UI, or run "npm run build" to build frontend assets.');
  }
});

const server = app.listen(PORT, API_BACKEND_HOST, () => {
  console.log(`Vertex AI Backend listening at http://localhost:${PORT}`);
});


const wss = new WebSocketServer({ noServer: true });

server.on('upgrade', async (request, socket, head) => {
  const url = new URL(request.url, `http://${request.headers.host}`);

  if (url.pathname === '/ws-proxy') {
    
    let targetUrl = url.searchParams.get('target');
    if (!targetUrl) {
      console.log('[Node Proxy] Missing target URL');
      socket.destroy();
      return;
    }

    if (targetUrl === 'wss://aiplatform.googleapis.com//ws/google.cloud.aiplatform.v1beta1.LlmBidiService/BidiGenerateContent') {
      const location = GOOGLE_CLOUD_LOCATION === 'global' ? 'us-central1' : GOOGLE_CLOUD_LOCATION;
      targetUrl = `wss://${location}-aiplatform.googleapis.com//ws/google.cloud.aiplatform.v1beta1.LlmBidiService/BidiGenerateContent`;
    } else {
      console.log('[Node Proxy] Invalid target URL');
      socket.destroy();
      return;
    }

    let accessToken;

    try {
      accessToken = await getAccessToken();
      if (!accessToken) throw new Error('No token');
    } catch (err) {
      console.log('[Node Proxy] Authentication failed');
      socket.destroy();
      return;
    }

    console.log(`[Node Proxy] Initiating upstream connection to: ${targetUrl}`);

    let upstreamWs;

    try {
      upstreamWs = new WebSocket(targetUrl, {
        headers: getRequestHeaders(accessToken)
      });
    } catch (e) {
      console.error('[Node Proxy] Invalid Upstream URL');
      socket.destroy();
      return;
    }

    const initialErrorHandler = (error) => {
      console.error('[Node Proxy] Upstream connection failed:', error);
      upstreamWs.removeEventListener('open', onUpstreamOpen);

      if (socket.writable) {
        socket.write('HTTP/1.1 502 Bad Gateway\r\n\r\n');
        socket.destroy();
      }
    };

    upstreamWs.once('error', initialErrorHandler);

    // 5. Handle Successful Upstream Connection
    const onUpstreamOpen = () => {
      // Remove the "bootstrapping" error handler
      upstreamWs.removeListener('error', initialErrorHandler);

      // Perform the HTTP -> WebSocket upgrade for the Client
      wss.handleUpgrade(request, socket, head, (ws) => {

        upstreamWs.on('message', (data, isBinary) => {
          const logMsg = isBinary ? '<Binary Data>' : data.toString();
          console.log(`[Upstream -> Client] [${new Date().toISOString()}]: ${logMsg}`);

          if (ws.readyState === WebSocket.OPEN) {
            if (data === undefined || data === null) {
              console.warn('[Node Proxy] Attempted to send undefined/null data to client');
              return;
            }
            ws.send(data, { binary: isBinary });
          }
        });

        ws.on('message', (data, isBinary) => {
          const logMsg = isBinary ? '<Binary Data>' : data.toString();

          let dataJson = {};
          try {
            dataJson = JSON.parse(data.toString());
          } catch (error) {
            console.error('[Node Proxy] Failed to parse message from client:', error);
            ws.close(1011, 'Failed to parse message');
          }

          if (dataJson['setup']) {
            dataJson['setup']['model'] = `projects/${GOOGLE_CLOUD_PROJECT}/locations/${GOOGLE_CLOUD_LOCATION}/${dataJson['setup']['model']}`;
          }

          if (upstreamWs.readyState === WebSocket.OPEN) {
            upstreamWs.send(JSON.stringify(dataJson), { binary: false });
          }
        });

        upstreamWs.on('error', (error) => {
          console.error('[Node Proxy] Upstream error:', error);
          ws.close(1011, error.message);
        });

        upstreamWs.on('close', (code, reason) => {
          console.log(`[Node Proxy] Upstream closed: ${code} ${reason}`);
          if (ws.readyState === WebSocket.OPEN) {
            ws.close(code, reason);
          }
        });

        ws.on('error', (error) => {
          console.error('[Node Proxy] Client error:', error);
          upstreamWs.close(1011, error.message);
        });

        ws.on('close', (code, reason) => {
          console.log(`[Node Proxy] Client closed: ${code} ${reason}`);
          if (upstreamWs.readyState === WebSocket.OPEN) {
            upstreamWs.close(1000, reason);
          }
        });

        wss.emit('connection', ws, request);
      });
    };

    upstreamWs.once('open', onUpstreamOpen);

  } else {
    // Path did not match
    socket.destroy();
  }
});


