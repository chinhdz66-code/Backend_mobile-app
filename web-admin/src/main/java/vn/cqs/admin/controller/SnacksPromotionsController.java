package vn.cqs.admin.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;
import vn.cqs.admin.dto.PromotionDto;
import vn.cqs.admin.dto.SnackDto;
import vn.cqs.admin.security.CurrentUser;
import vn.cqs.admin.service.BackendApiClient;
import vn.cqs.admin.service.BackendApiException;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Controller
@RequiredArgsConstructor
public class SnacksPromotionsController {

    private final BackendApiClient apiClient;

    @GetMapping("/snacks-promotions")
    public String page(
            @RequestParam(value = "tab", defaultValue = "snacks") String tab,
            @RequestParam(value = "q", required = false) String keyword,
            Model model
    ) {
        String kw = keyword == null ? "" : keyword.trim().toLowerCase(Locale.ROOT);
        String token = CurrentUser.token();

        List<SnackDto> snacks = List.of();
        List<PromotionDto> promotions = List.of();
        try {
            snacks = apiClient.listSnacks().stream()
                    .filter(snack -> kw.isEmpty()
                            || contains(snack.getName(), kw)
                            || contains(snack.getDescription(), kw))
                    .toList();
        } catch (Exception ex) {
            model.addAttribute("error", "Không tải được danh sách bắp nước: " + ex.getMessage());
        }
        try {
            List<PromotionDto> rawPromos = loadPromotions(token);
            promotions = rawPromos.stream()
                    .filter(promo -> kw.isEmpty()
                            || contains(promo.getTitle(), kw)
                            || contains(promo.getCode(), kw)
                            || contains(promo.getDescription(), kw))
                    .toList();
        } catch (Exception ex) {
            if (!model.containsAttribute("error")) {
                model.addAttribute("error", "Không tải được danh sách khuyến mãi: " + ex.getMessage());
            }
        }

        model.addAttribute("snacks", snacks);
        model.addAttribute("promotions", promotions);
        model.addAttribute("tab", "promotions".equalsIgnoreCase(tab) ? "promotions" : "snacks");
        model.addAttribute("q", keyword == null ? "" : keyword);
        model.addAttribute("totalSnacks", snacks.size());
        model.addAttribute("totalPromotions", promotions.size());
        return "snacks-promotions";
    }

    private List<PromotionDto> loadPromotions(String token) {
        if (token == null) {
            return apiClient.listPromotions();
        }
        try {
            return apiClient.listAllPromotions(token);
        } catch (BackendApiException ex) {
            // Backend chưa triển khai /api/promotions/all thì fallback về danh sách công khai
            if (ex.getStatus() == 404) {
                return apiClient.listPromotions();
            }
            throw ex;
        }
    }

    @PostMapping("/promotions/create")
    public String createPromotion(
            @RequestParam("title") String title,
            @RequestParam("code") String code,
            @RequestParam("discountType") String discountType,
            @RequestParam("discountValue") BigDecimal discountValue,
            @RequestParam(value = "minOrderValue", required = false) BigDecimal minOrderValue,
            @RequestParam("startDate") String startDate,
            @RequestParam("endDate") String endDate,
            @RequestParam(value = "description", required = false) String description,
            @RequestParam(value = "imageUrl", required = false) String imageUrl,
            RedirectAttributes redirectAttributes
    ) {
        String token = CurrentUser.token();
        if (token == null) {
            redirectAttributes.addFlashAttribute("error", "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.");
            return "redirect:/snacks-promotions?tab=promotions";
        }
        try {
            Map<String, Object> payload = buildPromotionPayload(
                    title, code, discountType, discountValue, minOrderValue, startDate, endDate, description, imageUrl);
            apiClient.createPromotion(payload, token);
            redirectAttributes.addFlashAttribute("success", "Đã tạo mã khuyến mãi " + code.trim().toUpperCase(Locale.ROOT));
        } catch (Exception ex) {
            redirectAttributes.addFlashAttribute("error", "Tạo mã thất bại: " + ex.getMessage());
        }
        return "redirect:/snacks-promotions?tab=promotions";
    }

    @PostMapping("/promotions/{id}/update")
    public String updatePromotion(
            @PathVariable("id") long id,
            @RequestParam("title") String title,
            @RequestParam("code") String code,
            @RequestParam("discountType") String discountType,
            @RequestParam("discountValue") BigDecimal discountValue,
            @RequestParam(value = "minOrderValue", required = false) BigDecimal minOrderValue,
            @RequestParam("startDate") String startDate,
            @RequestParam("endDate") String endDate,
            @RequestParam(value = "description", required = false) String description,
            @RequestParam(value = "imageUrl", required = false) String imageUrl,
            RedirectAttributes redirectAttributes
    ) {
        String token = CurrentUser.token();
        if (token == null) {
            redirectAttributes.addFlashAttribute("error", "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.");
            return "redirect:/snacks-promotions?tab=promotions";
        }
        try {
            Map<String, Object> payload = buildPromotionPayload(
                    title, code, discountType, discountValue, minOrderValue, startDate, endDate, description, imageUrl);
            apiClient.updatePromotion(id, payload, token);
            redirectAttributes.addFlashAttribute("success", "Đã cập nhật mã khuyến mãi " + code.trim().toUpperCase(Locale.ROOT));
        } catch (Exception ex) {
            redirectAttributes.addFlashAttribute("error", "Cập nhật mã thất bại: " + ex.getMessage());
        }
        return "redirect:/snacks-promotions?tab=promotions";
    }

