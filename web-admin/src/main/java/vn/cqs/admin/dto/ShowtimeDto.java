package vn.cqs.admin.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import tools.jackson.databind.PropertyNamingStrategies;
import tools.jackson.databind.annotation.JsonNaming;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;

@Getter
@Setter
@JsonIgnoreProperties(ignoreUnknown = true)
@JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
public class ShowtimeDto {

    private Long showtimeId;
    private Long movieId;
    private String movieTitle;
    private String posterUrl;
    private String genre;
    private String ageRating;
    private Integer durationMinutes;
    private Long roomId;
    private String roomName;
    private Integer capacity;
    private Long cinemaId;
    private String cinemaName;
    private String cinemaAddress;
    private Instant startTime;
    private Instant endTime;
    private BigDecimal basePrice;
    private BigDecimal memberPrice;
    private Integer availableSeats;
}
