// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.security;

import java.util.UUID;

/**
 * Request-scoped ThreadLocal holding the validated active organization ID
 * supplied via the optional X-Organization-Id header.
 */
public final class TenantHeaderContext {

    private static final ThreadLocal<UUID> REQUESTED_ORG_ID = new ThreadLocal<>();

    private TenantHeaderContext() {}

    public static void set(UUID organizationId) {
        REQUESTED_ORG_ID.set(organizationId);
    }

    public static UUID get() {
        return REQUESTED_ORG_ID.get();
    }

    public static void clear() {
        REQUESTED_ORG_ID.remove();
    }
}
