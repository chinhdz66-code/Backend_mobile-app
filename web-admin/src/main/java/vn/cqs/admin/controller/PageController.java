package vn.cqs.admin.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import vn.cqs.admin.dto.ReviewView;
import vn.cqs.admin.dto.UserDto;
import vn.cqs.admin.service.UsersReviewsService;

import java.util.List;

@Controller
@RequiredArgsConstructor
public class PageController {

    private final UsersReviewsService usersReviewsService;

    @GetMapping("/cinemas")
    public String cinemas() {
        return "cinemas";
    }

    @GetMapping("/showtimes")
    public String showtimes() {
        return "showtimes";
    }

    @GetMapping("/bookings")
    public String bookings() {
        return "bookings";
    }

    @GetMapping("/snacks-promotions")
    public String snacksPromotions() {
        return "snacks-promotions";
    }

    @GetMapping("/users-reviews")
    public String usersReviews(Model model) {
        List<UserDto> users = usersReviewsService.listUsers();
        List<ReviewView> reviews = usersReviewsService.listReviews();

        long activeUsers = users.stream().filter(UserDto::isActive).count();
        double avgRating = reviews.stream()
                .filter(r -> r.getRating() != null)
                .mapToInt(ReviewView::getRating)
                .average()
                .orElse(0.0);

        model.addAttribute("users", users);
        model.addAttribute("reviews", reviews);
        model.addAttribute("totalUsers", users.size());
        model.addAttribute("activeUsers", activeUsers);
        model.addAttribute("totalReviews", reviews.size());
        model.addAttribute("avgRating", Math.round(avgRating * 10.0) / 10.0);
        return "users-reviews";
    }
}
