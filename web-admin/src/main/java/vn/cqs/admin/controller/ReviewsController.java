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
public class ReviewsController {

    private final BackendApiClient apiClient;

    @PostMapping("/reviews/{id}/update")
    public String updateReview(
            @PathVariable("id") long id,
            @RequestParam("rating") int rating,
            @RequestParam(value = "comment", required = false) String comment,
            RedirectAttributes redirectAttributes
    ) {
        String token = CurrentUser.token();
        if (token == null) {
            redirectAttributes.addFlashAttribute("error", "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.");
            return "redirect:/users-reviews";
        }
        try {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("rating", rating);
            payload.put("comment", comment);
            apiClient.updateReview(id, payload, token);
            redirectAttributes.addFlashAttribute("success", "Đã cập nhật đánh giá #" + id);
        } catch (Exception ex) {
            redirectAttributes.addFlashAttribute("error", "Cập nhật đánh giá thất bại: " + ex.getMessage());
        }
        return "redirect:/users-reviews";
    }

    @PostMapping("/reviews/{id}/delete")
    public String deleteReview(@PathVariable("id") long id, RedirectAttributes redirectAttributes) {
        String token = CurrentUser.token();
        if (token == null) {
            redirectAttributes.addFlashAttribute("error", "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.");
            return "redirect:/users-reviews";
        }
        try {
            apiClient.deleteReview(id, token);
            redirectAttributes.addFlashAttribute("success", "Đã xóa đánh giá #" + id);
        } catch (Exception ex) {
            redirectAttributes.addFlashAttribute("error", "Xóa đánh giá thất bại: " + ex.getMessage());
        }
        return "redirect:/users-reviews";
    }
}