    @PostMapping("/promotions/{id}/delete")
    public String deletePromotion(@PathVariable("id") long id, RedirectAttributes redirectAttributes) {
        String token = CurrentUser.token();
        if (token == null) {
            redirectAttributes.addFlashAttribute("error", "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.");
            return "redirect:/snacks-promotions?tab=promotions";
        }
        try {
            apiClient.deletePromotion(id, token);
            redirectAttributes.addFlashAttribute("success", "Đã xóa mã khuyến mãi #" + id);
        } catch (Exception ex) {
            redirectAttributes.addFlashAttribute("error", "Xóa mã thất bại: " + ex.getMessage());
        }
        return "redirect:/snacks-promotions?tab=promotions";
    }

    @PostMapping("/snacks/create")
    public String createSnack(
            @RequestParam("name") String name,
            @RequestParam(value = "description", required = false) String description,
            @RequestParam("price") BigDecimal price,
            @RequestParam(value = "imageUrl", required = false) String imageUrl,
            RedirectAttributes redirectAttributes
    ) {
        String token = CurrentUser.token();
        if (token == null) {
            redirectAttributes.addFlashAttribute("error", "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.");
            return "redirect:/snacks-promotions?tab=snacks";
        }
        try {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("name", name);
            payload.put("description", description);
            payload.put("price", price);
            payload.put("image_url", imageUrl);
            apiClient.createSnack(payload, token);
            redirectAttributes.addFlashAttribute("success", "Đã tạo món bắp nước " + name);
        } catch (Exception ex) {
            redirectAttributes.addFlashAttribute("error", "Tạo món thất bại: " + ex.getMessage());
        }
        return "redirect:/snacks-promotions?tab=snacks";
    }

    @PostMapping("/snacks/{id}/update")
    public String updateSnack(
            @PathVariable("id") long id,
            @RequestParam("name") String name,
            @RequestParam(value = "description", required = false) String description,
            @RequestParam("price") BigDecimal price,
            @RequestParam(value = "imageUrl", required = false) String imageUrl,
            RedirectAttributes redirectAttributes
    ) {
        String token = CurrentUser.token();
        if (token == null) {
            redirectAttributes.addFlashAttribute("error", "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.");
            return "redirect:/snacks-promotions?tab=snacks";
        }
        try {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("name", name);
            payload.put("description", description);
            payload.put("price", price);
            payload.put("image_url", imageUrl);
            apiClient.updateSnack(id, payload, token);
            redirectAttributes.addFlashAttribute("success", "Đã cập nhật món bắp nước " + name);
        } catch (Exception ex) {
            redirectAttributes.addFlashAttribute("error", "Cập nhật món thất bại: " + ex.getMessage());
        }
        return "redirect:/snacks-promotions?tab=snacks";
    }

    @PostMapping("/snacks/{id}/delete")
    public String deleteSnack(@PathVariable("id") long id, RedirectAttributes redirectAttributes) {
        String token = CurrentUser.token();
        if (token == null) {
            redirectAttributes.addFlashAttribute("error", "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.");
            return "redirect:/snacks-promotions?tab=snacks";
        }
        try {
            apiClient.deleteSnack(id, token);
            redirectAttributes.addFlashAttribute("success", "Đã xóa món bắp nước #" + id);
        } catch (Exception ex) {
            redirectAttributes.addFlashAttribute("error", "Xóa món thất bại: " + ex.getMessage());
        }
        return "redirect:/snacks-promotions?tab=snacks";
    }

    private Map<String, Object> buildPromotionPayload(
            String title,
            String code,
            String discountType,
            BigDecimal discountValue,
            BigDecimal minOrderValue,
            String startDate,
            String endDate,
            String description,
            String imageUrl
    ) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("title", title);
        payload.put("code", code);
        payload.put("discount_type", discountType);
        payload.put("discount_value", discountValue);
        payload.put("min_order_value", minOrderValue == null ? BigDecimal.ZERO : minOrderValue);
        payload.put("start_date", startDate);
        payload.put("end_date", endDate);
        payload.put("description", description);
        payload.put("image_url", imageUrl);
        return payload;
    }

    private boolean contains(String value, String keyword) {
        return value != null && value.toLowerCase(Locale.ROOT).contains(keyword);
    }
}
