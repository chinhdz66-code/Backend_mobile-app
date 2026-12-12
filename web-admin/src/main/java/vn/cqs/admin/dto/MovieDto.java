package vn.cqs.admin.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import tools.jackson.databind.PropertyNamingStrategies;
import tools.jackson.databind.annotation.JsonNaming;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

@Getter
@Setter
@JsonIgnoreProperties(ignoreUnknown = true)
@JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
public class MovieDto {

    private Long movieId;
    private String title;
    private String director;
    private String actors;
    private String genre;
    private String language;
    private String ageRating;
    private String description;
    private Integer durationMinutes;
    private Instant releaseDate;
    private String posterUrl;
    private String trailerUrl;
    private String status;
    private Double avgRating;
    private Long totalReviews;
}
