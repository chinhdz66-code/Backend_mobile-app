package vn.cqs.admin.security;

import java.io.Serializable;
import java.security.Principal;

public record BackendPrincipal(
        String token,
        Long userId,
        String email,
        String fullName,
        String role,
        String avatarUrl
) implements Serializable, Principal {

    @Override
    public String getName() {
        return email;
    }
}
