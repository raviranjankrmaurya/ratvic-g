// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { ApiError, createRatvicApiClient, resolveBrowserApiBaseUrl } from "../../../packages/api-client/src";
import {
  FALLBACK_ARTICLES,
  FALLBACK_CASE_STUDIES,
  FALLBACK_INDUSTRIES,
  FALLBACK_SERVICES,
  FALLBACK_SOLUTIONS,
} from "../data/catalogFallback";

export { ApiError };
export const DASHBOARD_URL = import.meta.env.VITE_DASHBOARD_URL || "https://app.ratvic.in";
export const CONSOLE_URL = "https://console.ratvic.in";
export const CRM_URL = "https://crm.ratvic.in";

const baseApi = createRatvicApiClient(resolveBrowserApiBaseUrl(import.meta.env.VITE_API_BASE_URL || ""));

export const api = {
  ...baseApi,
  getServices: async () => {
    try {
      return await baseApi.getServices();
    } catch {
      return FALLBACK_SERVICES;
    }
  },
  getService: async (slug: string) => {
    try {
      return await baseApi.getService(slug);
    } catch (err) {
      const local = FALLBACK_SERVICES.find((s) => s.slug === slug);
      if (local) return local;
      throw err;
    }
  },
  getSolutions: async () => {
    try {
      return await baseApi.getSolutions();
    } catch {
      return FALLBACK_SOLUTIONS;
    }
  },
  getSolution: async (slug: string) => {
    try {
      return await baseApi.getSolution(slug);
    } catch (err) {
      const local = FALLBACK_SOLUTIONS.find((s) => s.slug === slug);
      if (local) return local;
      throw err;
    }
  },
  getIndustries: async () => {
    try {
      return await baseApi.getIndustries();
    } catch {
      return FALLBACK_INDUSTRIES;
    }
  },
  getIndustry: async (slug: string) => {
    try {
      return await baseApi.getIndustry(slug);
    } catch (err) {
      const local = FALLBACK_INDUSTRIES.find((i) => i.slug === slug);
      if (local) return local;
      throw err;
    }
  },
  getCaseStudies: async () => {
    try {
      return await baseApi.getCaseStudies();
    } catch {
      return FALLBACK_CASE_STUDIES;
    }
  },
  getCaseStudy: async (slug: string) => {
    try {
      return await baseApi.getCaseStudy(slug);
    } catch (err) {
      const local = FALLBACK_CASE_STUDIES.find((c) => c.slug === slug);
      if (local) return local;
      throw err;
    }
  },
  getArticles: async (category?: string) => {
    try {
      return await baseApi.getArticles(category);
    } catch {
      if (!category || category === "All") return FALLBACK_ARTICLES;
      return FALLBACK_ARTICLES.filter((a) => a.category.toLowerCase() === category.toLowerCase());
    }
  },
  getArticle: async (slug: string) => {
    try {
      return await baseApi.getArticle(slug);
    } catch (err) {
      const local = FALLBACK_ARTICLES.find((a) => a.slug === slug);
      if (local) return local;
      throw err;
    }
  },
};
