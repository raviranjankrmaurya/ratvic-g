// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.security;

import in.ratvic.domain.UserEntity;
import in.ratvic.repository.UserRepository;
import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Optional;
import java.util.UUID;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final CookieUtil cookieUtil;
    private final JwtService jwtService;
    private final UserRepository userRepository;

    public JwtAuthenticationFilter(
            CookieUtil cookieUtil,
            JwtService jwtService,
            UserRepository userRepository) {
        this.cookieUtil = cookieUtil;
        this.jwtService = jwtService;
        this.userRepository = userRepository;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {

        Optional<String> tokenOpt = cookieUtil.extractCookie(request, CookieUtil.ACCESS_COOKIE);
        Authentication currentAuth = SecurityContextHolder.getContext().getAuthentication();
        if (tokenOpt.isPresent()
                && (currentAuth == null || !(currentAuth.getPrincipal() instanceof RatvicUserPrincipal))) {
            try {
                Claims claims = jwtService.parseAndValidate(tokenOpt.get());
                UUID userId = UUID.fromString(claims.getSubject());
                UserEntity user = userRepository.findById(userId).orElse(null);

                if (user != null
                        && user.isEmailVerified()
                        && !"SUSPENDED".equalsIgnoreCase(user.getAccountStatus())
                        && !"DISABLED".equalsIgnoreCase(user.getAccountStatus())) {
                    RatvicUserPrincipal principal = new RatvicUserPrincipal(
                            user.getId(),
                            user.getEmail(),
                            user.getRole() != null ? user.getRole() : "MEMBER",
                            user.isEmailVerified());

                    UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
                            principal, null, principal.getAuthorities());
                    auth.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                    SecurityContextHolder.getContext().setAuthentication(auth);
                } else {
                    SecurityContextHolder.clearContext();
                }
            } catch (Exception ignored) {
                SecurityContextHolder.clearContext();
            }
        }

        filterChain.doFilter(request, response);
    }
}
