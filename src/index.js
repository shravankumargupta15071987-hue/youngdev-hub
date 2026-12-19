
import { neon } from "@neondatabase/serverless";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    const headers = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Content-Type": "application/json"
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers });
    }

    if (url.pathname === "/") {
      return Response.json({
        name: "YoungDev Hub API",
        status: "online",
        version: "1.0.0"
      }, { headers });
    }

    if (url.pathname === "/health") {
      try {
        if (!env.DATABASE_URL) {
          throw new Error("DATABASE_URL is not configured");
        }

        const sql = neon(env.DATABASE_URL);
        const result = await sql`SELECT 1 AS connected`;

        return Response.json({
          status: "healthy",
          api: "online",
          database: result[0].connected === 1
            ? "connected"
            : "error",
          timestamp: new Date().toISOString()
        }, { headers });

      } catch (error) {
        return Response.json({
          status: "error",
          api: "online",
          database: "disconnected",
          message: "Database connection failed. Check server configuration."
        }, { status: 503, headers });
      }
    }

    return Response.json({
      success: false,
      error: "Route not found"
    }, { status: 404, headers });
  }
};
