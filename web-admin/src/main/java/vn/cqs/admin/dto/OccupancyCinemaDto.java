package vn.cqs.admin.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.Getter;
import lombok.Setter;
import tools.jackson.databind.PropertyNamingStrategies;
import tools.jackson.databind.annotation.JsonNaming;

@Getter
@Setter
@JsonIgnoreProperties(ignoreUnknown = true)
@JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
public class OccupancyCinemaDto {

    private Long cinemaId;
    private String cinemaName;
    private Long showtimeCount;
    private Long totalSeats;
    private Long bookedSeats;
    private Double occupancy;
}
