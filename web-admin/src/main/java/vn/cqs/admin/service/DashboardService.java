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
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class DashboardService {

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
