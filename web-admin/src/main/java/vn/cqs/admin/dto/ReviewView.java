package vn.cqs.admin.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ReviewView {

    private MovieDto movie;
    private UserDto user;
    private Integer rating;
    private String comment;
    private Instant createdAt;
    private Long reviewId;

    // Constructor cũ (5 tham số) giữ nguyên để tương thích các chỗ đang dùng
    public ReviewView(MovieDto movie, UserDto user, Integer rating, String comment, Instant createdAt) {
        this.movie = movie;
        this.user = user;
        this.rating = rating;
        this.comment = comment;
        this.createdAt = createdAt;
    }
}
