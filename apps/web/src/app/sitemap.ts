import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

const PATHS = ["/", "/dashboard/search", "/dashboard/bulk", "/docs", "/about", "/privacy"];

export default function sitemap(): MetadataRoute.Sitemap {
  return PATHS.map((path) => ({ url: new URL(path, SITE_URL).href }));
}
