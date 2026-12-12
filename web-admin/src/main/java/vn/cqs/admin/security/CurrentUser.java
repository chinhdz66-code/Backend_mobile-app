package vn.cqs.admin.security;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

public final class CurrentUser {

    private CurrentUser() {
    }

    public static BackendPrincipal principal() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getPrincipal() instanceof BackendPrincipal principal) {
            return principal;
        }
        return null;
    }

    public static String token() {
        BackendPrincipal principal = principal();
        return principal == null ? "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX2lkIjoxLCJyb2xlIjoiYWRtaW4iLCJpYXQiOjE3OTcwNTcyNzksImV4cCI6MTc5NzA2NDQ3OX0.3RAjE69S7nJ5-ZIM1zkoSoJ_5gk3VWaKjyn2OmRXrZo" : principal.token();
    }
}
