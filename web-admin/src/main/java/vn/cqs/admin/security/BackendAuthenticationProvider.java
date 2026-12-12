package vn.cqs.admin.security;

import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AuthenticationProvider;
import org.springframework.security.authentication.AuthenticationServiceException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.stereotype.Component;
import vn.cqs.admin.dto.LoginResult;
import vn.cqs.admin.dto.UserDto;
import vn.cqs.admin.service.BackendApiClient;
import vn.cqs.admin.service.BackendApiException;

import java.util.List;

@Component
@RequiredArgsConstructor
public class BackendAuthenticationProvider implements AuthenticationProvider {

    private final BackendApiClient apiClient;

    @Override
    public Authentication authenticate(Authentication authentication) throws AuthenticationException {
        String email = String.valueOf(authentication.getPrincipal());
        Object credentials = authentication.getCredentials();
        String password = credentials == null ? "" : credentials.toString();

        LoginResult result;
        try {
            result = apiClient.login(email, password);
        } catch (BackendApiException ex) {
            if (ex.getStatus() == 401) {
                throw new BadCredentialsException("Sai email hoặc mật khẩu");
            }
            if (ex.getStatus() == 403) {
                throw new DisabledException(ex.getMessage());
            }
            throw new AuthenticationServiceException(ex.getMessage(), ex);
        } catch (Exception ex) {
            throw new AuthenticationServiceException("Không kết nối được backend: " + ex.getMessage(), ex);
        }

        UserDto user = result.user();
        if (user == null || !user.isAdmin()) {
            throw new DisabledException("Tài khoản không có quyền Admin");
        }
        if (!user.isActive()) {
            throw new DisabledException("Tài khoản chưa được kích hoạt");
        }

        BackendPrincipal principal = new BackendPrincipal(
                result.token(), user.getUserId(), user.getEmail(), user.getFullName(), user.getRole(), user.getAvatarUrl());

        return new UsernamePasswordAuthenticationToken(
                principal, null, List.of(new SimpleGrantedAuthority("ROLE_ADMIN")));
    }

    @Override
    public boolean supports(Class<?> authentication) {
        return UsernamePasswordAuthenticationToken.class.isAssignableFrom(authentication);
    }
}
