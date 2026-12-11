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
}
