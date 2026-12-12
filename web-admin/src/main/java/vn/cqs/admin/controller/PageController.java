package vn.cqs.admin.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import vn.cqs.admin.dto.MovieDto;
import vn.cqs.admin.dto.ReviewView;
import vn.cqs.admin.dto.UserDto;
import vn.cqs.admin.service.BackendApiClient;
import vn.cqs.admin.service.UsersReviewsService;

import java.util.List;
import java.util.Locale;

@Controller
@RequiredArgsConstructor
public class PageController {

    private final UsersReviewsService usersReviewsService;
    private final BackendApiClient apiClient;

    @GetMapping("/users-reviews")
    public String usersReviews(
            @RequestParam(value = "q", required = false) String keyword,
            @RequestParam(value = "role", required = false) String role,
            @RequestParam(value = "movie", required = false) Long movieId,
            @RequestParam(value = "rating", required = false) Integer rating,
            Model model
    ) {
        List<UserDto> allUsers = usersReviewsService.listUsers();
        List<ReviewView> allReviews = usersReviewsService.listReviews();

        String kw = keyword == null ? "" : keyword.trim().toLowerCase(Locale.ROOT);
        List<UserDto> users = allUsers.stream()
                .filter(u -> kw.isEmpty()
                        || contains(u.getFullName(), kw)
                        || contains(u.getEmail(), kw)
                        || contains(u.getPhone(), kw))
                .filter(u -> role == null || role.isBlank()
                        || role.equalsIgnoreCase(u.getRole()))
                .toList();

        List<ReviewView> reviews = allReviews.stream()
                .filter(r -> movieId == null
                        || (r.getMovie() != null && movieId.equals(r.getMovie().getMovieId())))
                .filter(r -> rating == null || rating.equals(r.getRating()))
                .toList();

        List<MovieDto> movies = safeMovies();

        long activeUsers = allUsers.stream().filter(UserDto::isActive).count();
        double avgRating = allReviews.stream()
                .filter(r -> r.getRating() != null)
                .mapToInt(ReviewView::getRating)
                .average()
                .orElse(0.0);

        model.addAttribute("users", users);
        model.addAttribute("reviews", reviews);
        model.addAttribute("movies", movies);
        model.addAttribute("totalUsers", allUsers.size());
        model.addAttribute("activeUsers", activeUsers);
        model.addAttribute("totalReviews", allReviews.size());
        model.addAttribute("avgRating", Math.round(avgRating * 10.0) / 10.0);
        model.addAttribute("filteredUsers", users.size());
        model.addAttribute("filteredReviews", reviews.size());
        model.addAttribute("q", keyword == null ? "" : keyword);
        model.addAttribute("roleFilter", role == null ? "" : role);
        model.addAttribute("movieFilter", movieId);
        model.addAttribute("ratingFilter", rating);
        return "users-reviews";
    }

    private boolean contains(String value, String keyword) {
        return value != null && value.toLowerCase(Locale.ROOT).contains(keyword);
    }

    private List<MovieDto> safeMovies() {
        try {
            return apiClient.listMovies();
        } catch (Exception ex) {
            return List.of();
        }
    }
}
