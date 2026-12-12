package vn.cqs.admin.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import tools.jackson.databind.PropertyNamingStrategies;
import tools.jackson.databind.annotation.JsonNaming;
import lombok.Getter;
import lombok.Setter;

import java.util.List;

@Getter
@Setter
@JsonIgnoreProperties(ignoreUnknown = true)
@JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
public class CinemaShowtimeGroupDto {

    private Long cinemaId;
    private String cinemaName;
    private String cinemaAddress;
    private List<ShowtimeDto> showtimes;
}
