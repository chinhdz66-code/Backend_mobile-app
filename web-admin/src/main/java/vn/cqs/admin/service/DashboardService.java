package vn.cqs.admin.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import vn.cqs.admin.dto.CinemaDto;
import vn.cqs.admin.dto.MovieDto;
import vn.cqs.admin.dto.OccupancyQuery;
import vn.cqs.admin.dto.OccupancyReportDto;
import vn.cqs.admin.dto.OccupancySummaryDto;
import vn.cqs.admin.dto.ReviewDto;
import vn.cqs.admin.dto.ReviewView;
import vn.cqs.admin.dto.RevenueQuery;
import vn.cqs.admin.dto.RevenueReportDto;
import vn.cqs.admin.dto.RevenueRowDto;
import vn.cqs.admin.dto.UserDto;
import vn.cqs.admin.security.CurrentUser;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class DashboardService {

    private static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private static final List<String> AMOUNT_KEYS = List.of(
            "total_amount", "total_price", "final_amount", "paid_amount", "payment_amount",
            "tong_tien", "tong_tien_thanh_toan", "thanh_tien", "so_tien", "amount", "price");
    private static final List<String> AMOUNT_DEEP_KEYS = List.of(
            "total_amount", "total_price", "final_amount", "paid_amount", "payment_amount",
            "tong_tien", "tong_tien_thanh_toan", "thanh_tien");
    private static final List<String> DATE_KEYS = List.of(
            "created_at", "createdAt", "booking_date", "bookingDate", "ngay_dat", "ngay_tao",
            "created_date", "payment_date", "paid_at", "transaction_date", "ngay_giao_dich", "thoi_gian");
    private static final List<String> STATUS_KEYS = List.of(
            "status", "trang_thai", "booking_status", "payment_status", "trang_thai_thanh_toan", "state");
    private static final List<String> MOVIE_TITLE_KEYS = List.of(
            "movie_title", "movieTitle", "movie_name", "ten_phim", "film_title");
    private static final List<String> MOVIE_ID_KEYS = List.of("movie_id", "movieId");
    private static final List<String> MOVIE_CONTAINERS = List.of("movie", "phim", "film");
    private static final List<String> SHOWTIME_CONTAINERS = List.of("showtime", "suat_chieu", "show");

    private static final DateTimeFormatter[] DATE_FORMATS = {
            DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss"),
            DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss"),
            DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm"),
            DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm:ss"),
            DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm"),
            DateTimeFormatter.ofPattern("dd/MM/yyyy"),
            DateTimeFormatter.ofPattern("yyyy/MM/dd HH:mm:ss"),
            DateTimeFormatter.ofPattern("yyyy/MM/dd")
    };

    private final BackendApiClient apiClient;

    public Map<String, Object> buildStats(RevenueQuery revenueQuery) {
        List<MovieDto> movies = safeMovies();
        List<UserDto> users = safeUsers();
        List<ReviewView> reviews = safeReviews(movies);

        long nowShowing = movies.stream()
                .filter(m -> "now_showing".equalsIgnoreCase(m.getStatus()))
                .count();

        double avgRating = reviews.stream()
                .filter(r -> r.getRating() != null)
                .mapToInt(ReviewView::getRating)
                .average()
                .orElse(0.0);

        List<Map<String, Object>> topMovies = buildTopMovies(reviews);

        Map<String, Object> revenue = buildRevenue(revenueQuery);

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("totalMovies", movies.size());
        stats.put("nowShowing", nowShowing);
        stats.put("totalUsers", users.size());
        stats.put("totalReviews", reviews.size());
        stats.put("avgRating", Math.round(avgRating * 10.0) / 10.0);
        stats.put("topMovies", topMovies);
        stats.put("revenue", revenue);
        return stats;
    }

    public List<CinemaDto> cinemaOptions() {
        try {
            return apiClient.listCinemas();
        } catch (Exception ex) {
            return List.of();
        }
    }

    public OccupancyReportDto buildOccupancy(OccupancyQuery query) {
        String token = CurrentUser.token();
        if (token == null) {
            return emptyOccupancy();
        }
        try {
            OccupancyReportDto report = apiClient.getOccupancy(query, token);
            return report == null ? emptyOccupancy() : report;
        } catch (Exception ex) {
            return emptyOccupancy();
        }
    }

    private OccupancyReportDto emptyOccupancy() {
        OccupancySummaryDto summary = new OccupancySummaryDto();
        summary.setShowtimeCount(0L);
        summary.setTotalSeats(0L);
        summary.setBookedSeats(0L);
        summary.setOccupancy(0.0);

        OccupancyReportDto report = new OccupancyReportDto();
        report.setLabel("");
        report.setSummary(summary);
        report.setCinemas(List.of());
        report.setTimeSlots(List.of());
        report.setShowtimes(List.of());
        return report;
    }

    private Map<String, Object> buildRevenue(RevenueQuery query) {
        RevenueReportDto report = safeRevenue(query);

        BigDecimal total = report.getTotal() == null ? BigDecimal.ZERO : report.getTotal();
        List<RevenueRowDto> sourceRows = report.getRows() == null ? List.of() : report.getRows();

        BigDecimal max = sourceRows.stream()
                .map(RevenueRowDto::getRevenue)
                .filter(value -> value != null)
                .max(BigDecimal::compareTo)
                .orElse(BigDecimal.ZERO);

        List<Map<String, Object>> rows = new ArrayList<>();
        for (RevenueRowDto row : sourceRows) {
            BigDecimal revenue = row.getRevenue() == null ? BigDecimal.ZERO : row.getRevenue();
            int percent = max.signum() <= 0 ? 0
                    : revenue.multiply(BigDecimal.valueOf(100))
                    .divide(max, 0, RoundingMode.HALF_UP).intValue();
            int share = total.signum() <= 0 ? 0
                    : revenue.multiply(BigDecimal.valueOf(100))
                    .divide(total, 0, RoundingMode.HALF_UP).intValue();

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("movieId", row.getMovieId());
            item.put("movieTitle", row.getMovieTitle());
            item.put("poster", row.getPosterUrl());
            item.put("bookingCount", row.getBookingCount() == null ? 0 : row.getBookingCount());
            item.put("seatCount", row.getSeatCount() == null ? 0 : row.getSeatCount());
            item.put("revenue", revenue);
            item.put("percent", Math.max(percent, 2));
            item.put("share", share);
            rows.add(item);
        }

        Map<String, Object> revenue = new LinkedHashMap<>();
        revenue.put("rows", rows);
        revenue.put("total", total);
        revenue.put("hasData", !rows.isEmpty());
        revenue.put("label", report.getLabel() == null ? "" : report.getLabel());
        return revenue;
    }

    private RevenueReportDto safeRevenue(RevenueQuery query) {
        RevenueReportDto empty = new RevenueReportDto();
        empty.setTotal(BigDecimal.ZERO);
        empty.setRows(List.of());
        empty.setLabel("");

        String token = CurrentUser.token();
        if (token == null) {
            return empty;
        }
        try {
            RevenueReportDto report = apiClient.getRevenue(query, token);
            return report == null ? empty : report;
        } catch (Exception ex) {
            return empty;
        }
    }

    private Map<String, Object> buildRevenue(LocalDate selectedDate, boolean monthly, List<MovieDto> movies) {
        LocalDate selected = selectedDate == null ? LocalDate.now(ZONE) : selectedDate;
        List<Map<String, Object>> bookings = safeBookings();

        Map<Long, String> movieTitles = new LinkedHashMap<>();
        for (MovieDto movie : movies) {
            if (movie.getMovieId() != null && movie.getTitle() != null) {
                movieTitles.put(movie.getMovieId(), movie.getTitle());
            }
        }

        Map<String, BigDecimal> byFilm = new LinkedHashMap<>();
        BigDecimal total = BigDecimal.ZERO;

        for (Map<String, Object> booking : bookings) {
            if (isCancelled(booking)) {
                continue;
            }
            LocalDate date = bookingDate(booking);
            if (date == null || !inPeriod(date, selected, monthly)) {
                continue;
            }
            BigDecimal amount = bookingAmount(booking);
            if (amount == null || amount.signum() <= 0) {
                continue;
            }
            String title = movieTitle(booking, movieTitles);
            if (title == null || title.isBlank()) {
                title = "Khác";
            }
            byFilm.merge(title, amount, BigDecimal::add);
            total = total.add(amount);
        }

        List<Map.Entry<String, BigDecimal>> sorted = byFilm.entrySet().stream()
                .sorted(Map.Entry.<String, BigDecimal>comparingByValue().reversed())
                .toList();

        BigDecimal max = sorted.isEmpty() ? BigDecimal.ZERO : sorted.get(0).getValue();
        List<Map<String, Object>> rows = new ArrayList<>();
        for (Map.Entry<String, BigDecimal> entry : sorted) {
            BigDecimal revenue = entry.getValue();
            int percent = max.signum() <= 0 ? 0
                    : revenue.multiply(BigDecimal.valueOf(100))
                    .divide(max, 0, RoundingMode.HALF_UP).intValue();
            int share = total.signum() <= 0 ? 0
                    : revenue.multiply(BigDecimal.valueOf(100))
                    .divide(total, 0, RoundingMode.HALF_UP).intValue();

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("title", entry.getKey());
            row.put("revenue", revenue);
            row.put("percent", Math.max(percent, 2));
            row.put("share", share);
            rows.add(row);
        }

        Map<String, Object> revenue = new LinkedHashMap<>();
        revenue.put("rows", rows);
        revenue.put("total", total);
        revenue.put("hasData", !rows.isEmpty());
        return revenue;
    }

    private boolean inPeriod(LocalDate date, LocalDate selected, boolean monthly) {
        if (monthly) {
            return date.getYear() == selected.getYear() && date.getMonthValue() == selected.getMonthValue();
        }
        return date.equals(selected);
    }

    private BigDecimal bookingAmount(Map<String, Object> booking) {
        Object value = findValue(booking, AMOUNT_KEYS, false);
        if (value == null) {
            value = findValue(booking, AMOUNT_DEEP_KEYS, true);
        }
        return toAmount(value);
    }

    private LocalDate bookingDate(Map<String, Object> booking) {
        return toLocalDate(findValue(booking, DATE_KEYS, false));
    }

    private boolean isCancelled(Map<String, Object> booking) {
        Object value = findValue(booking, STATUS_KEYS, false);
        if (!(value instanceof String status)) {
            return false;
        }
        String normalized = status.toLowerCase(Locale.ROOT);
        return normalized.contains("cancel") || normalized.contains("huy") || normalized.contains("huỷ")
                || normalized.contains("refund") || normalized.contains("fail")
                || normalized.contains("that bai") || normalized.contains("thất bại")
                || normalized.contains("expire");
    }

    private String movieTitle(Map<String, Object> booking, Map<Long, String> movieTitles) {
        Object direct = findValue(booking, MOVIE_TITLE_KEYS, false);
        if (direct instanceof String title && !title.isBlank()) {
            return title;
        }

        for (String container : MOVIE_CONTAINERS) {
            Object nested = booking.get(container);
            if (nested instanceof Map<?, ?> map) {
                Object title = findValue(stringKeyMap(map), List.of("title", "ten_phim", "name", "movie_title"), false);
                if (title instanceof String value && !value.isBlank()) {
                    return value;
                }
            }
        }

        for (String container : SHOWTIME_CONTAINERS) {
            Object nested = booking.get(container);
            if (!(nested instanceof Map<?, ?> map)) {
                continue;
            }
            Map<String, Object> showtime = stringKeyMap(map);
            Object nestedTitle = findValue(showtime, List.of("movie_title", "ten_phim"), false);
            if (nestedTitle instanceof String value && !value.isBlank()) {
                return value;
            }
            for (String movieContainer : MOVIE_CONTAINERS) {
                Object movie = showtime.get(movieContainer);
                if (movie instanceof Map<?, ?> movieMap) {
                    Object title = findValue(stringKeyMap(movieMap), List.of("title", "ten_phim", "name"), false);
                    if (title instanceof String value && !value.isBlank()) {
                        return value;
                    }
                }
            }
        }

        Long movieId = toLong(findValue(booking, MOVIE_ID_KEYS, false));
        return movieId == null ? null : movieTitles.get(movieId);
    }

    private Object findValue(Map<String, Object> map, List<String> keys, boolean deep) {
        for (String key : keys) {
            Object value = map.get(key);
            if (value != null) {
                return value;
            }
        }
        for (Map.Entry<String, Object> entry : map.entrySet()) {
            if (entry.getValue() == null) {
                continue;
            }
            for (String key : keys) {
                if (key.equalsIgnoreCase(entry.getKey())) {
                    return entry.getValue();
                }
            }
        }
        if (deep) {
            for (Object value : map.values()) {
                if (value instanceof Map<?, ?> nested) {
                    Object found = findValue(stringKeyMap(nested), keys, true);
                    if (found != null) {
                        return found;
                    }
                }
            }
        }
        return null;
    }

    private Map<String, Object> stringKeyMap(Map<?, ?> map) {
        Map<String, Object> out = new LinkedHashMap<>();
        for (Map.Entry<?, ?> entry : map.entrySet()) {
            out.put(String.valueOf(entry.getKey()), entry.getValue());
        }
        return out;
    }

    private BigDecimal toAmount(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof BigDecimal decimal) {
            return decimal;
        }
        if (value instanceof Number number) {
            try {
                return new BigDecimal(number.toString());
            } catch (NumberFormatException ex) {
                return null;
            }
        }
        if (value instanceof String raw) {
            String str = raw.trim()
                    .replace("₫", "")
                    .replace("đ", "")
                    .replace("VND", "")
                    .replace(" ", "");
            if (str.isEmpty()) {
                return null;
            }
            if (str.contains(".") && str.contains(",")) {
                str = str.replace(".", "").replace(",", ".");
            } else if (str.matches(".*[.]\\d{3}([.]\\d{3})*$")) {
                str = str.replace(".", "");
            } else if (str.matches(".*[,]\\d{3}([,]\\d{3})*$")) {
                str = str.replace(",", "");
            } else {
                str = str.replace(",", ".");
            }
            try {
                return new BigDecimal(str);
            } catch (NumberFormatException ex) {
                return null;
            }
        }
        return null;
    }

    private LocalDate toLocalDate(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof Number number) {
            return fromEpoch(number.longValue());
        }
        if (!(value instanceof String raw)) {
            return null;
        }
        String str = raw.trim();
        if (str.isEmpty()) {
            return null;
        }
        if (str.matches("\\d{10,13}")) {
            try {
                return fromEpoch(Long.parseLong(str));
            } catch (NumberFormatException ignored) {
                // Thử các định dạng ngày bên dưới
            }
        }
        try {
            return Instant.parse(str).atZone(ZONE).toLocalDate();
        } catch (Exception ignored) {
            // Thử định dạng tiếp theo
        }
        try {
            return OffsetDateTime.parse(str).atZoneSameInstant(ZONE).toLocalDate();
        } catch (Exception ignored) {
            // Thử định dạng tiếp theo
        }
        try {
            return LocalDate.parse(str);
        } catch (Exception ignored) {
            // Thử định dạng tiếp theo
        }
        for (DateTimeFormatter format : DATE_FORMATS) {
            try {
                return LocalDateTime.parse(str, format).atZone(ZONE).toLocalDate();
            } catch (Exception ignored) {
                // Thử parse dạng chỉ có ngày
            }
            try {
                return LocalDate.parse(str, format);
            } catch (Exception ignored) {
                // Thử định dạng tiếp theo
            }
        }
        return null;
    }

    private LocalDate fromEpoch(long value) {
        long millis = Math.abs(value) < 100_000_000_000L ? value * 1000L : value;
        return Instant.ofEpochMilli(millis).atZone(ZONE).toLocalDate();
    }

    private Long toLong(Object value) {
        if (value instanceof Number number) {
            return number.longValue();
        }
        if (value instanceof String str && str.matches("\\d+")) {
            try {
                return Long.parseLong(str);
            } catch (NumberFormatException ignored) {
                return null;
            }
        }
        return null;
    }

    private List<Map<String, Object>> buildTopMovies(List<ReviewView> reviews) {
        Map<Long, List<ReviewView>> byMovie = new LinkedHashMap<>();
        for (ReviewView review : reviews) {
            if (review.getMovie() != null && review.getMovie().getMovieId() != null) {
                byMovie.computeIfAbsent(review.getMovie().getMovieId(), key -> new ArrayList<>()).add(review);
            }
        }

        return byMovie.entrySet().stream()
                .map(entry -> {
                    MovieDto movie = entry.getValue().get(0).getMovie();
                    double avg = entry.getValue().stream()
                            .filter(r -> r.getRating() != null)
                            .mapToInt(ReviewView::getRating)
                            .average()
                            .orElse(0.0);
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("title", movie.getTitle());
                    item.put("poster", movie.getPosterUrl());
                    item.put("rating", Math.round(avg * 10.0) / 10.0);
                    item.put("reviewCount", entry.getValue().size());
                    return item;
                })
                .sorted(Comparator
                        .comparingInt((Map<String, Object> item) -> (Integer) item.get("reviewCount")).reversed()
                        .thenComparing(item -> (Double) item.get("rating"), Comparator.reverseOrder()))
                .limit(5)
                .toList();
    }

    private List<MovieDto> safeMovies() {
        try {
            return apiClient.listMovies();
        } catch (Exception ex) {
            return List.of();
        }
    }

    private List<UserDto> safeUsers() {
        String token = CurrentUser.token();
        if (token == null) {
            return List.of();
        }
        try {
            return apiClient.listUsers(token);
        } catch (Exception ex) {
            return List.of();
        }
    }

    private List<Map<String, Object>> safeBookings() {
        String token = CurrentUser.token();
        if (token == null) {
            return List.of();
        }
        try {
            return apiClient.listBookings(token);
        } catch (Exception ex) {
            return List.of();
        }
    }

    private List<ReviewView> safeReviews(List<MovieDto> movies) {
        List<ReviewView> result = new ArrayList<>();
        for (MovieDto movie : movies) {
            try {
                for (ReviewDto review : apiClient.listReviews(movie.getMovieId())) {
                    UserDto user = new UserDto();
                    user.setFullName(review.getFullName());
                    user.setAvatarUrl(review.getAvatarUrl());
                    result.add(new ReviewView(movie, user, review.getRating(),
                            review.getComment(), review.getCreatedAt()));
                }
            } catch (Exception ignored) {
                // Một phim lỗi không làm hỏng toàn bộ dashboard
            }
        }
        return result;
    }
}
