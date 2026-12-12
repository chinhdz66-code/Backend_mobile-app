package vn.cqs.admin.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import vn.cqs.admin.dto.MovieDto;
import vn.cqs.admin.dto.ReviewDto;
import vn.cqs.admin.service.BackendApiClient;

import java.util.List;

@Controller
@RequestMapping("/movies")
@RequiredArgsConstructor
public class MovieController {

    private static final int PAGE_SIZE = 10;

    private final BackendApiClient apiClient;

    @GetMapping
    public String list(
            @RequestParam(value = "q", required = false) String keyword,
            @RequestParam(value = "status", required = false) String status,
            @RequestParam(value = "page", defaultValue = "1") int page,
            Model model
    ) {
        List<MovieDto> all;
        try {
            all = apiClient.listMovies();
        } catch (Exception ex) {
            all = List.of();
            model.addAttribute("error", "Không tải được danh sách phim từ backend: " + ex.getMessage());
        }

        String kw = keyword == null ? "" : keyword.trim().toLowerCase();
        List<MovieDto> filtered = all.stream()
                .filter(m -> kw.isEmpty()
                        || (m.getTitle() != null && m.getTitle().toLowerCase().contains(kw)))
                .filter(m -> status == null || status.isEmpty() || status.equalsIgnoreCase(m.getStatus()))
                .toList();

        int totalPages = Math.max(1, (int) Math.ceil(filtered.size() / (double) PAGE_SIZE));
        page = Math.min(Math.max(page, 1), totalPages);
        int from = (page - 1) * PAGE_SIZE;
        int to = Math.min(from + PAGE_SIZE, filtered.size());
        List<MovieDto> paginated = filtered.subList(from, to);

        long nowShowing = all.stream().filter(m -> "now_showing".equalsIgnoreCase(m.getStatus())).count();
        long comingSoon = all.stream().filter(m -> "coming_soon".equalsIgnoreCase(m.getStatus())).count();

        model.addAttribute("movies", paginated);
        model.addAttribute("totalMovies", all.size());
        model.addAttribute("nowShowing", nowShowing);
        model.addAttribute("comingSoon", comingSoon);
        model.addAttribute("filteredCount", filtered.size());
        model.addAttribute("page", page);
        model.addAttribute("totalPages", totalPages);
        model.addAttribute("pageFrom", filtered.isEmpty() ? 0 : from + 1);
        model.addAttribute("pageTo", to);
        model.addAttribute("q", keyword == null ? "" : keyword);
        model.addAttribute("statusFilter", status == null ? "" : status);
        return "movies";
    }

    @GetMapping("/{movieId}")
    public String detail(@PathVariable Long movieId, Model model) {
        try {
            MovieDto movie = apiClient.getMovie(movieId);
            if (movie == null) {
                model.addAttribute("error", "Không tìm thấy phim #" + movieId);
                return "movie-detail";
            }
            List<ReviewDto> reviews = apiClient.listReviews(movieId);
            double avg = reviews.stream()
                    .filter(r -> r.getRating() != null)
                    .mapToInt(ReviewDto::getRating)
                    .average()
                    .orElse(0.0);
            model.addAttribute("movie", movie);
            model.addAttribute("reviews", reviews);
            model.addAttribute("totalReviews", reviews.size());
            model.addAttribute("reviewAvg", Math.round(avg * 10.0) / 10.0);
        } catch (Exception ex) {
            model.addAttribute("error", "Không tải được thông tin phim: " + ex.getMessage());
        }
        return "movie-detail";
    }
}
