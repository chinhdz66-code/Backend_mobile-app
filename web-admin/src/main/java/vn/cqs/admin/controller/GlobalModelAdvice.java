package vn.cqs.admin.controller;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ModelAttribute;
import vn.cqs.admin.security.BackendPrincipal;

@ControllerAdvice
public class GlobalModelAdvice {

    @ModelAttribute("adminName")
    public String adminName(Authentication authentication) {
        BackendPrincipal principal = principal(authentication);
        if (principal == null) {
            return "Admin";
        }
        if (principal.fullName() != null && !principal.fullName().isBlank()) {
            return principal.fullName();
        }
        return principal.email() == null ? "Admin" : principal.email();
    }

    @ModelAttribute("adminInitials")
    public String adminInitials(Authentication authentication) {
        String name = adminName(authentication);
        String[] parts = name.trim().split("\\s+");
        if (parts.length == 0 || name.isBlank()) {
            return "AD";
        }
        if (parts.length == 1) {
            return parts[0].substring(0, Math.min(2, parts[0].length())).toUpperCase();
        }
        String last = parts[parts.length - 1];
        String prev = parts[parts.length - 2];
        return (prev.substring(0, 1) + last.substring(0, 1)).toUpperCase();
    }

    private BackendPrincipal principal(Authentication authentication) {
        if (authentication != null && authentication.getPrincipal() instanceof BackendPrincipal principal) {
            return principal;
        }
        return null;
    }
}
