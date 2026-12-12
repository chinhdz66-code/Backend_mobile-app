package vn.cqs.admin.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.Getter;
import lombok.Setter;
import tools.jackson.databind.PropertyNamingStrategies;
import tools.jackson.databind.annotation.JsonNaming;

import java.util.List;

@Getter
@Setter
@JsonIgnoreProperties(ignoreUnknown = true)
@JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
public class OccupancyReportDto {

    private String mode;
    private String label;
    private OccupancySummaryDto summary;
    private List<OccupancyCinemaDto> cinemas;
    private List<OccupancyTimeSlotDto> timeSlots;
    private List<OccupancyShowtimeDto> showtimes;
}
