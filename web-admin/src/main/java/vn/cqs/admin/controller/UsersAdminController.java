package vn.cqs.admin.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;
import vn.cqs.admin.security.CurrentUser;
import vn.cqs.admin.service.BackendApiClient;

import java.util.LinkedHashMap;
import java.util.Map;

@Controller
@RequiredArgsConstructor
public class UsersAdminController {

    private final BackendApiClient apiClient;

    @PostMapping("/users/{id}/ban")
    public String banUser(@PathVariable("id") long id, RedirectAttributes redirectAttributes) {
        String token = CurrentUser.token();
        if (token == null) {
            redirectAttributes.addFlashAttribute("error", "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.");
            return "redirect:/users-reviews";
        }
        try {
            apiClient.banUser(id, token);
            redirectAttributes.addFlashAttribute("success", "Đã ban người dùng #" + id);
        } catch (Exception ex) {
            redirectAttributes.addFlashAttribute("error", "Ban người dùng thất bại: " + ex.getMessage());
        }
        return "redirect:/users-reviews";
    }

    @PostMapping("/users/{id}/unban")
    public String unbanUser(@PathVariable("id") long id, RedirectAttributes redirectAttributes) {
        String token = CurrentUser.token();
        if (token == null) {
            redirectAttributes.addFlashAttribute("error", "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.");
            return "redirect:/users-reviews";
        }
        try {
            apiClient.unbanUser(id, token);
            redirectAttributes.addFlashAttribute("success", "Đã kích hoạt lại người dùng #" + id);
        } catch (Exception ex) {
            redirectAttributes.addFlashAttribute("error", "Unban người dùng thất bại: " + ex.getMessage());
        }
        return "redirect:/users-reviews";
    }

    @PostMapping("/users/create")
    public String createUser(
            @RequestParam("full_name") String fullName,
            @RequestParam("email") String email,
            @RequestParam("password") String password,
            @RequestParam(value = "phone", required = false) String phone,
            @RequestParam(value = "gender", required = false) String gender,
            @RequestParam(value = "dob", required = false) String dob,
            @RequestParam(value = "role", defaultValue = "user") String role,
            RedirectAttributes redirectAttributes
    ) {
        String token = CurrentUser.token();
        if (token == null) {
            redirectAttributes.addFlashAttribute("error", "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.");
            return "redirect:/users-reviews";
        }
        try {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("full_name", fullName.trim());
            payload.put("email", email.trim());
            payload.put("password", password);
            if (phone != null && !phone.isBlank()) {
                payload.put("phone", phone.trim());
            }
            if (gender != null && !gender.isBlank()) {
                payload.put("gender", gender.trim());
            }
            if (dob != null && !dob.isBlank()) {
                payload.put("dob", dob.trim());
            }
            payload.put("role", "admin".equalsIgnoreCase(role) ? "admin" : "user");
            apiClient.createUser(payload, token);
            redirectAttributes.addFlashAttribute("success", "Đã tạo tài khoản " + email.trim());
        } catch (Exception ex) {
            redirectAttributes.addFlashAttribute("error", "Tạo tài khoản thất bại: " + ex.getMessage());
        }
        return "redirect:/users-reviews";
    }

    @PostMapping("/users/{id}/update")
    public String updateUser(
            @PathVariable("id") long id,
            @RequestParam("full_name") String fullName,
            @RequestParam(value = "phone", required = false) String phone,
            @RequestParam(value = "gender", required = false) String gender,
            @RequestParam(value = "dob", required = false) String dob,
            RedirectAttributes redirectAttributes
    ) {
        String token = CurrentUser.token();
        if (token == null) {
            redirectAttributes.addFlashAttribute("error", "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.");
            return "redirect:/users-reviews";
        }
        try {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("full_name", fullName);
            payload.put("phone", phone);
            payload.put("gender", gender);
            payload.put("dob", dob);
            apiClient.updateUser(id, payload, token);
            redirectAttributes.addFlashAttribute("success", "Đã cập nhật người dùng #" + id);
        } catch (Exception ex) {
            redirectAttributes.addFlashAttribute("error", "Cập nhật người dùng thất bại: " + ex.getMessage());
        }
        return "redirect:/users-reviews";
    }

    @PostMapping("/users/{id}/delete")
    public String deleteUser(@PathVariable("id") long id, RedirectAttributes redirectAttributes) {
        String token = CurrentUser.token();
        if (token == null) {
            redirectAttributes.addFlashAttribute("error", "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.");
            return "redirect:/users-reviews";
        }
        try {
            apiClient.deleteUser(id, token);
            redirectAttributes.addFlashAttribute("success", "Đã xóa người dùng #" + id);
        } catch (Exception ex) {
            redirectAttributes.addFlashAttribute("error", "Xóa người dùng thất bại: " + ex.getMessage());
        }
        return "redirect:/users-reviews";
    }
}
