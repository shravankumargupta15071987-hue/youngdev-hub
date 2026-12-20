import { neon } from "@neondatabase/serverless";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    const headers = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Content-Type": "application/json"
    };

    const json = (data, status = 200) =>
      new Response(JSON.stringify(data), { status, headers });

    if (request.method === "OPTIONS") {
      return new Response(null, { headers });
    }

    if (request.method !== "GET") {
      return json({ success: false, error: "Method not allowed" }, 405);
    }

    if (url.pathname === "/") {
      return json({
        name: "YoungDev Hub API",
        status: "online",
        version: "1.1.0"
      });
    }

    if (!env.DATABASE_URL) {
      return json({
        success: false,
        error: "Database configuration missing"
      }, 503);
    }

    try {
      const sql = neon(env.DATABASE_URL);

      if (url.pathname === "/health") {
        await sql`SELECT 1`;

        return json({
          status: "healthy",
          api: "online",
          database: "connected",
          version: "1.1.0"
        });
      }

      if (url.pathname === "/api/projects") {
        const projects = await sql`
          SELECT id, title, slug, category,
                 description_md AS description,
                 tagline, version, tech_stack,
                 live_url AS visit_url,
                 apk_url, cover_url, screenshots_json,
                 apk_downloads, views,
                 featured, created_at
          FROM projects
          WHERE status = 'published'
          ORDER BY featured DESC, created_at DESC
        `;

        return json({
          success: true,
          count: projects.length,
          projects
        });
      }

      if (url.pathname.startsWith("/api/projects/")) {
        const slug = decodeURIComponent(
          url.pathname.slice("/api/projects/".length)
        );

        if (!slug) {
          return json({
            success: false,
            error: "Project slug required"
          }, 400);
        }

        const projects = await sql`
          SELECT id, title, slug, category,
                 description_md AS description,
                 tagline, version, tech_stack,
                 live_url AS visit_url,
                 apk_url, cover_url, screenshots_json,
                 apk_downloads, views,
                 featured, created_at
          FROM projects
          WHERE slug = ${slug} AND status = 'published'
          LIMIT 1
        `;

        if (projects.length === 0) {
          return json({
            success: false,
            error: "Project not found"
          }, 404);
        }

        return json({
          success: true,
          project: projects[0]
        });
      }

      return json({
        success: false,
        error: "Route not found"
      }, 404);

    } catch (error) {
      console.error("YOUNGDEV HUB API ERROR DETAILS:", JSON.stringify({
        path: url.pathname,
        name: error?.name,
        message: error?.message,
        code: error?.code,
        detail: error?.detail,
        hint: error?.hint,
        position: error?.position
      }));

      return json({
        success: false,
        error: "Internal server error"
      }, 500);
    }
  }
};
