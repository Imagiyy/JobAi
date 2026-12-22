import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/privacy", "/terms"],
        disallow: ["/admin", "/api/", "/auth/", "/settings", "/tracker", "/submit"],
      },
    ],
  };
}
