package vn.cqs.admin.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import vn.cqs.admin.dto.CinemaDto;
import vn.cqs.admin.dto.OccupancyQuery;
import vn.cqs.admin.dto.OccupancyReportDto;
import vn.cqs.admin.dto.RevenueQuery;
import vn.cqs.admin.service.DashboardService;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Controller
@RequiredArgsConstructor
public class DashboardController {

    private static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final Set<String> MODES = Set.of("day", "month", "year");

    private final DashboardService dashboardService;

    @GetMapping("/")
    public String root() {
        return "redirect:/dashboard";
    }

    @GetMapping("/dashboard")
    public String dashboard(
            @RequestParam(value = "mode", defaultValue = "day") String mode,
            @RequestParam(value = "date", required = false) String date,
            @RequestParam(value = "month", required = false) String month,
            @RequestParam(value = "year", required = false) String year,
            @RequestParam(value = "occ_mode", defaultValue = "day") String occMode,
            @RequestParam(value = "occ_date", required = false) String occDate,
            @RequestParam(value = "occ_month", required = false) String occMonth,
            @RequestParam(value = "occ_year", required = false) String occYear,
            @RequestParam(value = "cinema_id", required = false) String cinemaId,
            Model model
    ) {
        LocalDate today = LocalDate.now(ZONE);
        String selectedMode = MODES.contains(mode) ? mode : "day";

        String dateParam = today.toString();
        String monthParam = YearMonth.from(today).toString();
        String yearParam = String.valueOf(today.getYear());

        RevenueQuery query;
        if ("month".equals(selectedMode)) {
            monthParam = parseMonth(month, today);
            query = new RevenueQuery(selectedMode, null, monthParam, null, null, null);
        } else if ("year".equals(selectedMode)) {
            yearParam = parseYear(year, today);
            query = new RevenueQuery(selectedMode, null, null, yearParam, null, null);
        } else {
            dateParam = parseDate(date, today).toString();
            query = new RevenueQuery(selectedMode, dateParam, null, null, null, null);
        }

        Map<String, Object> stats = dashboardService.buildStats(query);

        String selectedOccMode = MODES.contains(occMode) ? occMode : "day";
        String occDateParam = today.toString();
        String occMonthParam = YearMonth.from(today).toString();
        String occYearParam = String.valueOf(today.getYear());
        Long cinemaIdParam = parseCinemaId(cinemaId);

        OccupancyQuery occupancyQuery;
        if ("month".equals(selectedOccMode)) {
            occMonthParam = parseMonth(occMonth, today);
            occupancyQuery = new OccupancyQuery(selectedOccMode, null, occMonthParam, null, cinemaIdParam);
        } else if ("year".equals(selectedOccMode)) {
            occYearParam = parseYear(occYear, today);
            occupancyQuery = new OccupancyQuery(selectedOccMode, null, null, occYearParam, cinemaIdParam);
        } else {
            occDateParam = parseDate(occDate, today).toString();
            occupancyQuery = new OccupancyQuery(selectedOccMode, occDateParam, null, null, cinemaIdParam);
        }

        OccupancyReportDto occupancy = dashboardService.buildOccupancy(occupancyQuery);
        List<CinemaDto> cinemaOptions = dashboardService.cinemaOptions();

        model.addAttribute("stats", stats);
        model.addAttribute("mode", selectedMode);
        model.addAttribute("dateParam", dateParam);
        model.addAttribute("monthParam", monthParam);
        model.addAttribute("yearParam", yearParam);
        model.addAttribute("occupancy", occupancy);
        model.addAttribute("cinemaOptions", cinemaOptions);
        model.addAttribute("occMode", selectedOccMode);
        model.addAttribute("occDateParam", occDateParam);
        model.addAttribute("occMonthParam", occMonthParam);
        model.addAttribute("occYearParam", occYearParam);
        model.addAttribute("cinemaIdParam", cinemaIdParam);
        return "dashboard";
    }

    private Long parseCinemaId(String value) {
        if (value != null && value.trim().matches("\\d+")) {
            try {
                return Long.parseLong(value.trim());
            } catch (NumberFormatException ignored) {
                return null;
            }
        }
        return null;
    }

    private String parseYear(String value, LocalDate today) {
        if (value != null && value.trim().matches("\\d{4}")) {
            return value.trim();
        }
        return String.valueOf(today.getYear());
    }

    private String parseMonth(String value, LocalDate today) {
        if (value != null && value.trim().matches("\\d{4}-\\d{2}")) {
            try {
                return YearMonth.parse(value.trim()).toString();
            } catch (Exception ignored) {
                // Dùng tháng hiện tại nếu giá trị không hợp lệ
            }
        }
        return YearMonth.from(today).toString();
    }

    private LocalDate parseDate(String value, LocalDate today) {
        if (value != null && value.trim().matches("\\d{4}-\\d{2}-\\d{2}")) {
            try {
                return LocalDate.parse(value.trim());
            } catch (Exception ignored) {
                // Dùng ngày hiện tại nếu giá trị không hợp lệ
            }
        }
        return today;
    }
}
