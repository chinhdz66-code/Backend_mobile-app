package vn.cqs.admin.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import vn.cqs.admin.service.DashboardService;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Map;

@Controller
@RequiredArgsConstructor
public class DashboardController {

    private static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter DAY_LABEL = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private final DashboardService dashboardService;

    @GetMapping("/")
    public String root() {
        return "redirect:/dashboard";
    }

    @GetMapping("/dashboard")
    public String dashboard(
            @RequestParam(value = "period", defaultValue = "day") String period,
            @RequestParam(value = "date", required = false) String date,
            Model model
    ) {
        boolean monthly = "month".equalsIgnoreCase(period);
        LocalDate selected = parseDate(date);

        Map<String, Object> stats = dashboardService.buildStats(selected, monthly);

        model.addAttribute("stats", stats);
        model.addAttribute("period", monthly ? "month" : "day");
        model.addAttribute("dayParam", selected.toString());
        model.addAttribute("monthParam", YearMonth.from(selected).toString());
        model.addAttribute("dayLabel", selected.format(DAY_LABEL));
        model.addAttribute("monthLabel", "Tháng " + selected.getMonthValue() + "/" + selected.getYear());
        model.addAttribute("periodLabel", monthly
                ? "Tháng " + selected.getMonthValue() + "/" + selected.getYear()
                : selected.format(DAY_LABEL));
        return "dashboard";
    }

    private LocalDate parseDate(String value) {
        LocalDate now = LocalDate.now(ZONE);
        if (value == null || value.isBlank()) {
            return now;
        }
        String raw = value.trim();
        try {
            if (raw.matches("\\d{4}-\\d{2}-\\d{2}")) {
                return LocalDate.parse(raw);
            }
            if (raw.matches("\\d{4}-\\d{2}")) {
                return YearMonth.parse(raw).atDay(1);
            }
        } catch (Exception ignored) {
            // Tham số không hợp lệ thì dùng ngày hiện tại
        }
        return now;
    }
}
