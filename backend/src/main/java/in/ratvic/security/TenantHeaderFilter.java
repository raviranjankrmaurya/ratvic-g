// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.UUID;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class TenantHeaderFilter extends OncePerRequestFilter {

    public static final String ORG_HEADER = "X-Organization-Id";

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {
        try {
            String rawOrg = request.getHeader(ORG_HEADER);
            if (StringUtils.hasText(rawOrg)) {
                try {
                    TenantHeaderContext.set(UUID.fromString(rawOrg.trim()));
                } catch (IllegalArgumentException ex) {
                    response.setStatus(HttpServletResponse.SC_BAD_REQUEST);
                    response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                    response.getWriter().write(
                            "{\"status\":400,\"code\":\"INVALID_ORGANIZATION_HEADER\",\"message\":\"X-Organization-Id must be a valid UUID.\"}");
                    return;
                }
            }
            filterChain.doFilter(request, response);
        } finally {
            TenantHeaderContext.clear();
        }
    }
}
