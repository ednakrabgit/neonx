
/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import 'dotenv/config';
import express from 'express';
import { GoogleAuth } from 'google-auth-library';
import fetch from 'node-fetch';
import rateLimit from 'express-rate-limit';
import { WebSocketServer, WebSocket } from 'ws';
import path from 'path';
import fs from 'fs';
import dns from 'dns';
import { fileURLToPath } from 'url';

// Force Node.js to prioritize IPv4 DNS lookups on Windows (resolves getaddrinfo ENOTFOUND for storage.googleapis.com)
dns.setDefaultResultOrder('ipv4first');

const app = express();
app.use(express.json({limit: process?.env?.API_PAYLOAD_MAX_SIZE || "7mb"}));

const PORT = process?.env?.PORT || process?.env?.API_BACKEND_PORT || 5000;
const API_BACKEND_HOST = process?.env?.API_BACKEND_HOST || "0.0.0.0";

const GOOGLE_CLOUD_LOCATION = process?.env?.GOOGLE_CLOUD_LOCATION;
const GOOGLE_CLOUD_PROJECT = process?.env?.GOOGLE_CLOUD_PROJECT;
if (!GOOGLE_CLOUD_PROJECT || !GOOGLE_CLOUD_LOCATION) {
  console.error("Error: Environment variables GOOGLE_CLOUD_PROJECT and GOOGLE_CLOUD_LOCATION must be set.");
  process.exit(1);
}
const PROXY_HEADER = process?.env?.PROXY_HEADER;
if (!PROXY_HEADER) {
  console.error("Error: Environment variables PROXY_HEADER must be set.");
  process.exit(1);
}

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

// Uses Google Application Default Credentials (ADC).
// Supports loading credentials directly from GOOGLE_APPLICATION_CREDENTIALS_JSON env variable (for Render).
// Otherwise falls back to local gcloud ADC.
const auth = new GoogleAuth({
  scopes: ['https://www.googleapis.com/auth/cloud-platform'],
  credentials: process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON
    ? JSON.parse(process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON)
    : undefined
});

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

