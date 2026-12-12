package vn.cqs.admin.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.Getter;
import lombok.Setter;
import tools.jackson.databind.PropertyNamingStrategies;
import tools.jackson.databind.annotation.JsonNaming;

import java.time.Instant;

@Getter
@Setter
@JsonIgnoreProperties(ignoreUnknown = true)
@JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
public class OccupancyShowtimeDto {

    private Long showtimeId;
    private Long movieId;
    private String movieTitle;
    private String posterUrl;
    private Instant startTime;
    private Instant endTime;
    private Long roomId;
    private String roomName;
    private Integer capacity;
    private Long bookedSeats;
    private Long availableSeats;
    private Long cinemaId;
    private String cinemaName;
    private Double occupancy;
}
