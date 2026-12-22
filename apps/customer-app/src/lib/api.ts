// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { ApiError, createRatvicApiClient } from "../../../../packages/api-client/src";

export { ApiError };
export const WEBSITE_URL = import.meta.env.VITE_WEBSITE_URL || "https://ratvic.in";
export const apiClient = createRatvicApiClient(import.meta.env.VITE_API_BASE_URL || "");
