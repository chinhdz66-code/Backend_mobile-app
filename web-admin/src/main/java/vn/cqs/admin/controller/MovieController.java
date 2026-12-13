package vn.cqs.admin.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;
import vn.cqs.admin.dto.MovieDto;
import vn.cqs.admin.dto.ReviewDto;
import vn.cqs.admin.security.CurrentUser;
import vn.cqs.admin.service.BackendApiException;
import vn.cqs.admin.service.BackendApiClient;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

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

    @PostMapping("/create")
    public String createMovie(
            @RequestParam("title") String title,
            @RequestParam(value = "director", required = false) String director,
            @RequestParam(value = "actors", required = false) String actors,
            @RequestParam(value = "genre", required = false) String genre,
            @RequestParam(value = "language", required = false) String language,
            @RequestParam(value = "ageRating", required = false) String ageRating,
            @RequestParam(value = "description", required = false) String description,
            @RequestParam("durationMinutes") Integer durationMinutes,
            @RequestParam(value = "releaseDate", required = false) String releaseDate,
            @RequestParam(value = "status", defaultValue = "coming_soon") String status,
            @RequestParam(value = "posterUrl", required = false) String posterUrl,
            @RequestParam(value = "posterFile", required = false) MultipartFile posterFile,
            @RequestParam(value = "trailerUrl", required = false) String trailerUrl,
            @RequestParam(value = "trailerFile", required = false) MultipartFile trailerFile,
            RedirectAttributes redirectAttributes
    ) {
        String token = CurrentUser.token();
        if (token == null) {
            redirectAttributes.addFlashAttribute("error", "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.");
            return "redirect:/movies";
        }
        try {
            Map<String, Object> payload = buildMoviePayload(
                    title, director, actors, genre, language, ageRating, description,
                    durationMinutes, releaseDate, status, posterUrl, posterFile,
                    trailerUrl, trailerFile, token
            );
            apiClient.createMovie(payload, token);
            redirectAttributes.addFlashAttribute("success", "Đã tạo phim " + title);
        } catch (Exception ex) {
            redirectAttributes.addFlashAttribute("error", "Tạo phim thất bại: " + ex.getMessage());
        }
        return "redirect:/movies";
    }

    @PostMapping("/{id}/update")
    public String updateMovie(
            @PathVariable("id") long id,
            @RequestParam("title") String title,
            @RequestParam(value = "director", required = false) String director,
            @RequestParam(value = "actors", required = false) String actors,
            @RequestParam(value = "genre", required = false) String genre,
            @RequestParam(value = "language", required = false) String language,
            @RequestParam(value = "ageRating", required = false) String ageRating,
            @RequestParam(value = "description", required = false) String description,
            @RequestParam("durationMinutes") Integer durationMinutes,
            @RequestParam(value = "releaseDate", required = false) String releaseDate,
            @RequestParam(value = "status", defaultValue = "coming_soon") String status,
            @RequestParam(value = "posterUrl", required = false) String posterUrl,
            @RequestParam(value = "posterFile", required = false) MultipartFile posterFile,
            @RequestParam(value = "trailerUrl", required = false) String trailerUrl,
            @RequestParam(value = "trailerFile", required = false) MultipartFile trailerFile,
            RedirectAttributes redirectAttributes
    ) {
        String token = CurrentUser.token();
        if (token == null) {
            redirectAttributes.addFlashAttribute("error", "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.");
            return "redirect:/movies";
        }
        try {
            Map<String, Object> payload = buildMoviePayload(
                    title, director, actors, genre, language, ageRating, description,
                    durationMinutes, releaseDate, status, posterUrl, posterFile,
                    trailerUrl, trailerFile, token
            );
            apiClient.updateMovie(id, payload, token);
            redirectAttributes.addFlashAttribute("success", "Đã cập nhật phim " + title);
        } catch (Exception ex) {
            redirectAttributes.addFlashAttribute("error", "Cập nhật phim thất bại: " + ex.getMessage());
        }
        return "redirect:/movies";
    }

    private Map<String, Object> buildMoviePayload(
            String title,
            String director,
            String actors,
            String genre,
            String language,
            String ageRating,
            String description,
            Integer durationMinutes,
            String releaseDate,
            String status,
            String posterUrl,
            MultipartFile posterFile,
            String trailerUrl,
            MultipartFile trailerFile,
            String token
    ) {
        String resolvedPosterUrl = resolvePosterUrl(posterFile, posterUrl, token);
        String resolvedTrailerUrl = resolveTrailerUrl(trailerFile, trailerUrl, token);

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("title", title);
        payload.put("director", director);
        payload.put("actors", actors);
        payload.put("genre", genre);
        payload.put("language", language);
        payload.put("age_rating", ageRating);
        payload.put("description", description);
        payload.put("duration_minutes", durationMinutes);
        payload.put("release_date", releaseDate);
        payload.put("poster_url", resolvedPosterUrl);
        payload.put("trailer_url", resolvedTrailerUrl);
        payload.put("status", status);
        return payload;
    }

    private String resolvePosterUrl(MultipartFile posterFile, String posterUrl, String token) {
        if (posterFile != null && !posterFile.isEmpty()) {
            return apiClient.uploadMoviePoster(posterFile, token);
        }
        if (posterUrl == null || posterUrl.isBlank()) {
            return null;
        }
        return posterUrl.trim();
    }

    private String resolveTrailerUrl(MultipartFile trailerFile, String trailerUrl, String token) {
        if (trailerFile != null && !trailerFile.isEmpty()) {
            return apiClient.uploadMovieTrailer(trailerFile, token);
        }
        if (trailerUrl == null || trailerUrl.isBlank()) {
            return null;
        }
        return trailerUrl.trim();
    }

    @PostMapping("/{id}/delete")
    public String deleteMovie(@PathVariable("id") long id, RedirectAttributes redirectAttributes) {
        String token = CurrentUser.token();
        if (token == null) {
            redirectAttributes.addFlashAttribute("error", "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.");
            return "redirect:/movies";
        }
        try {
            apiClient.deleteMovie(id, token);
            redirectAttributes.addFlashAttribute("success", "Đã xóa phim #" + id);
        } catch (Exception ex) {
            redirectAttributes.addFlashAttribute("error", "Xóa phim thất bại: " + ex.getMessage());
        }
        return "redirect:/movies";
    }
}
