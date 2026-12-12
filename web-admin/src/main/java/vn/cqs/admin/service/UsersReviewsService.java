package vn.cqs.admin.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import vn.cqs.admin.dto.MovieDto;
import vn.cqs.admin.dto.ReviewDto;
import vn.cqs.admin.dto.ReviewView;
import vn.cqs.admin.dto.UserDto;
import vn.cqs.admin.security.CurrentUser;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

@Service
@RequiredArgsConstructor
public class UsersReviewsService {

    private final BackendApiClient apiClient;

    public List<UserDto> listUsers() {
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

    public List<ReviewView> listReviews() {
        List<MovieDto> movies;
        try {
            movies = apiClient.listMovies();
        } catch (Exception ex) {
            return List.of();
        }

        List<ReviewView> reviews = new ArrayList<>();
        for (MovieDto movie : movies) {
            try {
                for (ReviewDto review : apiClient.listReviews(movie.getMovieId())) {
                    UserDto user = new UserDto();
                    user.setFullName(review.getFullName());
                    user.setAvatarUrl(review.getAvatarUrl());
                    ReviewView view = new ReviewView(movie, user, review.getRating(),
                            review.getComment(), review.getCreatedAt());
                    view.setReviewId(review.getReviewId());
                    reviews.add(view);
                }
            } catch (Exception ignored) {
                // Bỏ qua phim lỗi, vẫn hiển thị các phim còn lại
            }
        }

        reviews.sort(Comparator.comparing(ReviewView::getCreatedAt,
                Comparator.nullsLast(Comparator.reverseOrder())));
        return reviews;
    }
}
