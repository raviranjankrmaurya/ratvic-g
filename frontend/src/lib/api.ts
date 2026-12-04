import { ApiError, createRatvicApiClient } from "../../../packages/api-client/src";

export { ApiError };
export const DASHBOARD_URL = import.meta.env.VITE_DASHBOARD_URL || "https://app.ratvic.in";
export const CONSOLE_URL = "https://console.ratvic.in";
export const CRM_URL = "https://crm.ratvic.in";
export const api = createRatvicApiClient(import.meta.env.VITE_API_BASE_URL || "");
