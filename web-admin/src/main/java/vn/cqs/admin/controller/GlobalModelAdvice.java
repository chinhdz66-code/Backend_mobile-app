package vn.cqs.admin.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;
import vn.cqs.admin.dto.UserDto;
import vn.cqs.admin.security.BackendPrincipal;
import vn.cqs.admin.service.BackendApiClient;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@ControllerAdvice
@RequiredArgsConstructor
public class GlobalModelAdvice {

    private static final long AVATAR_CACHE_MS = 5 * 60 * 1000L;
    private final BackendApiClient apiClient;
    private final Map<Long, CachedAvatar> avatarCache = new ConcurrentHashMap<>();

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

    @ModelAttribute("adminAvatar")
    public String adminAvatar(Authentication authentication) {
        BackendPrincipal principal = principal(authentication);
        if (principal == null) {
            return null;
        }
        if (principal.avatarUrl() != null && !principal.avatarUrl().isBlank()) {
            return principal.avatarUrl();
        }
        if (principal.userId() == null || principal.token() == null) {
            return null;
        }
        long now = System.currentTimeMillis();
        CachedAvatar cached = avatarCache.get(principal.userId());
        if (cached != null && now - cached.loadedAt() < AVATAR_CACHE_MS) {
            return cached.url();
        }
        try {
            for (UserDto user : apiClient.listUsers(principal.token())) {
                if (principal.userId().equals(user.getUserId())) {
                    String url = (user.getAvatarUrl() == null || user.getAvatarUrl().isBlank())
                            ? null : user.getAvatarUrl();
                    avatarCache.put(principal.userId(), new CachedAvatar(url, now));
                    return url;
                }
            }
        } catch (Exception ignored) {
            // Không tải được avatar từ API thì fallback về chữ viết tắt
        }
        return null;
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

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public String handleMaxUploadSize(MaxUploadSizeExceededException ex, RedirectAttributes redirectAttributes) {
        redirectAttributes.addFlashAttribute("error", "Dung lượng file tải lên vượt quá giới hạn (poster tối đa 10MB, trailer tối đa 80MB).");
        return "redirect:/movies";
    }

    private BackendPrincipal principal(Authentication authentication) {
        if (authentication != null && authentication.getPrincipal() instanceof BackendPrincipal principal) {
            return principal;
        }
        return null;
    }

    private record CachedAvatar(String url, long loadedAt) {
    }
}
