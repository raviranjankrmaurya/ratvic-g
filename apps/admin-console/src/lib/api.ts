// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { ApiError, createRatvicApiClient } from "../../../../packages/api-client/src";

export { ApiError };
export const apiClient = createRatvicApiClient(import.meta.env.VITE_API_BASE_URL || "");
