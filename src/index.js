// Public CORS + no-store headers
function buildHeaders(request, env, isAdminRoute) {
  const headers = {
    "Content-Type": "application/json",
    "X-Content-Type-Options": "nosniff",
  };
  if (isAdminRoute) {
    headers["Cache-Control"] = "no-store";
    const origin = request.headers.get("Origin");
    if (origin && isAllowedAdminOrigin(origin, env)) {
      headers["Access-Control-Allow-Origin"] = origin;
      headers["Access-Control-Allow-Methods"] = ADMIN_CORS_METHODS;
      headers["Access-Control-Allow-Headers"] = ALLOWED_HEADERS;
      headers["Vary"] = "Origin";
    }
  } else {
    headers["Access-Control-Allow-Origin"] = "*";
    headers["Access-Control-Allow-Methods"] = PUBLIC_CORS_METHODS;
    headers["Access-Control-Allow-Headers"] = ALLOWED_HEADERS;
    headers["Cache-Control"] = "no-store";
  }
  return headers;
}

function sanitizeHttpUrl(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return "";
  const candidate =
    !/^[a-z][a-z0-9+.-]*:/i.test(trimmed) &&
    /^([a-z0-9-]+\.)+[a-z]{2,}([/:?#].*)?$/i.test(trimmed)
      ? `https://${trimmed}`
      : trimmed;
  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  return parsed.toString();
}

function pickFirstDefined(obj, keys) {
  if (!obj || typeof obj !== "object") return { present: false, value: undefined };
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(obj, key) && obj[key] !== undefined) {
      return { present: true, value: obj[key] };
    }
  }
  return { present: false, value: undefined };
}

// GET /api/projects
const projects = await sql`
  SELECT id, title, slug, category,
         description_md AS description,
         tagline, version, tech_stack,
         COALESCE(live_url, '') AS visit_url,
         COALESCE(apk_url, '') AS apk_url,
         COALESCE(cover_url, '') AS cover_url,
         screenshots_json,
         apk_downloads, views,
         featured, created_at
  FROM projects
  WHERE status = 'published'
  ORDER BY featured DESC, created_at DESC
`;
return json({ success: true, count: projects.length, projects });

// GET /api/releases (includes cover_url & image_url with fallback to matching project cover_url)
rows = await sql`
  SELECT r.id, r.app_name AS "appName", r.version, r.tag_name AS "tagName",
         r.release_notes AS "releaseNotes", r.download_url AS "downloadUrl",
         COALESCE(NULLIF(r.cover_url, ''), NULLIF(p.cover_url, ''), '') AS cover_url,
         COALESCE(NULLIF(r.cover_url, ''), NULLIF(p.cover_url, ''), '') AS image_url,
         r.file_size_bytes AS "fileSizeBytes", r.source,
         r.published_at AS "publishedAt"
  FROM app_releases r
  LEFT JOIN LATERAL (
    SELECT cover_url
    FROM projects
    WHERE NULLIF(r.download_url, '') IS NOT NULL
      AND apk_url = r.download_url
      AND NULLIF(cover_url, '') IS NOT NULL
    ORDER BY updated_at DESC
    LIMIT 1
  ) p ON TRUE
  WHERE r.published = TRUE
  ORDER BY r.published_at DESC
`;
return json({ success: true, count: rows.length, releases: rows });

// POST /api/admin/projects — accepts apkUrl / apk_url / downloadUrl / download_url / releaseUrl / release_url
const imageField = pickFirstDefined(body, ["imageUrl", "cover_url", "coverUrl", "image_url"]);
const githubField = pickFirstDefined(body, ["githubUrl", "github_url"]);
const liveField = pickFirstDefined(body, ["liveUrl", "live_url", "visit_url", "visitUrl"]);
const apkField = pickFirstDefined(body, ["apkUrl", "apk_url", "downloadUrl", "download_url", "releaseUrl", "release_url"]);
