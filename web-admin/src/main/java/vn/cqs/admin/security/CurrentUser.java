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
        return principal == null ? null : principal.token();
    }
}