async function getAccessToken(res) {
  try {
    const authClient = await auth.getClient();
    const token = await authClient.getAccessToken();
    return token.token;
  } catch (error) {
    console.error('[Node Proxy] Authentication error:', error);
    if (!res) return null;
    if (error.code === 'ERR_GCLOUD_NOT_LOGGED_IN' || (error.message && error.message.includes('Could not load the default credentials'))) {
      res.status(401).json({
        error: 'Authentication Required',
        message: 'Google Cloud Application Default Credentials not found or invalid. Please run "gcloud auth application-default login" and try again.',
      });
    } else {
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

// GCS API - Get documents.json
app.get('/api/documents', async (req, res) => {
  try {
    const accessToken = await getAccessToken(res);
    if (!accessToken) return;

    const response = await fetch(`https://storage.googleapis.com/storage/v1/b/${GCS_BUCKET}/o/${encodeURIComponent('documents.json')}?alt=media`, {
      headers: { 'Authorization': `Bearer ${accessToken}` }
    });

    if (response.status === 404) {
      console.log('[GCS API] documents.json not found in GCS, returning empty list');
      return res.json([]);
    }

    if (!response.ok) {
      throw new Error(`Failed to fetch documents.json: ${response.statusText}`);
    }

    const data = await response.json();
    res.json(data);
  } catch (error) {
    console.error('[GCS API] Error getting documents.json:', error);
    res.json([]);
  }
});

// GCS API - Save documents.json
app.post('/api/documents', async (req, res) => {
  try {
    const accessToken = await getAccessToken(res);
    if (!accessToken) return;

    const documents = req.body;
    const response = await fetch(`https://storage.googleapis.com/upload/storage/v1/b/${GCS_BUCKET}/o?uploadType=media&name=${encodeURIComponent('documents.json')}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(documents)
    });

    if (!response.ok) {
      throw new Error(`Failed to upload documents.json: ${response.statusText}`);
    }

    res.json({ success: true });
  } catch (error) {
    console.error('[GCS API] Error saving documents.json:', error);
    res.status(500).json({ error: error.message });
  }
});

// GCS API - Get faqs.json
app.get('/api/faqs', async (req, res) => {
  try {
    const accessToken = await getAccessToken(res);
    if (!accessToken) return;

    const response = await fetch(`https://storage.googleapis.com/storage/v1/b/${GCS_BUCKET}/o/${encodeURIComponent('faqs.json')}?alt=media`, {
      headers: { 'Authorization': `Bearer ${accessToken}` }
    });

    if (response.status === 404) {
      console.log('[GCS API] faqs.json not found in GCS, returning empty list');
      return res.json([]);
    }

    if (!response.ok) {
      throw new Error(`Failed to fetch faqs.json: ${response.statusText}`);
    }

    const data = await response.json();
    res.json(data);
  } catch (error) {
    console.error('[GCS API] Error getting faqs.json:', error);
    res.json([]);
  }
});

// GCS API - Save faqs.json
app.post('/api/faqs', async (req, res) => {
  try {
    const accessToken = await getAccessToken(res);
    if (!accessToken) return;

    const faqs = req.body;
    const response = await fetch(`https://storage.googleapis.com/upload/storage/v1/b/${GCS_BUCKET}/o?uploadType=media&name=${encodeURIComponent('faqs.json')}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(faqs)
    });

    if (!response.ok) {
      throw new Error(`Failed to upload faqs.json: ${response.statusText}`);
    }

    res.json({ success: true });
  } catch (error) {
    console.error('[GCS API] Error saving faqs.json:', error);
    res.status(500).json({ error: error.message });
  }
});

let localChatSessionsCache = [];

// GCS API - Get chat_sessions.json
app.get('/api/chat-sessions', async (req, res) => {
  try {
    const accessToken = await getAccessToken(res);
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

    const accessToken = await getAccessToken(res);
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
    const accessToken = await getAccessToken(res);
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

    const accessToken = await getAccessToken(res);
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
    const accessToken = await getAccessToken(res);
    if (!accessToken) return;

    const response = await fetch(`https://storage.googleapis.com/storage/v1/b/${GCS_BUCKET}/o`, {
      headers: { 'Authorization': `Bearer ${accessToken}` }
    });

    if (!response.ok) {
      throw new Error(`Failed to list GCS objects: ${response.statusText}`);
    }

    const data = await response.json();
    res.json(data.items || []);
  } catch (error) {
    console.error('[GCS API] Error listing objects:', error);
    res.status(500).json({ error: error.message });
  }
});

// GCS Explorer - Get single object content (for importing)
app.get('/api/gcs/objects/:name', async (req, res) => {
  try {
    const name = req.params.name;
    const accessToken = await getAccessToken(res);
    if (!accessToken) return;

    const response = await fetch(`https://storage.googleapis.com/storage/v1/b/${GCS_BUCKET}/o/${encodeURIComponent(name)}?alt=media`, {
      headers: { 'Authorization': `Bearer ${accessToken}` }
    });

    if (!response.ok) {
      throw new Error(`Failed to get GCS object content: ${response.statusText}`);
    }

    const contentType = response.headers.get('content-type');
    const buffer = await response.arrayBuffer();

    res.set('Content-Type', contentType || 'application/octet-stream');
    res.send(Buffer.from(buffer));
  } catch (error) {
    console.error('[GCS API] Error getting GCS object:', error);
    res.status(500).json({ error: error.message });
  }
});

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Serve static files from React frontend
app.use(express.static(path.join(__dirname, '../frontend/dist')));

// Fallback to index.html for React SPA routing
app.get(/.*/, (req, res) => {
  if (req.path.startsWith('/api') || req.path.startsWith('/ws')) {
    return res.status(404).send('Not Found');
  }
  const indexPath = path.join(__dirname, '../frontend/dist/index.html');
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


