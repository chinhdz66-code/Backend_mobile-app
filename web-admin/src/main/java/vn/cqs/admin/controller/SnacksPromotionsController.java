package vn.cqs.admin.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import vn.cqs.admin.dto.PromotionDto;
import vn.cqs.admin.dto.SnackDto;
import vn.cqs.admin.service.BackendApiClient;

import java.util.List;
import java.util.Locale;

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
            promotions = apiClient.listPromotions().stream()
                    .filter(promo -> kw.isEmpty()
                            || contains(promo.getTitle(), kw)
                            || contains(promo.getCode(), kw)
                            || contains(promo.getDescription(), kw))
                    .toList();
        } catch (Exception ignored) {
            // Bắp nước vẫn hiển thị nếu API khuyến mãi lỗi
        }

        model.addAttribute("snacks", snacks);
        model.addAttribute("promotions", promotions);
        model.addAttribute("tab", "promotions".equalsIgnoreCase(tab) ? "promotions" : "snacks");
        model.addAttribute("q", keyword == null ? "" : keyword);
        model.addAttribute("totalSnacks", snacks.size());
        model.addAttribute("totalPromotions", promotions.size());
        return "snacks-promotions";
    }

    private boolean contains(String value, String keyword) {
        return value != null && value.toLowerCase(Locale.ROOT).contains(keyword);
    }
}
