const SUPABASE_URL = "https://noioebwzdhiprdfddzcz.supabase.co";
const SUPABASE_KEY = "sb_publishable_PmjxXoK0KqUBvLFb4kO7SQ_DqXfXOAh";
const SITE_URL = "https://danishdaneer.vercel.app";

function xmlEscape(value) {
  return String(value).replace(/[<>&"']/g, (char) => ({
    "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;"
  })[char]);
}

module.exports = async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    return res.status(405).send("Method not allowed");
  }

  try {
    const endpoint = new URL("/rest/v1/posts", SUPABASE_URL);
    endpoint.searchParams.set("select", "id,seo_slug,published_at,created_at");
    endpoint.searchParams.set("status", "eq.published");
    endpoint.searchParams.set("order", "published_at.desc.nullslast,created_at.desc");
    endpoint.searchParams.set("limit", "500");

    const response = await fetch(endpoint, {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: "Bearer " + SUPABASE_KEY,
        Accept: "application/json"
      }
    });

    if (!response.ok) {
      console.error("Sitemap data request failed:", response.status);
      return res.status(502).send("Could not load published stories");
    }

    const posts = await response.json();
    const urls = posts.map((post) => {
      const identifier = post.seo_slug || post.id;
      const loc = SITE_URL + "/stories/" + encodeURIComponent(identifier);
      const date = post.published_at || post.created_at;
      const lastmod = date && !Number.isNaN(Date.parse(date))
        ? "<lastmod>" + new Date(date).toISOString() + "</lastmod>"
        : "";
      return "<url><loc>" + xmlEscape(loc) + "</loc>" + lastmod + "</url>";
    });

    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      "<url><loc>" + SITE_URL + "/</loc></url>",
      "<url><loc>" + SITE_URL + "/about</loc></url>",
      "<url><loc>" + SITE_URL + "/privacy-policy</loc></url>",
      "<url><loc>" + SITE_URL + "/disclaimer</loc></url>",
      ...urls,
      "</urlset>"
    ].join("");

    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
    res.setHeader("X-Robots-Tag", "noindex");
    return res.status(200).send(req.method === "HEAD" ? "" : xml);
  } catch (error) {
    console.error("Sitemap generation failed:", error);
    return res.status(500).send("Sitemap generation failed");
  }
};
